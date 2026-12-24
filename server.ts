import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import mammoth from 'mammoth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-helium';
const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
const STANDARD_AI_TIMEOUT_MS = 60_000;
const ANALYZE_AI_TIMEOUT_MS = 95_000;
const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const REQUIRED_FIREBASE_ENV_VARS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

let cachedAiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAiClient;
}

function logStartupEnvWarnings(): void {
  if (!process.env.GEMINI_API_KEY?.trim()) {
    console.warn(
      '[LexCore AI] Warning: GEMINI_API_KEY is not set. Server will start normally, and AI endpoints will return HTTP 503 until configured.'
    );
  }
  const missingFirebase = REQUIRED_FIREBASE_ENV_VARS.filter(
    (key) => !process.env[key]?.trim()
  );
  if (missingFirebase.length > 0) {
    console.warn(
      `[LexCore AI] Warning: Missing Firebase env vars (${missingFirebase.join(', ')}). Ensure they are set at build time or provided in client config.`
    );
  }
}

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

class AiTimeoutError extends Error {
  constructor(ms: number) {
    super(`AI_TIMEOUT_${Math.round(ms / 1000)}S`);
    this.name = 'AiTimeoutError';
  }
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new AiTimeoutError(timeoutMs)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isRetryableQuotaOrTransient(error: unknown): boolean {
  if (error instanceof AiTimeoutError) return false;
  const raw = (error instanceof Error ? error.message : String(error)).toLowerCase();
  if (raw.includes('daily') || raw.includes('per day') || raw.includes('billing')) {
    return false;
  }
  return (
    raw.includes('429') ||
    raw.includes('resource_exhausted') ||
    raw.includes('rate limit') ||
    raw.includes('too many requests') ||
    raw.includes('503') ||
    raw.includes('unavailable') ||
    raw.includes('overloaded')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callWithRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 2,
  timeoutMs = STANDARD_AI_TIMEOUT_MS
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await withTimeout(fn(), timeoutMs);
    } catch (error) {
      lastError = error;
      if (attempt >= maxRetries || !isRetryableQuotaOrTransient(error)) {
        throw error;
      }
      const raw = error instanceof Error ? error.message : String(error);
      const retryMatch = raw.match(/retry[^\d]{0,16}(\d+(?:\.\d+)?)\s*s/i);
      const suggestedMs = retryMatch ? Math.min(4000, Math.ceil(Number(retryMatch[1]) * 1000)) : 0;
      const delayMs = suggestedMs || Math.min(3000, 1000 * Math.pow(2, attempt));
      await sleep(delayMs);
    }
  }
  throw lastError;
}

function formatAiError(
  error: unknown,
  context?: { usedSearchGrounding?: boolean }
): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();
  console.error('[LexCore AI] Gemini error:', raw);

  if (error instanceof AiTimeoutError || lower.includes('timeout') || lower.includes('timed out')) {
    return {
      status: 504,
      message:
        'The AI request took too long and timed out. Please retry in a moment or try a shorter excerpt.',
    };
  }
  if (lower.includes('api_key') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message:
        'API key validation failed. Please verify the API key configured in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    const searchHint = context?.usedSearchGrounding
      ? ' Try turning off "Verify citations" (web search grounding uses additional quota).'
      : '';
    return {
      status: 429,
      message: `AI request quota has been reached for now.${searchHint} Wait a moment and retry, or upgrade to a billing-enabled API key in Settings > Secrets.`,
    };
  }
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('overloaded')) {
    return {
      status: 503,
      message: 'The AI service is temporarily busy. Please wait a few seconds and retry.',
    };
  }
  return {
    status: 500,
    message: 'Unable to complete the legal AI request right now. Please try again in a moment.',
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
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '18mb' }));
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    const bodyErr = err as { type?: string; status?: number };
    if (bodyErr?.type === 'entity.too.large' || bodyErr?.status === 413) {
      res.status(413).json({
        error: 'Uploaded file is too large. Please upload a document smaller than 12 MB.',
      });
      return;
    }
    if (err instanceof SyntaxError && 'status' in err && bodyErr?.status === 400) {
      res.status(400).json({ error: 'Invalid JSON request payload.' });
      return;
    }
    next(err);
  });

  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ ok: true });
  });

  // 1. Legal AI Chat (Document-grounded, Citizen vs Advocate mode, optional Google Search grounding)
  app.post('/api/legal/chat', async (req: Request, res: Response) => {
    if (!requireApiKey(res)) return;
    try {
      const { messages, practiceArea, mode, attachedDocument, useSearchGrounding } = req.body as {
        messages?: Array<{ role: string; content: string }>;
        practiceArea?: string;
        mode?: 'citizen' | 'advocate';
        useSearchGrounding?: boolean;
        attachedDocument?: {
          title?: string;
          docType?: string;
          jurisdiction?: string;
          effectiveDate?: string;
          summary?: string;
          overallRisk?: string;
          parties?: Array<{ name: string; role: string }>;
          deadlines?: Array<{ label: string; dateOrWindow: string; significance: string }>;
          flaggedClauses?: Array<{
            heading: string;
            severity: string;
            exactQuote?: string;
            issue: string;
            recommendation: string;
            redlineWording?: string;
            indianLawRef: string;
          }>;
          missingProtections?: Array<{
            clause: string;
            importance: string;
            suggestedFix: string;
          }>;
          sourceExcerpt?: string;
        } | null;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: 'Please provide at least one legal question.' });
        return;
      }

      const cleanHistory = messages
        .slice(-12)
        .filter((m) => m && typeof m.content === 'string' && m.content.trim().length > 0)
        .map(
          (m) =>
            `${m.role === 'assistant' ? 'LEXCORE AI' : 'USER'}: ${m.content.trim().slice(0, 4000)}`
        )
        .join('\n\n');

      const resolvedMode = mode === 'citizen' ? 'citizen' : 'advocate';
      const modeInstructions =
        resolvedMode === 'citizen'
          ? `ACTIVE MODE: CITIZEN MODE
- Use clear, plain, jargon-free English so a non-lawyer understands every right, risk, and option immediately.
- Whenever you mention a legal term or section, briefly explain what it means in everyday language.
- Emphasize practical, numbered step-by-step actions (documents to collect, where to file, realistic deadlines, and when to consult an Advocate).`
          : `ACTIVE MODE: ADVOCATE / STUDENT MODE
- Use formal, precise Indian legal terminology suitable for counsel briefing, litigation prep, or law school research.
- Provide exact statutory sections, sub-sections, procedural rules (jurisdiction, maintainability, limitation period, burden of proof, cognizability/bailability where applicable), and verified Supreme Court / High Court precedents.
- Highlight analytical nuances, statutory exceptions, and counter-arguments.`;

      let docContextBlock = '';
      if (attachedDocument && attachedDocument.title) {
        const partiesText = (attachedDocument.parties || [])
          .slice(0, 10)
          .map((p) => `- ${p.name} (${p.role})`)
          .join('\n');
        const deadlinesText = (attachedDocument.deadlines || [])
          .slice(0, 10)
          .map((d) => `- ${d.label}: ${d.dateOrWindow} — ${d.significance}`)
          .join('\n');
        const clausesText = (attachedDocument.flaggedClauses || [])
          .slice(0, 16)
          .map(
            (c) =>
              `- [${c.severity}] ${c.heading} (${c.indianLawRef})\n  Quote: ${c.exactQuote || 'N/A'}\n  Issue: ${c.issue}\n  Recommendation: ${c.recommendation}${c.redlineWording ? `\n  Proposed Redline: ${c.redlineWording}` : ''}`
          )
          .join('\n');
        const missingText = (attachedDocument.missingProtections || [])
          .slice(0, 10)
          .map((m) => `- ${m.clause}: ${m.importance} (Fix: ${m.suggestedFix})`)
          .join('\n');

        docContextBlock = `\n\nATTACHED ANALYZED DOCUMENT CONTEXT (ground your answer in this document whenever relevant):
Title: ${attachedDocument.title}
Classification: ${attachedDocument.docType || 'Legal Document'}
Jurisdiction: ${attachedDocument.jurisdiction || 'India'}
Effective Date: ${attachedDocument.effectiveDate || 'Not specified'}
Overall Risk: ${attachedDocument.overallRisk || 'Not rated'}
Executive Summary: ${attachedDocument.summary || ''}
${partiesText ? `\nKey Parties:\n${partiesText}` : ''}
${deadlinesText ? `\nCritical Deadlines:\n${deadlinesText}` : ''}
${clausesText ? `\nAnalyzed Clauses:\n${clausesText}` : ''}
${missingText ? `\nMissing Protections:\n${missingText}` : ''}
${attachedDocument.sourceExcerpt ? `\nDocument Excerpt:\n${attachedDocument.sourceExcerpt.slice(0, 4500)}` : ''}`;
      }

      const enableSearch = useSearchGrounding === true;
      const groundingGuidance = enableSearch
        ? 'Google Search grounding IS enabled for this request: verify recent/specific judgments using search results and cite only verified case names and links.'
        : 'Google Search grounding is currently OFF for this request: rely only on established, well-known statutes and landmark principles you are certain of. If the user asks for a specific recent ruling or exact SCC/AIR citation you are not certain about, explicitly state that you cannot verify the exact citation right now and suggest turning on "Verify citations" or checking official SCC/AIR/court records.';

      const systemInstruction = `You are LexCore AI, an authoritative Indian legal research assistant.
Current practice focus: ${practiceArea || 'General Indian Law'}.

${modeInstructions}

STRICT LEGAL CITATION & STRUCTURE RULES:
1. Always cite specific Indian Acts, Sections, and Constitutional Articles relevant to the query.
2. For criminal law, procedure, and evidence, explicitly reference BOTH the new 2023 codes effective 1 July 2024 — Bharatiya Nyaya Sanhita (BNS), Bharatiya Nagarik Suraksha Sanhita (BNSS), and Bharatiya Sakshya Adhiniyam (BSA) — AND their corresponding legacy IPC 1860, CrPC 1973, and Indian Evidence Act 1872 sections where applicable.
3. NEVER fabricate, guess, or hallucinate case citations, judge names, years, or SCC/AIR reporter numbers. ${groundingGuidance}
4. Structure every substantive/complex answer using these exact four markdown headings:
   ### Legal Issue
   ### Applicable Law
   ### Analysis
   ### Recommended Next Steps
   (For brief follow-up clarifications, keep it concise while preserving statutory precision.)
5. If a user attached an analyzed document, cite the specific clause headings and exact quotes from that document when answering.
6. End with a single quiet sentence reminding the user that this is informational legal research and not legal advice from a qualified Advocate.`;

      const interaction = await callWithRetry(() =>
        getAiClient().interactions.create({
          model: GEMINI_MODEL,
          system_instruction: systemInstruction,
          input: `Conversation context:\n\n${cleanHistory}${docContextBlock}\n\nProvide a clear, accurate response to the user's latest message following the required structure.`,
          generation_config: { thinking_level: 'low' },
          ...(enableSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
          store: false,
        })
      );

      const answer = String(interaction.output_text || 'No response generated.').slice(0, 15500);

      // Extract grounded web citation URLs if Google Search grounding ran
      const sources: Array<{ url: string; title: string }> = [];
      const seenUrls = new Set<string>();
      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              for (const ann of block.annotations ?? []) {
                if (
                  ann.type === 'url_citation' &&
                  typeof ann.url === 'string' &&
                  isSafeHttpUrl(ann.url) &&
                  !seenUrls.has(ann.url)
                ) {
                  seenUrls.add(ann.url);
                  let label = ann.url;
                  try {
                    label = new URL(ann.url).hostname.replace(/^www\./, '');
                  } catch {
                    // keep url
                  }
                  sources.push({
                    url: ann.url,
                    title: (ann.title || label).slice(0, 180),
                  });
                }
              }
            }
          }
        }
      }

      // Extract up to 12 concise statutory citations / grounded labels for Firestore history
      const citations = sources
        .slice(0, 10)
        .map((s) => `${s.title} | ${s.url}`.slice(0, 220));

      res.json({
        answer,
        citations,
        sources: sources.slice(0, 10),
      });
    } catch (error) {
      const { status, message } = formatAiError(error, {
        usedSearchGrounding: Boolean((req.body as { useSearchGrounding?: boolean })?.useSearchGrounding),
      });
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

      const safeFileName = (typeof fileName === 'string' ? fileName : 'Untitled Document').slice(0, 200);
      const lowerName = safeFileName.toLowerCase();
      const normalizedMime = (typeof mimeType === 'string' ? mimeType : '').toLowerCase().trim();
      const safeJurisdiction = typeof jurisdiction === 'string' ? jurisdiction.slice(0, 100) : '';
      const isDocx = lowerName.endsWith('.docx') || normalizedMime === DOCX_MIME;
      const isPdf = lowerName.endsWith('.pdf') || normalizedMime === 'application/pdf';
      const isImage = ALLOWED_IMAGE_MIMES.has(normalizedMime);

      if (typeof base64Data === 'string' && base64Data.length > 0) {
        if (!isDocx && !isPdf && !isImage) {
          res.status(400).json({
            error:
              'Unsupported file format. Please upload a PDF, scanned image (PNG, JPG, WEBP), DOCX, or plain text file.',
          });
          return;
        }
        const estimatedBytes = Math.floor((base64Data.length * 3) / 4);
        if (estimatedBytes > MAX_UPLOAD_BYTES) {
          res.status(413).json({
            error: 'Uploaded file exceeds the 12 MB limit. Please compress or split the document.',
          });
          return;
        }
      }

      let resolvedText = typeof textContent === 'string' ? textContent.trim() : '';
      let extractedPreviewText = '';

      if (isDocx && typeof base64Data === 'string' && base64Data.length > 0) {
        const buffer = Buffer.from(base64Data, 'base64');
        if (buffer.byteLength > MAX_UPLOAD_BYTES) {
          res.status(413).json({
            error: 'Uploaded DOCX file exceeds the 12 MB limit.',
          });
          return;
        }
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

      const instructionPrompt = `Perform a comprehensive Indian legal review of the attached document ("${safeFileName}"). User jurisdiction hint: ${safeJurisdiction || 'India (General)'}.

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

      const interaction = await callWithRetry(
        () =>
          getAiClient().interactions.create({
            model: GEMINI_MODEL,
            system_instruction:
              'You are a senior Indian corporate, litigation, and regulatory counsel conducting an authoritative document review. Read uploaded PDFs and scanned images natively without relying on guesses. Quote clauses faithfully, write plain-English risk explanations, flag missing standard Indian protections, and draft exact revised redline wording for every High-Risk clause. Never fabricate reporter citations.',
            input: inputPayload,
            generation_config: { thinking_level: 'medium' },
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
        }),
        2,
        ANALYZE_AI_TIMEOUT_MS
      );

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

      const safeCitation = typeof citation === 'string' ? citation.trim().slice(0, 160) : '';
      const safeActName = typeof actName === 'string' ? actName.trim().slice(0, 180) : '';
      const safeTitle = typeof title === 'string' ? title.trim().slice(0, 220) : '';
      const safeQuestion = typeof question === 'string' ? question.trim().slice(0, 1200) : '';

      if (!safeCitation || !safeActName) {
        res.status(400).json({ error: 'Citation and Act name are required.' });
        return;
      }

      const interaction = await callWithRetry(() =>
        getAiClient().interactions.create({
          model: GEMINI_MODEL,
          system_instruction:
            'You are an Indian constitutional and statutory scholar. Explain the specified provision clearly in structured markdown: (1) Core Principle & Legislative Intent, (2) Key Ingredients / Exceptions, (3) Notable Supreme Court Interpretation (do not fabricate citations — use verified landmark judgments only), and (4) Practical Application in India today. Keep it concise, accurate, and readable.',
          input: `Provision: ${safeCitation} — ${safeTitle}\nAct/Source: ${safeActName}\nSpecific query: ${safeQuestion || 'Explain scope, landmark jurisprudence, and practical implications.'}`,
          generation_config: { thinking_level: 'low' },
          store: false,
        })
      );

      res.json({
        explanation: String(interaction.output_text || 'No explanation generated.').slice(0, 12000),
      });
    } catch (error) {
      const { status, message } = formatAiError(error);
      res.status(status).json({ error: message });
    }
  });

  // 3b. Live Case Law Grounding (Google Search grounding + url_citation links)
  app.post('/api/legal/recent-judgments', async (req: Request, res: Response) => {
    if (!requireApiKey(res)) return;
    try {
      const { query, courtFilter } = req.body as {
        query?: string;
        courtFilter?: string;
      };

      const cleanQuery = (typeof query === 'string' ? query : '').trim().slice(0, 400);
      if (cleanQuery.length < 2) {
        res.status(400).json({ error: 'Enter a statute, Article, or legal topic to search recent rulings.' });
        return;
      }

      const safeCourt = typeof courtFilter === 'string' ? courtFilter.trim().slice(0, 120) : '';
      const courtScope =
        safeCourt && safeCourt !== 'All Courts'
          ? `Focus specifically on rulings from the ${safeCourt}.`
          : 'Cover notable recent rulings from the Supreme Court of India and major High Courts (Delhi, Bombay, Karnataka, Madras, Calcutta, etc.).';

      const interaction = await callWithRetry(() =>
        getAiClient().interactions.create({
          model: GEMINI_MODEL,
          system_instruction: `You are LexCore AI's Indian case law researcher. Use live Google Search results to pull recent, verifiable Indian Supreme Court and High Court judgments on the user's topic. ${courtScope}
For each judgment you summarize, state clearly: Case Name, Court, Year/Date (only if verified in search results), Relevant Statutory Provision / Article, and a concise 2-3 sentence Holding / Takeaway. Never fabricate case numbers, judges, or reporter citations. Format in crisp, scannable Markdown.`,
          input: `Find recent and notable Indian Supreme Court and High Court judgments relating to: "${cleanQuery}". Highlight practical legal impact.`,
          generation_config: { thinking_level: 'low' },
          tools: [{ type: 'google_search' }],
          store: false,
        })
      );

      const sources: Array<{ url: string; title: string }> = [];
      const seen = new Set<string>();
      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              for (const ann of block.annotations ?? []) {
                if (
                  ann.type === 'url_citation' &&
                  typeof ann.url === 'string' &&
                  isSafeHttpUrl(ann.url) &&
                  !seen.has(ann.url)
                ) {
                  seen.add(ann.url);
                  let fallbackTitle = ann.url;
                  try {
                    fallbackTitle = new URL(ann.url).hostname.replace(/^www\./, '');
                  } catch {
                    // keep raw url
                  }
                  sources.push({
                    url: ann.url,
                    title: (ann.title || fallbackTitle).slice(0, 180),
                  });
                }
              }
            }
          }
        }
      }

      res.json({
        summaryMarkdown: String(interaction.output_text || 'No grounded summary returned.').slice(0, 15000),
        sources: sources.slice(0, 16),
        fetchedAt: new Date().toISOString(),
      });
    } catch (error) {
      const { status, message } = formatAiError(error, { usedSearchGrounding: true });
      res.status(status).json({ error: message });
    }
  });

  // 3c. Dynamic Old Law <-> New Law Cross-Reference Converter
  app.post('/api/legal/cross-reference-lookup', async (req: Request, res: Response) => {
    if (!requireApiKey(res)) return;
    try {
      const { query, pair } = req.body as {
        query?: string;
        pair?: string;
      };

      const cleanQuery = (typeof query === 'string' ? query : '').trim().slice(0, 200);
      if (!cleanQuery) {
        res.status(400).json({ error: 'Please enter a section number or offence to map.' });
        return;
      }

      const interaction = await callWithRetry(() =>
        getAiClient().interactions.create({
          model: GEMINI_MODEL,
          system_instruction:
            'You are an Indian criminal law reform expert comparing the legacy IPC 1860, CrPC 1973, and Indian Evidence Act 1872 against the Bharatiya Nyaya Sanhita (BNS) 2023, Bharatiya Nagarik Suraksha Sanhita (BNSS) 2023, and Bharatiya Sakshya Adhiniyam (BSA) 2023 effective 1 July 2024. Return accurate, concise mappings. If a section was repealed/dropped or is uncertain, state that transparently.',
          input: `Map the Indian legal section or offence "${cleanQuery}" (filter hint: ${pair || 'Any of IPC/CrPC/IEA ↔ BNS/BNSS/BSA'}) and return 1 to 4 corresponding side-by-side comparison entries.`,
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                rows: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      pair: {
                        type: 'string',
                        enum: ['IPC ↔ BNS', 'CrPC ↔ BNSS', 'IEA ↔ BSA'],
                      },
                      offenceOrTopic: { type: 'string' },
                      oldSection: { type: 'string' },
                      newSection: { type: 'string' },
                      keyChanges: { type: 'string' },
                      punishmentOrProcedure: { type: 'string' },
                    },
                    required: [
                      'pair',
                      'offenceOrTopic',
                      'oldSection',
                      'newSection',
                      'keyChanges',
                      'punishmentOrProcedure',
                    ],
                  },
                },
              },
              required: ['rows'],
            },
          },
        })
      );

      const parsed = safeJsonParse<{
        rows: Array<{
          pair: 'IPC ↔ BNS' | 'CrPC ↔ BNSS' | 'IEA ↔ BSA';
          offenceOrTopic: string;
          oldSection: string;
          newSection: string;
          keyChanges: string;
          punishmentOrProcedure: string;
        }>;
      }>(interaction.output_text, { rows: [] });

      res.json({
        rows: (Array.isArray(parsed.rows) ? parsed.rows : []).slice(0, 6).map((r, i) => ({
          id: `lookup-${Date.now()}-${i}`,
          pair: (['IPC ↔ BNS', 'CrPC ↔ BNSS', 'IEA ↔ BSA'].includes(r.pair)
            ? r.pair
            : 'IPC ↔ BNS') as 'IPC ↔ BNS' | 'CrPC ↔ BNSS' | 'IEA ↔ BSA',
          offenceOrTopic: String(r.offenceOrTopic || cleanQuery).slice(0, 180),
          oldSection: String(r.oldSection || 'N/A').slice(0, 120),
          newSection: String(r.newSection || 'N/A').slice(0, 120),
          keyChanges: String(r.keyChanges || '').slice(0, 800),
          punishmentOrProcedure: String(r.punishmentOrProcedure || '').slice(0, 500),
          keywords: [],
        })),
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
      const {
        templateType,
        title,
        jurisdiction,
        parties,
        keyFacts,
        specialTerms,
        structuredFields,
      } = req.body as {
        templateType?: string;
        title?: string;
        jurisdiction?: string;
        parties?: string;
        keyFacts?: string;
        specialTerms?: string;
        structuredFields?: Record<string, string>;
      };

      const fieldLines =
        structuredFields && typeof structuredFields === 'object'
          ? Object.entries(structuredFields)
              .filter(([, v]) => typeof v === 'string' && v.trim().length > 0)
              .slice(0, 20)
              .map(([k, v]) => `- ${k}: ${v.trim().slice(0, 800)}`)
              .join('\n')
          : '';

      if (!templateType || ((!keyFacts || keyFacts.trim().length < 5) && !fieldLines)) {
        res.status(400).json({
          error: 'Please select a document type and fill in the required template fields.',
        });
        return;
      }

      const interaction = await callWithRetry(() =>
        getAiClient().interactions.create({
          model: GEMINI_MODEL,
          system_instruction: `You are a senior Indian legal draftsman preparing structured, clean, ready-to-review legal documents formatted for Indian practice (standard numbered clauses, Indian Rupee INR notation where applicable, and accurate Indian statutory references such as Indian Contract Act 1872, Arbitration and Conciliation Act 1996, Section 138 Negotiable Instruments Act 1881, RTI Act 2005, Registration Act 1908, Transfer of Property Act 1882, Maharashtra/State Rent Control or Leave & License conventions, Consumer Protection Act 2019, and DPDP Act 2023).
Avoid unenforceable post-employment non-compete clauses barred by Section 27 of the Indian Contract Act, 1872, and avoid unilateral sole arbitrator appointment clauses barred by Section 12(5) of the Arbitration & Conciliation Act, 1996.
Use clean markdown headings (##, ###), bold clause titles, and clear bracketed placeholders like [DATE], [ADDRESS], [AMOUNT IN INR] for any missing personal details. Never invent fake Aadhaar/PAN/CIN/cheque numbers. Include a brief closing blockquote noting stamp duty, registration, filing fee, and Advocate review checks prior to execution.`,
          input: `Draft Type: ${templateType}
Document Title: ${title || templateType}
Governing Jurisdiction / Place: ${jurisdiction || 'New Delhi, India'}
Parties: ${parties || 'To be inserted as [PARTY A] and [PARTY B]'}
${fieldLines ? `\nStructured Form Details:\n${fieldLines}\n` : ''}
Key Facts & Purpose: ${(keyFacts || 'Prepare a comprehensive standard balanced draft using the structured details above.').trim().slice(0, 6000)}
Special Clauses / Relief Sought: ${(specialTerms || 'Standard balanced Indian commercial/legal protections').trim().slice(0, 3000)}`,
          generation_config: { thinking_level: 'low' },
          store: false,
        })
      );

      res.json({
        content: String(interaction.output_text || '').slice(0, 23500),
      });
    } catch (error) {
      const { status, message } = formatAiError(error);
      res.status(status).json({ error: message });
    }
  });

  // 4b. Legal Drafter — Inline AI Clause Rewrite
  app.post('/api/legal/draft-rewrite', async (req: Request, res: Response) => {
    if (!requireApiKey(res)) return;
    try {
      const { selectedText, instruction, templateType, jurisdiction } = req.body as {
        selectedText?: string;
        instruction?: string;
        templateType?: string;
        jurisdiction?: string;
      };

      const cleanSelected = (typeof selectedText === 'string' ? selectedText : '').trim();
      const cleanInstruction = (typeof instruction === 'string' ? instruction : '').trim();

      if (cleanSelected.length < 4) {
        res.status(400).json({ error: 'Please highlight a paragraph or clause to rewrite.' });
        return;
      }
      if (cleanInstruction.length < 2) {
        res.status(400).json({ error: 'Please specify how you want the selected text rewritten.' });
        return;
      }

      const safeTemplateType = (typeof templateType === 'string' ? templateType : 'Legal Document').slice(0, 120);
      const safeJurisdiction = (typeof jurisdiction === 'string' ? jurisdiction : 'India').slice(0, 100);

      const interaction = await callWithRetry(() =>
        getAiClient().interactions.create({
          model: GEMINI_MODEL,
          system_instruction: `You are a senior Indian legal draftsman revising a highlighted excerpt from a "${safeTemplateType}" governed by Indian law (${safeJurisdiction}).
Return ONLY the revised clause/paragraph text in clean Markdown, ready to drop directly in place of the highlighted excerpt.
Do NOT add conversational preamble, explanations, or surrounding markdown code fences. Preserve placeholders like [DATE] or [AMOUNT IN INR] unless instructed otherwise. Ensure compliance with Indian statutes (e.g., S.27 ICA, S.12(5) Arbitration & Conciliation Act, BNS/BNSS/BSA where relevant).`,
          input: `REWRITE INSTRUCTION: ${cleanInstruction.slice(0, 500)}

SELECTED EXCERPT:
${cleanSelected.slice(0, 6000)}`,
          generation_config: { thinking_level: 'low' },
          store: false,
        })
      );

      const rewritten = String(interaction.output_text || '')
        .trim()
        .replace(/^```(?:markdown|md)?\s*/i, '')
        .replace(/\s*```$/, '')
        .trim();

      if (!rewritten) {
        res.status(502).json({ error: 'No rewritten clause returned. Please try again.' });
        return;
      }

      res.json({ rewritten: rewritten.slice(0, 12000) });
    } catch (error) {
      const { status, message } = formatAiError(error);
      res.status(status).json({ error: message });
    }
  });

  // Vite dev middleware vs static production build
  const distPath = path.resolve(__dirname, 'dist');
  const indexHtml = path.join(distPath, 'index.html');
  const serveStaticDist = () => {
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  };

  logStartupEnvWarnings();

  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    serveStaticDist();
  } else {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } catch (err) {
      console.warn(
        '[LexCore AI] Vite dev server unavailable; falling back to serving built dist/ files.',
        err instanceof Error ? err.message : String(err)
      );
      serveStaticDist();
    }
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `LexCore AI server listening on http://0.0.0.0:${PORT} (mode: ${isProd ? 'production' : 'development'})`
    );
  });

  server.on('error', (err) => {
    console.error('[LexCore AI] HTTP server error:', err);
    process.exit(1);
  });
}

startServer().catch((err) => {
  console.error('Failed to start LexCore AI server:', err);
  process.exit(1);
});
