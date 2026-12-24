# LexCore AI

An Indian legal intelligence workspace built for analyzing commercial contracts and notices, cross-referencing legacy codes (IPC, CrPC, IEA) with the 2023 criminal statutes (BNS, BNSS, BSA), researching constitutional provisions, conducting document-grounded legal chat, and drafting Indian legal documents.

---

## Core Modules

### 1. Document Analyzer
- Accepts **PDF**, scanned images (**PNG, JPG, WEBP**), **DOCX** (extracted server-side with `mammoth`), and plain **TXT / MD** files up to **12 MB** (plus pasted text).
- Displays a pre-upload **PII Redaction Checklist** advising users to redact Aadhaar, PAN, bank details, and unnecessary contact information before sending documents for analysis.
- Produces a structured **Risk Assessment Matrix** (High, Medium, Standard), party and deadline extraction, missing standard Indian protections, verbatim clause quotes, Indian statutory references, and ready-to-insert redlines for High-Risk clauses.
- Supports print-ready reports and PDF export via `jspdf`.

### 2. Statute & Constitution Explorer
- **Constitution of India Analyzer**: Search by Article number, Part, or legal scenario to review constitutional text, plain-English breakdowns, Fundamental Rights impact, and landmark Supreme Court judgments.
- **Old Law ↔ New Law Cross-Reference**: Interactive mapping between IPC (1860), CrPC (1973), and Indian Evidence Act (1872) and the Bharatiya Nyaya Sanhita (BNS), Bharatiya Nagarik Suraksha Sanhita (BNSS), and Bharatiya Sakshya Adhiniyam (BSA), with an on-demand AI lookup tool.
- **Live Case Law Grounding**: Optional Google Search grounding toggle to fetch recent Supreme Court and High Court judgments with clickable source links.

### 3. Context-Aware Legal AI Chat
- Persistent chat history sidebar backed by Firestore (create, rename, and delete sessions).
- **Attach Analyzed Document**: Ground follow-up questions in any contract, notice, or FIR previously saved in the Document Analyzer.
- **Dual Mode Toggle**: Switch between **Citizen Mode** (plain, jargon-free guidance and step-by-step actions) and **Advocate / Student Mode** (formal terminology, statutory citations, procedural rules, and precedent discussion).
- Optional web-search citation verification toggle (defaults off to conserve API quota).

### 4. Legal Drafter
- Structured Indian legal templates:
  - Non-Disclosure Agreement (NDA)
  - Residential Rent / Leave & License Agreement
  - Legal Notice (e.g., Section 138 NI Act cheque bounce, breach of contract, recovery of dues)
  - RTI (Right to Information) Application
  - Freelance / Employment Service Agreement
- Dynamic form input, editable Markdown/rich-text preview, inline **highlight-to-rewrite AI Rewrite** with undo, Copy, **DOCX** (`docx`) and **PDF** (`jspdf`) export, Print view, and Firestore draft persistence.

### 5. Workspace Shell & Compliance UX
- First-login **Terms of Use & Legal Disclaimer** acceptance saved to the user's Firestore profile.
- Global command palette (`Ctrl+K` / `Cmd+K`) to jump between saved documents, chat sessions, drafts, and constitutional/BNS provisions.
- Root and module-level React Error Boundaries with graceful recovery and a **Reload Workspace** action.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, `lucide-react`, `react-markdown`, `remark-gfm`
- **Backend Proxy**: Node.js, Express 4, `tsx` (`server.ts` mounts Vite middleware in dev and serves `dist/` in production)
- **AI**: `@google/genai` (server-side proxy routes under `/api/legal/*` — API keys never leave the server)
- **Auth & Persistence**: Firebase Authentication (Google & Email/Password) and Cloud Firestore with per-user security rules (`firestore.rules`)
- **Document Processing & Exports**: `mammoth` (DOCX parsing), `docx` (DOCX generation), `jspdf` (PDF report/draft export)

---

## Environment Variable Setup

Copy `.env.example` to `.env.local` for local development (never commit `.env`, `.env.local`, or `firebase-applet-config.json`):

```bash
cp .env.example .env.local
```

Configure the following variables:

| Variable | Scope | Description |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Server | Gemini API key used exclusively by `server.ts` proxy routes (`/api/legal/*`). |
| `APP_URL` | Server | Hosted application URL (used for runtime configuration). |
| `VITE_FIREBASE_API_KEY` | Client | Firebase Web API key. |
| `VITE_FIREBASE_AUTH_DOMAIN` | Client | Firebase Authentication domain. |
| `VITE_FIREBASE_PROJECT_ID` | Client | Firebase Project ID. |
| `VITE_FIREBASE_STORAGE_BUCKET` | Client | Firebase Storage bucket. |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Client | Firebase Cloud Messaging sender ID. |
| `VITE_FIREBASE_APP_ID` | Client | Firebase Web App ID. |
| `VITE_FIREBASE_FIRESTORE_DATABASE_ID` | Client (Optional) | Named Firestore database ID if not using `(default)`. |

If any required `VITE_FIREBASE_*` variables are missing on startup, LexCore AI displays an **Environment setup required** screen listing the exact missing keys rather than failing silently.

---

## Local Development & Production Commands

```bash
# Install dependencies
npm install

# Run full-stack development server (Express + Vite middleware on port 3000)
npm run dev

# Type-check with TypeScript
npm run lint

# Build frontend assets into dist/
npm run build

# Start production server
npm start
```

### Firestore Security Rules Notes
- `firestore.rules` enforces `rules_version = '2'` with a global default-deny catch-all (`allow read, write: if false`).
- Authenticated users can only access and mutate records where `ownerId == request.auth.uid` (and their own `/users/{userId}` profile where `request.auth.uid == userId`).
- Write operations require a verified email (`request.auth.token.email_verified == true`). Newly registered Email/Password users can verify via the in-app banner before saving records.
- Lint rules locally with:
  ```bash
  npx eslint firestore.rules
  ```

---

## Legal Disclaimer

LexCore AI provides **informational legal research and drafting assistance only**. Outputs generated by this application do **not** constitute formal legal advice, do not create an attorney-client relationship, and should not be relied upon as a substitute for advice from a qualified Advocate enrolled with the Bar Council of India. Always verify citations, statutory amendments, limitation periods, stamp duty, and registration requirements against official government gazettes, court records, and professional legal counsel before taking action or executing documents.
