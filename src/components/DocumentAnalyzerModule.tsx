import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  deleteAnalyzedDocumentRecord,
  formatTimestamp,
  saveAnalyzedDocumentRecord,
} from '../lib/workspaceData';
import { AnalyzedDocument, FlaggedClause, RiskLevel } from '../types/legal';

interface DocumentAnalyzerModuleProps {
  uid: string;
  emailVerified: boolean;
  documents: AnalyzedDocument[];
  initialDocId?: string;
}

const JURISDICTIONS = [
  'India (General)',
  'Maharashtra (Mumbai / Pune)',
  'Delhi NCT',
  'Karnataka (Bengaluru)',
  'Tamil Nadu (Chennai)',
  'Telangana (Hyderabad)',
  'Gujarat (Ahmedabad)',
  'West Bengal (Kolkata)',
];

const SAMPLE_CLAUSE_TEXT = `EMPLOYMENT & CONSULTANCY AGREEMENT (EXCERPT)
1. Non-Compete & Exclusivity: The Employee agrees that during the term of employment and for a period of 36 (thirty-six) months following termination for any reason, the Employee shall not join, advise, or establish any competing business anywhere in India or Southeast Asia.
2. Indemnity & Liability: The Employee shall indemnify the Company without any financial cap against all direct, indirect, consequential, or reputational losses arising from any act or omission.
3. Dispute Resolution: Any dispute shall be referred to a sole arbitrator appointed unilaterally by the Managing Director of the Company. The seat of arbitration shall be London, UK, though the governing law is Indian law.
4. Termination: The Company may terminate this Agreement immediately without notice or severance pay, while the Employee must serve 120 days' notice or forfeit 4 months' accrued salary.`;

export function DocumentAnalyzerModule({
  uid,
  emailVerified,
  documents,
  initialDocId,
}: DocumentAnalyzerModuleProps) {
  const [selectedDocId, setSelectedDocId] = useState<string>(initialDocId || documents[0]?.id || '');
  const [jurisdiction, setJurisdiction] = useState('India (General)');
  const [textContent, setTextContent] = useState('');
  const [uploadedFile, setUploadedFile] = useState<{
    name: string;
    mimeType: string;
    base64Data: string;
    sizeKb: number;
  } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'new' | 'detail'>(
    initialDocId || documents.length > 0 ? 'detail' : 'new'
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialDocId && documents.some((d) => d.id === initialDocId)) {
      setSelectedDocId(initialDocId);
      setViewMode('detail');
    } else if (!selectedDocId && documents.length > 0) {
      setSelectedDocId(documents[0].id);
    }
  }, [initialDocId, documents, selectedDocId]);

  const activeDoc = documents.find((d) => d.id === selectedDocId) || null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 8 * 1024 * 1024) {
      setError('Please upload a file smaller than 8 MB.');
      return;
    }

    const isTextLike =
      file.type.startsWith('text/') ||
      file.name.endsWith('.txt') ||
      file.name.endsWith('.md');

    if (isTextLike) {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        setTextContent(result.slice(0, 28000));
        setUploadedFile({
          name: file.name,
          mimeType: 'text/plain',
          base64Data: '',
          sizeKb: Math.max(1, Math.round(file.size / 1024)),
        });
      };
      reader.readAsText(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setUploadedFile({
        name: file.name,
        mimeType: file.type || 'application/pdf',
        base64Data: base64,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
      });
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!emailVerified) {
      setError('Please verify your email address before saving analyzed documents.');
      return;
    }
    const hasText = textContent.trim().length >= 30;
    const hasBinary = Boolean(uploadedFile?.base64Data);
    if (!hasText && !hasBinary) {
      setError('Upload a PDF/image/text document or paste at least a short clause excerpt to analyze.');
      return;
    }

    setAnalyzing(true);
    try {
      const res = await fetch('/api/legal/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: uploadedFile?.name || 'Pasted Agreement Excerpt',
          textContent: hasBinary ? undefined : textContent,
          base64Data: hasBinary ? uploadedFile?.base64Data : undefined,
          mimeType: hasBinary ? uploadedFile?.mimeType : undefined,
          jurisdiction,
        }),
      });

      const data = (await res.json()) as {
        title?: string;
        docType?: string;
        jurisdiction?: string;
        summary?: string;
        overallRisk?: RiskLevel;
        highRiskCount?: number;
        flaggedClauses?: FlaggedClause[];
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || 'Document analysis failed.');
      }

      const savedId = await saveAnalyzedDocumentRecord({
        ownerId: uid,
        title: data.title || uploadedFile?.name || 'Reviewed Agreement',
        fileName: uploadedFile?.name || 'pasted-document.txt',
        docType: data.docType || 'Legal Agreement',
        jurisdiction: data.jurisdiction || jurisdiction,
        summary: data.summary || '',
        overallRisk: data.overallRisk || 'Moderate',
        highRiskCount: data.highRiskCount || 0,
        flaggedClauses: data.flaggedClauses || [],
        sourceExcerpt: hasBinary
          ? `Uploaded file: ${uploadedFile?.name} (${uploadedFile?.sizeKb} KB)`
          : textContent.slice(0, 3800),
      });

      setSelectedDocId(savedId);
      setViewMode('detail');
      setTextContent('');
      setUploadedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze document.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDelete = async (docId: string) => {
    try {
      await deleteAnalyzedDocumentRecord(docId);
      if (selectedDocId === docId) {
        const rest = documents.filter((d) => d.id !== docId);
        setSelectedDocId(rest[0]?.id || '');
        if (rest.length === 0) setViewMode('new');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete document record.');
    }
  };

  const severityLabelStyle = (severity: RiskLevel) => {
    if (severity === 'High') return 'text-red-700 font-semibold';
    if (severity === 'Moderate') return 'text-amber-700 font-semibold';
    return 'text-emerald-700 font-medium';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-200">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">Document Analyzer</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Identify unenforceable restraints, indemnity gaps, and arbitration defects under Indian
            law.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setViewMode('new');
            setError('');
          }}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Upload className="w-3.5 h-3.5 text-amber-400" />
          <span>New analysis</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Saved Documents Sidebar */}
        <aside className="lg:col-span-4 bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900">Analyzed documents</span>
            <span className="text-[11px] font-mono text-zinc-500 tabular-nums">
              {documents.length}
            </span>
          </div>

          {documents.length === 0 ? (
            <div className="p-5 text-xs text-zinc-500 leading-relaxed">
              No contracts analyzed yet. Upload a PDF, scan image, or paste agreement text to run a
              clause-level risk review.
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 max-h-[540px] overflow-y-auto">
              {documents.map((docItem) => {
                const active = viewMode === 'detail' && docItem.id === selectedDocId;
                return (
                  <div
                    key={docItem.id}
                    className={`group px-4 py-3.5 transition-colors ${
                      active ? 'bg-slate-50' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDocId(docItem.id);
                          setViewMode('detail');
                        }}
                        className="flex-1 text-left min-w-0 cursor-pointer"
                      >
                        <p
                          className={`text-xs truncate ${
                            active ? 'font-semibold text-slate-900' : 'font-medium text-slate-800'
                          }`}
                        >
                          {docItem.title}
                        </p>
                        <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                          <span className={severityLabelStyle(docItem.overallRisk)}>
                            {docItem.overallRisk} risk
                          </span>
                          {' · '}
                          <span className="font-mono tabular-nums">
                            {docItem.highRiskCount} high
                          </span>
                          {' · '}
                          {formatTimestamp(docItem.createdAt)}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(docItem.id)}
                        aria-label={`Delete ${docItem.title}`}
                        className="opacity-0 group-hover:opacity-100 p-1 text-zinc-400 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        {/* Main Detail / Upload Area */}
        <section className="lg:col-span-8 bg-white border border-zinc-200 rounded-xl p-6">
          {viewMode === 'new' || !activeDoc ? (
            <form onSubmit={handleAnalyze} className="space-y-5">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Submit a document for risk review
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Upload a PDF/image/text agreement or paste clauses below. Original binary files are
                  analyzed in-memory and never stored raw in your database.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="doc-jurisdiction"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Jurisdiction focus
                  </label>
                  <select
                    id="doc-jurisdiction"
                    value={jurisdiction}
                    onChange={(e) => setJurisdiction(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    {JURISDICTIONS.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    File upload (PDF, image, TXT · max 8 MB)
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.txt,.md,image/png,image/jpeg,image/webp"
                    onChange={handleFileChange}
                    className="w-full text-xs text-zinc-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-medium file:bg-slate-900 file:text-white hover:file:bg-slate-800 cursor-pointer"
                  />
                </div>
              </div>

              {uploadedFile && (
                <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-amber-700 shrink-0" />
                    <span className="font-medium text-slate-800 truncate">{uploadedFile.name}</span>
                    <span className="text-zinc-500 font-mono tabular-nums shrink-0">
                      {uploadedFile.sizeKb} KB
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUploadedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="text-zinc-500 hover:text-slate-900 font-medium cursor-pointer shrink-0 ml-2"
                  >
                    Remove
                  </button>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="doc-text" className="text-xs font-medium text-slate-700">
                    Or paste contract / legal notice text
                  </label>
                  <button
                    type="button"
                    onClick={() => setTextContent(SAMPLE_CLAUSE_TEXT)}
                    className="text-xs font-medium text-amber-700 hover:text-amber-800 cursor-pointer"
                  >
                    Load sample excerpt
                  </button>
                </div>
                <textarea
                  id="doc-text"
                  value={textContent}
                  onChange={(e) => setTextContent(e.target.value)}
                  rows={8}
                  placeholder="Paste agreement clauses, employment terms, lease deeds, or legal notice text here…"
                  className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-xs font-mono leading-relaxed text-slate-900 placeholder:text-zinc-400 focus:border-slate-900"
                />
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-zinc-200">
                {documents.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setViewMode('detail')}
                    className="px-4 py-2 text-xs font-medium rounded-lg border border-zinc-300 text-slate-700 hover:bg-zinc-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={analyzing}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {analyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                      <span>Analyzing clauses…</span>
                    </>
                  ) : (
                    <span>Run Indian law review</span>
                  )}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-6">
              <div className="pb-4 border-b border-zinc-200">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-zinc-500">
                      {activeDoc.docType} · {activeDoc.jurisdiction} ·{' '}
                      <span className="font-mono">{formatTimestamp(activeDoc.createdAt)}</span>
                    </p>
                    <h2 className="mt-1 font-display text-xl font-semibold text-slate-900">
                      {activeDoc.title}
                    </h2>
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`text-sm ${severityLabelStyle(activeDoc.overallRisk)}`}>
                      {activeDoc.overallRisk} overall risk
                    </p>
                    <p className="text-xs font-mono text-zinc-500 tabular-nums mt-0.5">
                      {activeDoc.highRiskCount} high-risk flagged
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-sm text-zinc-700 leading-relaxed">{activeDoc.summary}</p>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-900 mb-3">
                  Clause findings ({activeDoc.flaggedClauses.length})
                </h3>

                {activeDoc.flaggedClauses.length === 0 ? (
                  <div className="flex items-center gap-2 text-xs text-emerald-700 py-4">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>No adverse clauses were flagged in this excerpt.</span>
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-200 border border-zinc-200 rounded-xl overflow-hidden">
                    {activeDoc.flaggedClauses.map((clause, idx) => (
                      <div key={`${clause.heading}-${idx}`} className="p-4 bg-white space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2">
                            {clause.severity === 'High' && (
                              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
                            )}
                            <h4 className="text-sm font-semibold text-slate-900">
                              {clause.heading}
                            </h4>
                          </div>
                          <span className={`text-xs shrink-0 ${severityLabelStyle(clause.severity)}`}>
                            {clause.severity}
                          </span>
                        </div>

                        <p className="text-xs text-zinc-700 leading-relaxed">{clause.issue}</p>

                        <div className="pt-1.5 text-xs text-zinc-600">
                          <span className="font-semibold text-slate-900">Recommended edit: </span>
                          {clause.recommendation}
                        </div>

                        <p className="text-[11px] font-mono text-amber-800 pt-1">
                          Reference: {clause.indianLawRef}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
