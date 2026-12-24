import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  History,
  Loader2,
  Printer,
  ShieldAlert,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  deleteAnalyzedDocumentRecord,
  formatTimestamp,
  saveAnalyzedDocumentRecord,
} from '../lib/workspaceData';
import { exportAnalysisPdf } from '../lib/exportAnalysisPdf';
import { postJsonWithTimeout } from '../lib/apiClient';
import { useToast } from './ToastProvider';
import { EmptyState } from './EmptyState';
import { AnalysisReportSkeleton } from './Skeletons';
import {
  AnalyzedDocument,
  CriticalDeadline,
  DocumentParty,
  FlaggedClause,
  MissingProtection,
  RiskLevel,
} from '../types/legal';

interface DocumentAnalyzerModuleProps {
  uid: string;
  emailVerified: boolean;
  documents: AnalyzedDocument[];
  initialDocId?: string;
}

interface SessionPreviewAsset {
  url: string;
  mimeType: string;
  fileName: string;
  extractedText?: string;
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

const SAMPLE_DOCUMENT_TEXT = `COMMERCIAL LEAVE & LICENSE AGREEMENT (EXCERPT)
Date of Execution: 15 January 2027
Licensor: Mehta Commercial Properties LLP, Mumbai
Licensee: Verdant Software Pvt. Ltd., Bengaluru

Clause 2. Tenure & Security Deposit
The license shall run for 36 months commencing 01 February 2027. The Licensee shall pay an interest-free refundable security deposit of INR 24,00,000/- upon signing.

Clause 4. License Fee & Escalation
Monthly license fee is INR 4,00,000/- payable on or before the 5th day of each calendar month, escalating by 12% annually. Late payments attract penalty interest at 36% per annum compounded monthly.

Clause 7. Termination & Lock-In
The Licensor may terminate this Agreement at any time upon 7 days' written notice without assigning cause. The Licensee cannot terminate during the first 30 months and forfeits 100% of the Security Deposit upon early exit.

Clause 9. Indemnity
The Licensee shall fully indemnify and hold harmless the Licensor without any monetary cap against all direct, indirect, consequential, special, or third-party claims whatsoever.

Clause 11. Post-Term Non-Compete
For 24 months after expiration, the Licensee and its founders shall not lease or operate any software office within a 15 km radius of Lower Parel, Mumbai.

Clause 14. Dispute Resolution
Any dispute shall be resolved by a sole arbitrator appointed exclusively by the Managing Partner of the Licensor. Courts at Jaipur, Rajasthan shall have exclusive jurisdiction despite the property being located in Mumbai.`;

function normalizeRisk(sev: string): 'High' | 'Medium' | 'Standard' {
  if (sev === 'High') return 'High';
  if (sev === 'Medium' || sev === 'Moderate') return 'Medium';
  return 'Standard';
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const ANALYSIS_STEPS = [
  'Reading document',
  'Extracting clauses',
  'Checking Indian statutory compliance',
  'Generating redlines',
];

export function DocumentAnalyzerModule({
  uid,
  emailVerified,
  documents,
  initialDocId,
}: DocumentAnalyzerModuleProps) {
  const toast = useToast();
  const [selectedDocId, setSelectedDocId] = useState<string>(initialDocId || documents[0]?.id || '');
  const [viewMode, setViewMode] = useState<'new' | 'detail'>(
    initialDocId || documents.length > 0 ? 'detail' : 'new'
  );
  const [historyOpen, setHistoryOpen] = useState(false);

  // Upload state
  const [jurisdiction, setJurisdiction] = useState('India (General)');
  const [textContent, setTextContent] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<{
    name: string;
    mimeType: string;
    base64Data: string;
    sizeBytes: number;
    previewUrl: string;
  } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisStep, setAnalysisStep] = useState(0);
  const [error, setError] = useState('');

  // Split-screen interactive analysis state
  const [clauseFilter, setClauseFilter] = useState<'All' | 'High' | 'Medium' | 'Standard'>('All');
  const [reportTab, setReportTab] = useState<'all' | 'matrix' | 'missing' | 'redlines'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewCache, setPreviewCache] = useState<Record<string, SessionPreviewAsset>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [piiChecklist, setPiiChecklist] = useState({
    aadhaar: false,
    pan: false,
    bank: false,
    contact: false,
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const reattachInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialDocId && documents.some((d) => d.id === initialDocId)) {
      setSelectedDocId(initialDocId);
      setViewMode('detail');
    } else if (!selectedDocId && documents.length > 0) {
      setSelectedDocId(documents[0].id);
    }
  }, [initialDocId, documents, selectedDocId]);

  const activeDoc = documents.find((d) => d.id === selectedDocId) || null;
  const activePreview = activeDoc ? previewCache[activeDoc.id] : undefined;

  const matrixCounts = useMemo(() => {
    const clauses = activeDoc?.flaggedClauses || [];
    return {
      high: clauses.filter((c) => normalizeRisk(c.severity) === 'High').length,
      medium: clauses.filter((c) => normalizeRisk(c.severity) === 'Medium').length,
      standard: clauses.filter((c) => normalizeRisk(c.severity) === 'Standard').length,
    };
  }, [activeDoc]);

  const sortedFilteredClauses = useMemo(() => {
    const clauses = [...(activeDoc?.flaggedClauses || [])];
    const order = { High: 0, Medium: 1, Standard: 2 };
    clauses.sort((a, b) => order[normalizeRisk(a.severity)] - order[normalizeRisk(b.severity)]);
    if (clauseFilter === 'All') return clauses;
    return clauses.filter((c) => normalizeRisk(c.severity) === clauseFilter);
  }, [activeDoc, clauseFilter]);

  const highRiskClauses = useMemo(
    () =>
      (activeDoc?.flaggedClauses || []).filter(
        (c) => normalizeRisk(c.severity) === 'High' && (c.redlineWording || c.recommendation)
      ),
    [activeDoc]
  );

  const processSelectedFile = (file: File) => {
    setError('');
    if (file.size > 12 * 1024 * 1024) {
      const msg = `File "${file.name}" (${formatBytes(file.size)}) exceeds the 12 MB limit. Please compress or split the document before uploading.`;
      setError(msg);
      toast.error('File exceeds the 12 MB upload limit.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const lower = file.name.toLowerCase();
    const isTxt = file.type.startsWith('text/') || lower.endsWith('.txt') || lower.endsWith('.md');
    const isDocx =
      lower.endsWith('.docx') ||
      file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    const isPdf = lower.endsWith('.pdf') || file.type === 'application/pdf';
    const isImage = ['image/png', 'image/jpeg', 'image/webp'].includes(file.type.toLowerCase());

    if (!isTxt && !isDocx && !isPdf && !isImage) {
      const msg = 'Unsupported format. Please upload PDF, PNG, JPG, WEBP, DOCX, TXT, or Markdown.';
      setError(msg);
      toast.error('Unsupported file format.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (isTxt) {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        setTextContent(result.slice(0, 36000));
        setUploadedFile({
          name: file.name,
          mimeType: 'text/plain',
          base64Data: '',
          sizeBytes: file.size,
          previewUrl: '',
        });
      };
      reader.readAsText(file);
      return;
    }

    const blobUrl = isPdf || isImage ? URL.createObjectURL(file) : '';
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setUploadedFile({
        name: file.name,
        mimeType:
          file.type ||
          (isPdf
            ? 'application/pdf'
            : isDocx
              ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
              : 'application/octet-stream'),
        base64Data: base64,
        sizeBytes: file.size,
        previewUrl: blobUrl,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processSelectedFile(file);
  };

  const handleReattachPreview = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeDoc) return;
    const url = URL.createObjectURL(file);
    setPreviewCache((prev) => ({
      ...prev,
      [activeDoc.id]: {
        url,
        mimeType: file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/png'),
        fileName: file.name,
      },
    }));
    if (reattachInputRef.current) reattachInputRef.current.value = '';
  };

  useEffect(() => {
    if (!analyzing) {
      setAnalysisStep(0);
      return;
    }
    setAnalysisStep(0);
    const t1 = window.setTimeout(() => setAnalysisStep(1), 1600);
    const t2 = window.setTimeout(() => setAnalysisStep(2), 4200);
    const t3 = window.setTimeout(() => setAnalysisStep(3), 7500);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [analyzing]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!emailVerified) {
      const msg = 'Please verify your email address before saving analyzed documents.';
      setError(msg);
      toast.error(msg);
      return;
    }

    const hasText = textContent.trim().length >= 30;
    const hasBinary = Boolean(uploadedFile?.base64Data);
    if (!hasText && !hasBinary) {
      const msg = 'Upload a PDF, scanned image, or DOCX file, or paste at least a short clause excerpt.';
      setError(msg);
      toast.info(msg);
      return;
    }

    setAnalyzing(true);
    try {
      const pendingFile = uploadedFile;
      const data = await postJsonWithTimeout<{
        title?: string;
        docType?: string;
        jurisdiction?: string;
        effectiveDate?: string;
        summary?: string;
        overallRisk?: RiskLevel;
        highRiskCount?: number;
        mediumRiskCount?: number;
        standardCount?: number;
        parties?: DocumentParty[];
        deadlines?: CriticalDeadline[];
        flaggedClauses?: FlaggedClause[];
        missingProtections?: MissingProtection[];
        extractedPreviewText?: string;
      }>(
        '/api/legal/analyze',
        {
          fileName: pendingFile?.name || 'Pasted Legal Document.txt',
          textContent: hasBinary ? undefined : textContent,
          base64Data: hasBinary ? pendingFile?.base64Data : undefined,
          mimeType: hasBinary ? pendingFile?.mimeType : undefined,
          jurisdiction,
        },
        { timeoutMs: 100_000 }
      );

      const excerptText = data.extractedPreviewText || textContent.slice(0, 7800) || '';
      const savedId = await saveAnalyzedDocumentRecord({
        ownerId: uid,
        title: data.title || pendingFile?.name || 'Reviewed Agreement',
        fileName: pendingFile?.name || 'pasted-document.txt',
        docType: data.docType || 'Legal Agreement',
        jurisdiction: data.jurisdiction || jurisdiction,
        effectiveDate: data.effectiveDate || 'Not specified',
        summary: data.summary || '',
        overallRisk: data.overallRisk || 'Medium',
        highRiskCount: data.highRiskCount || 0,
        mediumRiskCount: data.mediumRiskCount || 0,
        standardCount: data.standardCount || 0,
        mimeType: pendingFile?.mimeType || 'text/plain',
        fileSizeBytes: pendingFile?.sizeBytes || new Blob([textContent]).size,
        parties: data.parties || [],
        deadlines: data.deadlines || [],
        missingProtections: data.missingProtections || [],
        flaggedClauses: data.flaggedClauses || [],
        sourceExcerpt: excerptText,
      });

      if (pendingFile?.previewUrl) {
        setPreviewCache((prev) => ({
          ...prev,
          [savedId]: {
            url: pendingFile.previewUrl,
            mimeType: pendingFile.mimeType,
            fileName: pendingFile.name,
            extractedText: excerptText,
          },
        }));
      } else if (excerptText) {
        setPreviewCache((prev) => ({
          ...prev,
          [savedId]: {
            url: '',
            mimeType: pendingFile?.mimeType || 'text/plain',
            fileName: pendingFile?.name || 'pasted-document.txt',
            extractedText: excerptText,
          },
        }));
      }

      setSelectedDocId(savedId);
      setViewMode('detail');
      setClauseFilter('All');
      setReportTab('all');
      setTextContent('');
      setUploadedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      toast.success('Document analyzed and saved to your workspace.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to analyze document.';
      setError(msg);
      toast.error(msg);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDelete = async (docId: string) => {
    setError('');
    try {
      await deleteAnalyzedDocumentRecord(docId);
      setConfirmDeleteId(null);
      if (selectedDocId === docId) {
        const rest = documents.filter((d) => d.id !== docId);
        setSelectedDocId(rest[0]?.id || '');
        if (rest.length === 0) setViewMode('new');
      }
      toast.info('Document review deleted.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not delete document record.';
      setError(msg);
      toast.error(msg);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
      toast.success('Clause redline copied to clipboard.');
    } catch {
      const msg = 'Unable to copy automatically. Select the text and copy manually.';
      setError(msg);
      toast.error(msg);
    }
  };

  const handleExportPdf = (docItem: AnalyzedDocument) => {
    try {
      exportAnalysisPdf(docItem);
      toast.success('PDF risk report exported.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not export PDF report.');
    }
  };

  const riskStyles = (sev: string) => {
    const norm = normalizeRisk(sev);
    if (norm === 'High') {
      return {
        label: 'High Risk',
        text: 'text-red-700',
        headerBg: 'bg-red-50/70',
        border: 'border-red-200',
      };
    }
    if (norm === 'Medium') {
      return {
        label: 'Medium Risk',
        text: 'text-amber-800',
        headerBg: 'bg-amber-50/70',
        border: 'border-amber-200',
      };
    }
    return {
      label: 'Standard',
      text: 'text-emerald-800',
      headerBg: 'bg-emerald-50/60',
      border: 'border-emerald-200',
    };
  };

  const renderLeftPreview = () => {
    if (!activeDoc) return null;
    const isPdfPreview =
      activePreview?.url &&
      (activePreview.mimeType === 'application/pdf' ||
        activePreview.fileName.toLowerCase().endsWith('.pdf'));
    const isImagePreview = activePreview?.url && activePreview.mimeType.startsWith('image/');
    const textPreview = activePreview?.extractedText || activeDoc.sourceExcerpt;

    return (
      <div className="bg-white border border-zinc-200 rounded-xl flex flex-col overflow-hidden h-[360px] sm:h-[460px] lg:h-[calc(100vh-225px)] lg:min-h-[540px] lg:sticky lg:top-4">
        <div className="px-4 py-3 border-b border-zinc-200 bg-zinc-50/70 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-slate-600 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">{activeDoc.fileName}</p>
              <p className="text-[11px] text-zinc-500 font-mono truncate">
                {activeDoc.docType}
                {activeDoc.fileSizeBytes ? ` · ${formatBytes(activeDoc.fileSizeBytes)}` : ''}
              </p>
            </div>
          </div>

          {!isPdfPreview && !isImagePreview && (
            <>
              <input
                ref={reattachInputRef}
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                onChange={handleReattachPreview}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => reattachInputRef.current?.click()}
                className="text-[11px] font-medium text-slate-700 hover:text-amber-700 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Attach visual preview
              </button>
            </>
          )}
        </div>

        <div className="flex-1 bg-zinc-100/70 overflow-auto">
          {isPdfPreview ? (
            <iframe
              src={activePreview.url}
              title={`Preview of ${activeDoc.fileName}`}
              className="w-full h-full border-0 bg-white"
            />
          ) : isImagePreview ? (
            <div className="p-4 flex items-start justify-center min-h-full">
              <img
                src={activePreview.url}
                alt={`Scanned document preview of ${activeDoc.fileName}`}
                className="max-w-full rounded-lg border border-zinc-200 bg-white"
              />
            </div>
          ) : textPreview ? (
            <div className="p-6 bg-white min-h-full">
              <p className="text-[11px] font-medium text-zinc-500 mb-3">
                Extracted document text preview
              </p>
              <pre className="text-xs font-mono text-slate-800 whitespace-pre-wrap leading-relaxed">
                {textPreview}
              </pre>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center">
              <FileText className="w-8 h-8 text-zinc-400 mb-3" />
              <p className="text-sm font-medium text-slate-800">
                Source preview unavailable across sessions
              </p>
              <p className="mt-1 text-xs text-zinc-500 max-w-xs">
                For privacy and database efficiency, original PDFs and images are not persisted in
                Firestore. Re-attach the file locally to inspect it side-by-side.
              </p>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="print:hidden flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-zinc-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900">
            Document Analyzer
          </h1>
          <p className="text-xs text-zinc-500 mt-1">
            Native multimodal review for PDFs, scanned images, and DOCX agreements under Indian law.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {documents.length > 0 && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setHistoryOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-slate-800 hover:bg-zinc-50 cursor-pointer whitespace-nowrap"
              >
                <History className="w-3.5 h-3.5 text-zinc-600" />
                <span>History ({documents.length})</span>
              </button>

              {historyOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white border border-zinc-200 rounded-xl shadow-lg z-30 overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-zinc-100 text-xs font-semibold text-slate-900">
                    Saved document reviews
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-zinc-100">
                    {documents.map((d) => {
                      const s = riskStyles(d.overallRisk);
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            setSelectedDocId(d.id);
                            setViewMode('detail');
                            setClauseFilter('All');
                            setReportTab('all');
                            setHistoryOpen(false);
                          }}
                          className={`w-full text-left px-3.5 py-2.5 hover:bg-zinc-50 cursor-pointer ${
                            selectedDocId === d.id && viewMode === 'detail' ? 'bg-slate-50' : ''
                          }`}
                        >
                          <p className="text-xs font-medium text-slate-900 truncate">{d.title}</p>
                          <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                            <span className={`font-medium ${s.text}`}>{s.label}</span>
                            {' · '}
                            {d.docType}
                            {' · '}
                            {formatTimestamp(d.createdAt)}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {viewMode === 'detail' && activeDoc && (
            <>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-slate-900 hover:bg-zinc-50 cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5 text-slate-600" />
                <span>Print</span>
              </button>

              <button
                type="button"
                onClick={() => handleExportPdf(activeDoc)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-slate-900 hover:bg-zinc-50 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-amber-700" />
                <span>Export PDF</span>
              </button>

              {confirmDeleteId === activeDoc.id ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleDelete(activeDoc.id)}
                    className="px-2.5 py-2 text-xs font-medium rounded-lg bg-red-700 text-white hover:bg-red-800 cursor-pointer whitespace-nowrap"
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="px-2.5 py-2 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-zinc-700 cursor-pointer whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(activeDoc.id)}
                  aria-label="Delete document review"
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-zinc-600 hover:text-red-700 hover:border-red-200 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={() => {
              setViewMode('new');
              setHistoryOpen(false);
              setError('');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5 text-amber-400" />
            <span>Upload document</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="print:hidden flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <span>{error}</span>
        </div>
      )}

      {/* Multi-step Analysis Progress & Shimmer Skeleton */}
      {analyzing ? (
        <div className="space-y-5">
          <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-amber-800">Analyzing document</p>
                <h2 className="font-display text-xl font-semibold text-slate-900 mt-0.5">
                  {uploadedFile?.name || 'Legal Document Review'}
                </h2>
              </div>
              <Loader2 className="w-5 h-5 animate-spin text-amber-700 shrink-0" />
            </div>

            <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
              {ANALYSIS_STEPS.map((label, idx) => {
                const done = idx < analysisStep;
                const current = idx === analysisStep;
                return (
                  <li
                    key={label}
                    className={`rounded-lg border px-3.5 py-2.5 flex items-center gap-2.5 text-xs transition-colors ${
                      done
                        ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                        : current
                          ? 'border-amber-300 bg-amber-50/70 text-slate-900 font-medium'
                          : 'border-zinc-200 bg-zinc-50/60 text-zinc-400'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    ) : current ? (
                      <Loader2 className="w-4 h-4 animate-spin text-amber-700 shrink-0" />
                    ) : (
                      <span className="w-4 h-4 rounded-full border border-zinc-300 text-[10px] font-mono flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                    )}
                    <span className="leading-snug">{label}</span>
                  </li>
                );
              })}
            </ol>
          </div>
          <AnalysisReportSkeleton />
        </div>
      ) : viewMode === 'new' || !activeDoc ? (
        <div className="space-y-6">
          <form
            onSubmit={handleAnalyze}
            className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5 max-w-4xl"
          >
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Upload contract, notice, or FIR
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                PDFs and scanned images are read directly via multimodal AI without external OCR.
                DOCX files are extracted cleanly on the server.
              </p>
            </div>

            {/* Privacy & PII Redaction Checklist */}
            <div className="rounded-xl border border-amber-200 bg-amber-50/55 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                  <p className="text-xs font-semibold text-amber-950">
                    Privacy &amp; PII Redaction Checklist (Recommended)
                  </p>
                </div>
                <span className="text-[11px] font-mono text-amber-900/80 tabular-nums">
                  {Object.values(piiChecklist).filter(Boolean).length} / 4 checked
                </span>
              </div>
              <p className="text-[11px] text-amber-950/85 leading-relaxed">
                Before uploading, consider redacting sensitive personal data if you prefer not to
                send it for AI analysis. Original PDFs and images are never stored permanently in
                Firestore.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5 text-[11px] text-slate-800">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={piiChecklist.aadhaar}
                    onChange={(e) =>
                      setPiiChecklist((prev) => ({ ...prev, aadhaar: e.target.checked }))
                    }
                    className="w-3.5 h-3.5 accent-slate-900 shrink-0"
                  />
                  <span>Aadhaar numbers (12-digit ID / VID)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={piiChecklist.pan}
                    onChange={(e) =>
                      setPiiChecklist((prev) => ({ ...prev, pan: e.target.checked }))
                    }
                    className="w-3.5 h-3.5 accent-slate-900 shrink-0"
                  />
                  <span>PAN &amp; tax identification numbers</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={piiChecklist.bank}
                    onChange={(e) =>
                      setPiiChecklist((prev) => ({ ...prev, bank: e.target.checked }))
                    }
                    className="w-3.5 h-3.5 accent-slate-900 shrink-0"
                  />
                  <span>Bank account, IFSC &amp; card numbers</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={piiChecklist.contact}
                    onChange={(e) =>
                      setPiiChecklist((prev) => ({ ...prev, contact: e.target.checked }))
                    }
                    className="w-3.5 h-3.5 accent-slate-900 shrink-0"
                  />
                  <span>Unnecessary phone, email &amp; home address</span>
                </label>
              </div>
            </div>

            {/* Drag & Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border border-dashed rounded-xl px-6 py-9 text-center transition-colors cursor-pointer ${
                dragActive
                  ? 'border-amber-600 bg-amber-50/40'
                  : 'border-zinc-300 bg-zinc-50/60 hover:bg-zinc-50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt,.md,image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) processSelectedFile(file);
                }}
                className="hidden"
              />
              <Upload className="w-6 h-6 text-slate-600 mx-auto mb-2.5" />
              <p className="text-sm font-medium text-slate-900">
                Drop a legal document here, or click to browse
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Supported formats: PDF, PNG, JPG, WEBP, DOCX, TXT, MD · Maximum file size: 12 MB
              </p>
              <p className="mt-1 text-[11px] text-zinc-400">
                Tip: For contracts larger than 12 MB, export only the executed clauses or compress scanned pages before uploading.
              </p>
            </div>

            {uploadedFile && (
              <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-2.5 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-amber-700 shrink-0" />
                  <span className="font-medium text-slate-900 truncate">{uploadedFile.name}</span>
                  <span className="text-zinc-500 font-mono tabular-nums shrink-0">
                    {formatBytes(uploadedFile.sizeBytes)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setUploadedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="font-medium text-zinc-600 hover:text-red-700 cursor-pointer shrink-0 ml-3"
                >
                  Remove
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="doc-jurisdiction"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Jurisdiction hint (optional)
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
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="doc-paste" className="text-xs font-medium text-slate-700">
                  Or paste contract / notice text directly
                </label>
                <button
                  type="button"
                  onClick={() => setTextContent(SAMPLE_DOCUMENT_TEXT)}
                  className="text-xs font-medium text-amber-700 hover:text-amber-800 cursor-pointer"
                >
                  Load sample commercial lease
                </button>
              </div>
              <textarea
                id="doc-paste"
                value={textContent}
                onChange={(e) => setTextContent(e.target.value)}
                rows={7}
                placeholder="Paste lease agreements, NDAs, Section 138 legal notices, or FIR text here…"
                className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-xs font-mono leading-relaxed text-slate-900 placeholder:text-zinc-400"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-200">
              {documents.length > 0 && (
                <button
                  type="button"
                  onClick={() => setViewMode('detail')}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-zinc-300 text-slate-700 hover:bg-zinc-50 cursor-pointer"
                >
                  Back to last review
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
                    <span>Reading & analyzing document…</span>
                  </>
                ) : (
                  <span>Run structured analysis</span>
                )}
              </button>
            </div>
          </form>

          {/* Saved Reviews Grid below upload form */}
          {documents.length === 0 ? (
            <div className="max-w-4xl bg-white border border-zinc-200 rounded-xl">
              <EmptyState
                compact
                icon={FileText}
                title="No documents analyzed yet"
                description="Upload a contract, lease, legal notice, or FIR above to generate a risk matrix and redline suggestions."
                ctaLabel="Load sample commercial lease"
                onCta={() => {
                  setTextContent(SAMPLE_DOCUMENT_TEXT);
                  toast.info('Sample commercial lease loaded. Click Run structured analysis.');
                }}
              />
            </div>
          ) : (
            <div className="max-w-4xl">
              <h3 className="text-xs font-semibold text-slate-900 mb-3">
                Previously analyzed documents ({documents.length})
              </h3>
              <div className="bg-white border border-zinc-200 rounded-xl divide-y divide-zinc-100 overflow-hidden">
                {documents.map((docItem) => {
                  const s = riskStyles(docItem.overallRisk);
                  return (
                    <div
                      key={docItem.id}
                      className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-zinc-50/70 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDocId(docItem.id);
                          setViewMode('detail');
                          setClauseFilter('All');
                          setReportTab('all');
                        }}
                        className="flex-1 text-left min-w-0 cursor-pointer"
                      >
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {docItem.title}
                        </p>
                        <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                          <span className={`font-medium ${s.text}`}>{s.label}</span>
                          {' · '}
                          {docItem.docType}
                          {' · '}
                          {docItem.jurisdiction}
                          {' · '}
                          <span className="font-mono">{formatTimestamp(docItem.createdAt)}</span>
                        </p>
                      </button>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleExportPdf(docItem)}
                          className="text-xs font-medium text-slate-700 hover:text-amber-700 cursor-pointer"
                        >
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(docItem.id)}
                          aria-label={`Delete ${docItem.title}`}
                          className="p-1 text-zinc-400 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Split-Screen View: Document Preview (Left) + Interactive Analysis (Right) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start print:block">
          {/* Print-Only LexCore AI Report Header */}
          <div className="hidden print:block mb-5 pb-4 border-b-2 border-slate-900">
            <div className="flex items-baseline justify-between gap-4">
              <p className="font-display text-xl font-bold text-slate-900">LexCore AI</p>
              <p className="text-[10px] font-mono text-amber-800">
                Indian Law Document Risk Report
              </p>
            </div>
            <p className="text-[10px] text-zinc-500 mt-1">
              File: {activeDoc.fileName} · Jurisdiction: {activeDoc.jurisdiction} · Generated{' '}
              {new Intl.DateTimeFormat('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              }).format(new Date())}
            </p>
          </div>

          {/* Left: Document Preview (hidden in print) */}
          <div className="lg:col-span-5 print:hidden">{renderLeftPreview()}</div>

          {/* Right: Structured Interactive Legal Analysis */}
          <div className="lg:col-span-7 space-y-5 print:w-full">
            {/* Classification & Jurisdiction Card */}
            <section className="print-card bg-white border border-zinc-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-zinc-500">
                    {activeDoc.docType} · {activeDoc.jurisdiction}
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-semibold text-slate-900 leading-snug">
                    {activeDoc.title}
                  </h2>
                </div>
                <span className={`text-xs font-semibold shrink-0 ${riskStyles(activeDoc.overallRisk).text}`}>
                  {riskStyles(activeDoc.overallRisk).label} overall
                </span>
              </div>

              <p className="text-sm text-zinc-700 leading-relaxed">{activeDoc.summary}</p>

              {/* Inline Risk Distribution Summary */}
              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-zinc-100 text-xs">
                <div>
                  <p className="text-zinc-500">High Risk</p>
                  <p className="mt-0.5 font-mono text-lg font-semibold text-red-700 tabular-nums">
                    {matrixCounts.high}
                  </p>
                </div>
                <div>
                  <p className="text-zinc-500">Medium Risk</p>
                  <p className="mt-0.5 font-mono text-lg font-semibold text-amber-700 tabular-nums">
                    {matrixCounts.medium}
                  </p>
                </div>
                <div>
                  <p className="text-zinc-500">Standard</p>
                  <p className="mt-0.5 font-mono text-lg font-semibold text-emerald-700 tabular-nums">
                    {matrixCounts.standard}
                  </p>
                </div>
              </div>
            </section>

            {/* Report Section Switcher */}
            <div className="print:hidden flex flex-wrap items-center gap-1 p-1 bg-zinc-100 rounded-lg w-fit">
              {(
                [
                  { id: 'all', label: 'All Sections' },
                  { id: 'matrix', label: `Risk Matrix (${activeDoc.flaggedClauses.length})` },
                  {
                    id: 'missing',
                    label: `Missing (${activeDoc.missingProtections?.length || 0})`,
                  },
                  { id: 'redlines', label: `Redlines (${highRiskClauses.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setReportTab(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    reportTab === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-zinc-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Key Parties, Effective Dates & Critical Deadlines */}
            {reportTab === 'all' &&
              ((activeDoc.parties && activeDoc.parties.length > 0) ||
                (activeDoc.deadlines && activeDoc.deadlines.length > 0) ||
                (activeDoc.effectiveDate && activeDoc.effectiveDate !== 'Not specified')) && (
                <section className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-zinc-100">
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      Key Parties, Effective Dates & Critical Deadlines
                    </h3>
                    {activeDoc.effectiveDate && (
                      <span className="text-xs font-mono text-zinc-600">
                        Effective: {activeDoc.effectiveDate}
                      </span>
                    )}
                  </div>

                  {activeDoc.parties && activeDoc.parties.length > 0 && (
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 mb-2">
                        <Users className="w-3.5 h-3.5 text-zinc-500" />
                        <span>Key parties</span>
                      </div>
                      <ul className="divide-y divide-zinc-100 text-xs">
                        {activeDoc.parties.map((p, i) => (
                          <li key={`${p.name}-${i}`} className="py-2 flex items-baseline justify-between gap-4">
                            <span className="font-medium text-slate-900">{p.name}</span>
                            <span className="text-zinc-500 text-right shrink-0">{p.role}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {activeDoc.deadlines && activeDoc.deadlines.length > 0 && (
                    <div className="pt-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 mb-2">
                        <CalendarClock className="w-3.5 h-3.5 text-amber-700" />
                        <span>Critical deadlines & notice windows</span>
                      </div>
                      <ul className="divide-y divide-zinc-100 text-xs">
                        {activeDoc.deadlines.map((d, i) => (
                          <li key={`${d.label}-${i}`} className="py-2.5 space-y-0.5">
                            <div className="flex items-baseline justify-between gap-3">
                              <span className="font-medium text-slate-900">{d.label}</span>
                              <span className="font-mono text-[11px] font-medium text-amber-800 shrink-0">
                                {d.dateOrWindow}
                              </span>
                            </div>
                            <p className="text-zinc-600 leading-relaxed">{d.significance}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              )}

            {/* Risk Assessment Matrix */}
            {(reportTab === 'all' || reportTab === 'matrix') && (
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Risk Assessment Matrix
                  </h3>

                  <div className="flex items-center gap-1">
                    {(['All', 'High', 'Medium', 'Standard'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setClauseFilter(lvl)}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer transition-colors ${
                          clauseFilter === lvl
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                        }`}
                      >
                        {lvl === 'High'
                          ? 'High Risk'
                          : lvl === 'Medium'
                            ? 'Medium Risk'
                            : lvl}
                      </button>
                    ))}
                  </div>
                </div>

                {sortedFilteredClauses.length === 0 ? (
                  <div className="bg-white border border-zinc-200 rounded-xl p-6 text-center text-xs text-zinc-500">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 mx-auto mb-2" />
                    No clauses in this risk category.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {sortedFilteredClauses.map((clause, idx) => {
                      const s = riskStyles(clause.severity);
                      const isHigh = normalizeRisk(clause.severity) === 'High';
                      return (
                        <article
                          key={`${clause.heading}-${idx}`}
                          className={`bg-white border ${s.border} rounded-xl overflow-hidden`}
                        >
                          <div className={`px-4 py-2.5 ${s.headerBg} border-b ${s.border} flex items-center justify-between gap-3`}>
                            <h4 className="text-xs font-semibold text-slate-900">
                              {clause.heading}
                            </h4>
                            <span className={`inline-flex items-center gap-1 text-[11px] font-semibold shrink-0 ${s.text}`}>
                              {isHigh && <AlertTriangle className="w-3.5 h-3.5" />}
                              {s.label}
                            </span>
                          </div>

                          <div className="p-4 space-y-2.5 text-xs">
                            {clause.exactQuote && (
                              <blockquote className="rounded-lg bg-zinc-50 border border-zinc-200 px-3 py-2 text-[11.5px] font-mono text-zinc-700 leading-relaxed">
                                “{clause.exactQuote}”
                              </blockquote>
                            )}

                            <div>
                              <span className="font-semibold text-slate-900">Plain-English explanation: </span>
                              <span className="text-zinc-700 leading-relaxed">{clause.issue}</span>
                            </div>

                            {clause.recommendation && (
                              <div>
                                <span className="font-semibold text-slate-900">Recommendation: </span>
                                <span className="text-zinc-700 leading-relaxed">
                                  {clause.recommendation}
                                </span>
                              </div>
                            )}

                            <p className="text-[11px] font-mono text-amber-800 pt-0.5">
                              {clause.indianLawRef}
                            </p>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Missing Standard Protections */}
            {(reportTab === 'all' || reportTab === 'missing') && (
              <section className="bg-white border border-zinc-200 rounded-xl p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Missing Standard Protections
                  </h3>
                </div>

                {!activeDoc.missingProtections || activeDoc.missingProtections.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    No critical missing standard protections were detected in this review.
                  </p>
                ) : (
                  <ul className="divide-y divide-zinc-100">
                    {activeDoc.missingProtections.map((item, i) => (
                      <li key={`${item.clause}-${i}`} className="py-3 space-y-1 text-xs">
                        <p className="font-semibold text-slate-900">{item.clause}</p>
                        <p className="text-zinc-600 leading-relaxed">{item.importance}</p>
                        <p className="text-slate-800 leading-relaxed">
                          <span className="font-medium text-amber-800">Suggested addition: </span>
                          {item.suggestedFix}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {/* Actionable Redline Suggestions (Exact Revised Wording for Every High-Risk Clause) */}
            {(reportTab === 'all' || reportTab === 'redlines') && (
              <section className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4">
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Actionable Redline Suggestions
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Proposed balanced replacement wording for every High-Risk clause under Indian
                    law.
                  </p>
                </div>

                {highRiskClauses.length === 0 ? (
                  <p className="text-xs text-emerald-700">
                    No High-Risk clauses require mandatory redlining in this document.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {highRiskClauses.map((clause, idx) => {
                      const copyKey = `redline-${idx}`;
                      const revised = clause.redlineWording || clause.recommendation;
                      return (
                        <div
                          key={`${clause.heading}-redline-${idx}`}
                          className="border border-red-200 rounded-xl overflow-hidden"
                        >
                          <div className="px-4 py-2.5 bg-red-50/60 border-b border-red-200 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 truncate">
                                {clause.heading}
                              </p>
                              <p className="text-[11px] font-mono text-red-800 truncate">
                                {clause.indianLawRef}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleCopy(copyKey, revised)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border border-zinc-300 bg-white text-slate-800 hover:bg-zinc-50 cursor-pointer shrink-0"
                            >
                              {copiedId === copyKey ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-700" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy wording</span>
                                </>
                              )}
                            </button>
                          </div>
                          <div className="p-4 bg-white space-y-2 text-xs">
                            <p className="text-[11px] font-medium text-emerald-800">
                              Suggested revised clause
                            </p>
                            <p className="text-slate-900 font-mono leading-relaxed whitespace-pre-wrap">
                              {revised}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Print-Only Legal Disclaimer Footer */}
            <div className="hidden print:block mt-6 pt-3 border-t border-zinc-300 text-[10px] text-zinc-500 flex justify-between">
              <p>
                LexCore AI — Informational purposes only. Not a substitute for a qualified Advocate.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
