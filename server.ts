import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import mammoth from 'mammoth';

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
  app.use(express.json({ limit: '20mb' }));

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

  // 2. Document Analyzer (Native Multimodal PDF / Scanned Images + DOCX via mammoth + Text)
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

      const safeFileName = (fileName || 'Untitled Document').slice(0, 200);
      const lowerName = safeFileName.toLowerCase();
      const normalizedMime = (mimeType || '').toLowerCase();
      const isDocx =
        lowerName.endsWith('.docx') ||
        normalizedMime ===
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      const isPdf = lowerName.endsWith('.pdf') || normalizedMime === 'application/pdf';
      const isImage = normalizedMime.startsWith('image/');

      let resolvedText = typeof textContent === 'string' ? textContent.trim() : '';
      let extractedPreviewText = '';

      if (isDocx && typeof base64Data === 'string' && base64Data.length > 0) {
        const buffer = Buffer.from(base64Data, 'base64');
        const extracted = await mammoth.extractRawText({ buffer });
        resolvedText = (extracted.value || '').trim();
        extractedPreviewText = resolvedText.slice(0, 7800);
        if (!resolvedText) {
          res.status(400).json({
            error:
              'This DOCX file appears to be empty or image-only. Please export it as a PDF or upload clear scanned pages.',
          });
          return;
        }
      } else if (resolvedText.length > 0) {
        extractedPreviewText = resolvedText.slice(0, 7800);
      }

      const useNativeBinary =
        (isPdf || isImage) && typeof base64Data === 'string' && base64Data.length > 0;

      if (!useNativeBinary && resolvedText.length === 0) {
        res.status(400).json({
          error: 'Please upload a PDF, scanned image, DOCX file, or paste document text.',
        });
        return;
      }

      const instructionPrompt = `Perform a comprehensive Indian legal review of the attached document ("${safeFileName}"). User jurisdiction hint: ${jurisdiction || 'India (General)'}.

Examine the entire document carefully (even if scanned or multi-column) and produce a strict structured JSON report covering ALL required legal sections:
1. Document Classification & Governing Jurisdiction:
   - title: Clear document title
   - docType: Exact classification (e.g., "Commercial Lease Agreement", "Mutual NDA", "Legal Notice (Section 138 NI Act)", "Employment Agreement", "First Information Report (FIR)", "Vendor Services Contract")
   - jurisdiction: Governing law, court/seat, or police station/state jurisdiction stated in the document (or note if missing)
   - summary: Concise executive summary (3–5 sentences) in plain English highlighting key obligations and overall legal posture
   - overallRisk: "High", "Medium", or "Standard"
2. Key Parties, Effective Dates & Critical Deadlines:
   - effectiveDate: Execution date, effective date, or filing/registration date (or "Not specified")
   - parties: Up to 12 key parties with { name, role } (e.g., Lessor/Lessee, Employer/Employee, Notice Sender/Recipient, Complainant/Accused)
   - deadlines: Up to 12 critical dates, notice windows, lock-in periods, statutory response periods (e.g., 15 days under S.138 NI Act, 30-day renewal window, payment terms), or limitation considerations with { label, dateOrWindow, significance }
3. Risk Assessment Matrix (flaggedClauses):
   - Return 4 to 14 key clauses categorized into EXACTLY one of: "High", "Medium", or "Standard"
   - Include a balanced mix where warranted: High Risk (unenforceable restraints under S.27 ICA, unilateral arbitrator appointment barred under S.12(5) A&C Act, uncapped indemnity, harsh forfeiture, jurisdictional traps, criminal/FIR red flags), Medium Risk (ambiguous renewal, broad confidentiality, stamp duty/registration risk, asymmetric notice), and Standard (routine acceptable clauses confirmed compliant).
   - For EVERY clause provide:
     - heading: Clause title / number
     - severity: "High" | "Medium" | "Standard"
     - exactQuote: Verbatim quote copied directly from the document (up to 1200 chars; keep accurate)
     - issue: Plain-English explanation of what this clause means and why it carries that risk rating
     - recommendation: Practical negotiation or compliance action
     - redlineWording: REQUIRED for every "High" risk clause — provide exact, balanced, ready-to-insert revised Indian legal wording. For Medium/Standard clauses, you may provide brief optional improved phrasing or an empty string.
     - indianLawRef: Exact Indian statutory / Constitutional reference (e.g., "Section 27, Indian Contract Act, 1872", "Section 12(5), Arbitration & Conciliation Act, 1996", "Section 138, NI Act, 1881", "Section 17, Registration Act, 1908", "DPDP Act, 2023", "BNS / BNSS 2023"). Never fabricate case citations.
4. Missing Standard Protections (missingProtections):
   - Identify 2 to 8 standard Indian legal protections that are absent or inadequate (e.g., missing termination notice period, missing indemnity/liability cap, missing dispute resolution/arbitration seat clause, missing force majeure, missing stamp duty/registration notice, missing DPDP/data protection terms, missing severability/survival).
   - Each item: { clause, importance, suggestedFix }`;

      const inputPayload = useNativeBinary
        ? [
            {
              type: (isImage ? 'image' : 'document') as 'image' | 'document',
              mime_type: isPdf ? 'application/pdf' : mimeType || 'image/png',
              data: base64Data!,
            },
            {
              type: 'text' as const,
              text: instructionPrompt,
            },
          ]
        : `${instructionPrompt}\n\nDOCUMENT TEXT:\n${resolvedText.slice(0, 36000)}`;

      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction:
          'You are a senior Indian corporate, litigation, and regulatory counsel conducting an authoritative document review. Read uploaded PDFs and scanned images natively without relying on guesses. Quote clauses faithfully, write plain-English risk explanations, flag missing standard Indian protections, and draft exact revised redline wording for every High-Risk clause. Never fabricate reporter citations.',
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
              effectiveDate: { type: 'string' },
              summary: { type: 'string' },
              overallRisk: { type: 'string', enum: ['High', 'Medium', 'Standard'] },
              parties: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    role: { type: 'string' },
                  },
                  required: ['name', 'role'],
                },
              },
              deadlines: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    dateOrWindow: { type: 'string' },
                    significance: { type: 'string' },
                  },
                  required: ['label', 'dateOrWindow', 'significance'],
                },
              },
              flaggedClauses: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    heading: { type: 'string' },
                    severity: { type: 'string', enum: ['High', 'Medium', 'Standard'] },
                    exactQuote: { type: 'string' },
                    issue: { type: 'string' },
                    recommendation: { type: 'string' },
                    redlineWording: { type: 'string' },
                    indianLawRef: { type: 'string' },
                  },
                  required: [
                    'heading',
                    'severity',
                    'exactQuote',
                    'issue',
                    'recommendation',
                    'redlineWording',
                    'indianLawRef',
                  ],
                },
              },
              missingProtections: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    clause: { type: 'string' },
                    importance: { type: 'string' },
                    suggestedFix: { type: 'string' },
                  },
                  required: ['clause', 'importance', 'suggestedFix'],
                },
              },
            },
            required: [
              'title',
              'docType',
              'jurisdiction',
              'effectiveDate',
              'summary',
              'overallRisk',
              'parties',
              'deadlines',
              'flaggedClauses',
              'missingProtections',
            ],
          },
        },
      });

      const parsed = safeJsonParse<{
        title: string;
        docType: string;
        jurisdiction: string;
        effectiveDate: string;
        summary: string;
        overallRisk: 'High' | 'Medium' | 'Standard';
        parties: Array<{ name: string; role: string }>;
        deadlines: Array<{ label: string; dateOrWindow: string; significance: string }>;
        flaggedClauses: Array<{
          heading: string;
          severity: 'High' | 'Medium' | 'Standard';
          exactQuote: string;
          issue: string;
          recommendation: string;
          redlineWording: string;
          indianLawRef: string;
        }>;
        missingProtections: Array<{
          clause: string;
          importance: string;
          suggestedFix: string;
        }>;
      } | null>(interaction.output_text, null);

      if (!parsed || !parsed.summary) {
        res.status(502).json({
          error: 'Received an unexpected structured analysis format. Please try again.',
        });
        return;
      }

      const safeClauses = (Array.isArray(parsed.flaggedClauses) ? parsed.flaggedClauses : [])
        .slice(0, 24)
        .map((c) => {
          const sev = (['High', 'Medium', 'Standard'].includes(c.severity)
            ? c.severity
            : 'Medium') as 'High' | 'Medium' | 'Standard';
          return {
            heading: String(c.heading || 'Clause Observation').slice(0, 200),
            severity: sev,
            exactQuote: String(c.exactQuote || '').slice(0, 1500),
            issue: String(c.issue || '').slice(0, 1500),
            recommendation: String(c.recommendation || '').slice(0, 1500),
            redlineWording: String(c.redlineWording || '').slice(0, 2000),
            indianLawRef: String(c.indianLawRef || 'Indian Contract Act, 1872').slice(0, 300),
          };
        });

      const highRiskCount = safeClauses.filter((c) => c.severity === 'High').length;
      const mediumRiskCount = safeClauses.filter((c) => c.severity === 'Medium').length;
      const standardCount = safeClauses.filter((c) => c.severity === 'Standard').length;

      const overallRisk: 'High' | 'Medium' | 'Standard' = ['High', 'Medium', 'Standard'].includes(
        parsed.overallRisk
      )
        ? parsed.overallRisk
        : highRiskCount > 0
          ? 'High'
          : mediumRiskCount > 0
            ? 'Medium'
            : 'Standard';

      res.json({
        title: String(parsed.title || safeFileName).slice(0, 200),
        docType: String(parsed.docType || 'Legal Agreement').slice(0, 100),
        jurisdiction: String(parsed.jurisdiction || jurisdiction || 'India').slice(0, 100),
        effectiveDate: String(parsed.effectiveDate || 'Not specified').slice(0, 160),
        summary: String(parsed.summary).slice(0, 4000),
        overallRisk,
        highRiskCount,
        mediumRiskCount,
        standardCount,
        parties: (Array.isArray(parsed.parties) ? parsed.parties : []).slice(0, 15).map((p) => ({
          name: String(p.name || 'Party').slice(0, 200),
          role: String(p.role || 'Signatory').slice(0, 160),
        })),
        deadlines: (Array.isArray(parsed.deadlines) ? parsed.deadlines : [])
          .slice(0, 15)
          .map((d) => ({
            label: String(d.label || 'Milestone').slice(0, 180),
            dateOrWindow: String(d.dateOrWindow || 'Refer to agreement').slice(0, 160),
            significance: String(d.significance || '').slice(0, 400),
          })),
        flaggedClauses: safeClauses,
        missingProtections: (Array.isArray(parsed.missingProtections)
          ? parsed.missingProtections
          : []
        )
          .slice(0, 15)
          .map((m) => ({
            clause: String(m.clause || 'Standard Protection').slice(0, 180),
            importance: String(m.importance || '').slice(0, 500),
            suggestedFix: String(m.suggestedFix || '').slice(0, 700),
          })),
        extractedPreviewText,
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
