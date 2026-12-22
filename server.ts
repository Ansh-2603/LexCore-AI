import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-helium';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function requireApiKey(res: Response): boolean {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error:
        'AI service is not configured yet. Please check your GEMINI_API_KEY in Settings > Secrets.',
    });
    return false;
  }
  return true;
}

function formatAiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();
  if (lower.includes('api_key') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message:
        'API key validation failed. Please verify the API key configured in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'AI request quota has been reached for now. Please wait briefly or review your billing tier in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: raw || 'Unable to process the legal AI request right now.',
  };
}

function safeJsonParse<T>(text: string | undefined, fallback: T): T {
  if (!text) return fallback;
  const trimmed = text.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  try {
    return JSON.parse(unfenced) as T;
  } catch {
    return fallback;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // 1. Legal AI Chat (Indian Law grounded counsel)
  app.post('/api/legal/chat', async (req: Request, res: Response) => {
    if (!requireApiKey(res)) return;
    try {
      const { messages, practiceArea } = req.body as {
        messages?: Array<{ role: string; content: string }>;
        practiceArea?: string;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: 'Please provide at least one legal question.' });
        return;
      }

      const cleanHistory = messages
        .slice(-12)
        .filter((m) => m && typeof m.content === 'string' && m.content.trim().length > 0)
        .map((m) => `${m.role === 'assistant' ? 'LEXCORE AI' : 'USER'}: ${m.content.trim().slice(0, 4000)}`)
        .join('\n\n');

      const systemInstruction = `You are LexCore AI, a rigorous Indian legal research assistant designed for advocates, in-house counsel, law students, and citizens.
Current practice focus: ${practiceArea || 'General Indian Law'}.

Guidelines:
- Anchor every analysis strictly in Indian law: Constitution of India, Bharatiya Nyaya Sanhita 2023 (BNS — noting former IPC equivalents where helpful), Bharatiya Nagarik Suraksha Sanhita 2023 (BNSS — noting CrPC equivalents), Bharatiya Sakshya Adhiniyam 2023 (BSA — noting Indian Evidence Act equivalents), Indian Contract Act 1872, Specific Relief Act 1963, Transfer of Property Act 1882, Arbitration and Conciliation Act 1996, Companies Act 2013, Insolvency and Bankruptcy Code 2016, Consumer Protection Act 2019, IT Act 2000, DPDP Act 2023, Negotiable Instruments Act 1881, and landmark Supreme Court of India / High Court rulings.
- Never fabricate case names or section numbers. If unsure of an exact reporter citation, cite the statute and well-established legal principle clearly and flag that the citation should be verified against SCC/AIR.
- Structure responses cleanly with concise markdown headings, bulleted steps, and practical nuances (limitation period, forum/jurisdiction, remedies).
- End briefly noting that this is informational legal research and not legal advice from an enrolled Advocate.`;

      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction: systemInstruction,
        input: `Conversation context:\n\n${cleanHistory}\n\nRespond to the user's latest legal query. Return JSON with "answer" (formatted in clean markdown) and "citations" (an array of 0 to 8 concise statute sections, Constitutional Articles, or landmark Supreme Court case references cited in your answer).`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              answer: { type: 'string' },
              citations: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: ['answer', 'citations'],
          },
        },
      });

      const parsed = safeJsonParse<{ answer: string; citations: string[] }>(
        interaction.output_text,
        {
          answer: interaction.output_text?.trim() || 'No response generated.',
          citations: [],
        }
      );

      res.json({
        answer: String(parsed.answer || '').slice(0, 15500),
        citations: Array.isArray(parsed.citations)
          ? parsed.citations.slice(0, 12).map((c) => String(c).slice(0, 220))
          : [],
      });
    } catch (error) {
      const { status, message } = formatAiError(error);
      res.status(status).json({ error: message });
    }
  });

  // 2. Document Analyzer (Text or Multimodal PDF/Image)
  app.post('/api/legal/analyze', async (req: Request, res: Response) => {
    if (!requireApiKey(res)) return;
    try {
      const { fileName, textContent, base64Data, mimeType, jurisdiction } = req.body as {
        fileName?: string;
        textContent?: string;
        base64Data?: string;
        mimeType?: string;
        jurisdiction?: string;
      };

      const hasText = typeof textContent === 'string' && textContent.trim().length > 0;
      const hasFile =
        typeof base64Data === 'string' &&
        base64Data.length > 0 &&
        typeof mimeType === 'string' &&
        mimeType.length > 0;

      if (!hasText && !hasFile) {
        res.status(400).json({ error: 'Please paste document text or upload a PDF/image/text file.' });
        return;
      }

      const instructionPrompt = `Perform an Indian law risk review of this legal document (${fileName || 'Untitled Document'}). Jurisdiction preference: ${jurisdiction || 'India (General)'}.

Analyze clauses rigorously under applicable Indian statutes (e.g., Indian Contract Act 1872 Sections 10/16/23/27/28/73/74, Arbitration & Conciliation Act 1996, Transfer of Property Act 1882, Indian Stamp Act 1899, Registration Act 1908, Specific Relief Act 1963, DPDP Act 2023, IT Act 2000, Shops & Establishments Acts, Labour Codes, Negotiable Instruments Act 1881, BNS 2023).

Identify up to 12 concrete clause risks, omissions, one-sided indemnities, non-compete enforceability issues under Section 27, unilateral termination/jurisdiction traps, arbitration seat flaws, stamp duty/registration risks, or data privacy gaps. For each clause, give exact severity ("Low", "Moderate", or "High"), issue, actionable redline recommendation, and the Indian statutory/case reference. Return an executive summary and overallRisk ("Low", "Moderate", or "High").`;

      const inputPayload = hasFile
        ? [
            {
              type: (mimeType!.startsWith('image/') ? 'image' : 'document') as 'image' | 'document',
              mime_type: mimeType!,
              data: base64Data!,
            },
            {
              type: 'text' as const,
              text: instructionPrompt,
            },
          ]
        : `${instructionPrompt}\n\nDocument text:\n${textContent!.trim().slice(0, 28000)}`;

      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction:
          'You are a senior Indian corporate & litigation contract reviewer. Be precise, balanced, and grounded strictly in Indian statutes. Never fabricate case citations.',
        input: inputPayload,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              docType: { type: 'string' },
              jurisdiction: { type: 'string' },
              summary: { type: 'string' },
              overallRisk: { type: 'string', enum: ['Low', 'Moderate', 'High'] },
              flaggedClauses: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    heading: { type: 'string' },
                    severity: { type: 'string', enum: ['Low', 'Moderate', 'High'] },
                    issue: { type: 'string' },
                    recommendation: { type: 'string' },
                    indianLawRef: { type: 'string' },
                  },
                  required: ['heading', 'severity', 'issue', 'recommendation', 'indianLawRef'],
                },
              },
            },
            required: ['title', 'docType', 'jurisdiction', 'summary', 'overallRisk', 'flaggedClauses'],
          },
        },
      });

      const parsed = safeJsonParse<{
        title: string;
        docType: string;
        jurisdiction: string;
        summary: string;
        overallRisk: 'Low' | 'Moderate' | 'High';
        flaggedClauses: Array<{
          heading: string;
          severity: 'Low' | 'Moderate' | 'High';
          issue: string;
          recommendation: string;
          indianLawRef: string;
        }>;
      } | null>(interaction.output_text, null);

      if (!parsed || !parsed.summary) {
        res.status(502).json({ error: 'Received an unexpected analysis format. Please try again.' });
        return;
      }

      const safeClauses = (Array.isArray(parsed.flaggedClauses) ? parsed.flaggedClauses : [])
        .slice(0, 20)
        .map((c) => ({
          heading: String(c.heading || 'Clause Observation').slice(0, 200),
          severity: (['Low', 'Moderate', 'High'].includes(c.severity) ? c.severity : 'Moderate') as
            | 'Low'
            | 'Moderate'
            | 'High',
          issue: String(c.issue || '').slice(0, 1200),
          recommendation: String(c.recommendation || '').slice(0, 1200),
          indianLawRef: String(c.indianLawRef || 'Indian Contract Act, 1872').slice(0, 300),
        }));

      const highRiskCount = safeClauses.filter((c) => c.severity === 'High').length;
      const overallRisk = (['Low', 'Moderate', 'High'].includes(parsed.overallRisk)
        ? parsed.overallRisk
        : highRiskCount > 0
          ? 'High'
          : 'Moderate') as 'Low' | 'Moderate' | 'High';

      res.json({
        title: String(parsed.title || fileName || 'Reviewed Agreement').slice(0, 200),
        docType: String(parsed.docType || 'Legal Agreement').slice(0, 100),
        jurisdiction: String(parsed.jurisdiction || jurisdiction || 'India').slice(0, 100),
        summary: String(parsed.summary).slice(0, 4000),
        overallRisk,
        highRiskCount,
        flaggedClauses: safeClauses,
      });
    } catch (error) {
      const { status, message } = formatAiError(error);
      res.status(status).json({ error: message });
    }
  });

  // 3. Statute & Constitution Deep Explainer
  app.post('/api/legal/statute-explain', async (req: Request, res: Response) => {
    if (!requireApiKey(res)) return;
    try {
      const { citation, actName, title, question } = req.body as {
        citation?: string;
        actName?: string;
        title?: string;
        question?: string;
      };

      if (!citation || !actName) {
        res.status(400).json({ error: 'Citation and Act name are required.' });
        return;
      }

      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction:
          'You are an Indian constitutional and statutory scholar. Explain the specified provision clearly in structured markdown: (1) Core Principle & Legislative Intent, (2) Key Ingredients / Exceptions, (3) Notable Supreme Court Interpretation (do not fabricate citations — use verified landmark judgments only), and (4) Practical Application in India today. Keep it concise, accurate, and readable.',
        input: `Provision: ${citation} — ${title || ''}\nAct/Source: ${actName}\nSpecific query: ${question?.trim() || 'Explain scope, landmark jurisprudence, and practical implications.'}`,
        store: false,
      });

      res.json({
        explanation: String(interaction.output_text || 'No explanation generated.').slice(0, 12000),
      });
    } catch (error) {
      const { status, message } = formatAiError(error);
      res.status(status).json({ error: message });
    }
  });

  // 4. Legal Drafter
  app.post('/api/legal/draft', async (req: Request, res: Response) => {
    if (!requireApiKey(res)) return;
    try {
      const { templateType, title, jurisdiction, parties, keyFacts, specialTerms } = req.body as {
        templateType?: string;
        title?: string;
        jurisdiction?: string;
        parties?: string;
        keyFacts?: string;
        specialTerms?: string;
      };

      if (!templateType || !keyFacts || keyFacts.trim().length < 10) {
        res.status(400).json({
          error: 'Please select a document type and provide key facts or instructions.',
        });
        return;
      }

      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction: `You are a senior Indian legal draftsman preparing structured, clean, ready-to-review legal drafts formatted for Indian practice (standard clauses, Indian Rupee INR notation where applicable, Indian statutory references such as Indian Contract Act 1872, Arbitration and Conciliation Act 1996, Section 138 NI Act, RTI Act 2005, Consumer Protection Act 2019, Transfer of Property Act 1882, DPDP Act 2023, etc.).
Use clean markdown headings and clear bracketed placeholders like [DATE], [ADDRESS], [AMOUNT IN INR] for any missing personal details. Never invent fake Aadhaar/PAN/CIN numbers. Include a brief closing note listing stamp duty / registration / Advocate review items to verify prior to execution.`,
        input: `Draft Type: ${templateType}
Document Title: ${title || templateType}
Governing Jurisdiction / Place: ${jurisdiction || 'New Delhi, India'}
Parties: ${parties || 'To be inserted as [PARTY A] and [PARTY B]'}
Key Facts & Purpose: ${keyFacts.trim().slice(0, 6000)}
Special Clauses / Relief Sought: ${(specialTerms || 'Standard balanced Indian commercial/legal clauses').trim().slice(0, 3000)}`,
        store: false,
      });

      res.json({
        content: String(interaction.output_text || '').slice(0, 23500),
      });
    } catch (error) {
      const { status, message } = formatAiError(error);
      res.status(status).json({ error: message });
    }
  });

  // Vite dev middleware vs static production build
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LexCore AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start LexCore AI server:', err);
  process.exit(1);
});
