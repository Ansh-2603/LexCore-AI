import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  Bold,
  Check,
  Copy,
  FileDown,
  FileSignature,
  FileText,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Loader2,
  Printer,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { AI_REWRITE_PRESETS, LEGAL_DRAFT_TEMPLATES } from '../data/draftTemplates';
import { exportDraftAsDocx, exportDraftAsPdf } from '../lib/exportDraft';
import { postJsonWithTimeout } from '../lib/apiClient';
import { useToast } from './ToastProvider';
import { EmptyState } from './EmptyState';
import { DraftEditorSkeleton } from './Skeletons';
import {
  deleteDraftRecord,
  formatTimestamp,
  saveDraftRecord,
  updateDraftRecord,
} from '../lib/workspaceData';
import { LegalDraft } from '../types/legal';

interface LegalDrafterModuleProps {
  uid: string;
  emailVerified: boolean;
  drafts: LegalDraft[];
  initialDraftId?: string;
}

function buildInitialFieldValues(templateId: string): Record<string, string> {
  const tpl = LEGAL_DRAFT_TEMPLATES.find((t) => t.id === templateId) || LEGAL_DRAFT_TEMPLATES[0];
  const values: Record<string, string> = {};
  for (const field of tpl.fields) {
    values[field.key] = field.defaultValue || '';
  }
  return values;
}

export function LegalDrafterModule({
  uid,
  emailVerified,
  drafts,
  initialDraftId,
}: LegalDrafterModuleProps) {
  const toast = useToast();
  const [selectedDraftId, setSelectedDraftId] = useState<string>(initialDraftId || '');
  const [templateId, setTemplateId] = useState<string>(LEGAL_DRAFT_TEMPLATES[0].id);
  const [title, setTitle] = useState('');
  const [jurisdiction, setJurisdiction] = useState<string>(
    LEGAL_DRAFT_TEMPLATES[0].defaultJurisdiction
  );
  const [fieldValues, setFieldValues] = useState<Record<string, string>>(() =>
    buildInitialFieldValues(LEGAL_DRAFT_TEMPLATES[0].id)
  );
  const [specialTerms, setSpecialTerms] = useState('');

  const [draftContent, setDraftContent] = useState('');
  const [previousDraftContent, setPreviousDraftContent] = useState<string | null>(null);
  const [editorMode, setEditorMode] = useState<'edit' | 'preview'>('edit');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Highlight + AI Rewrite state
  const [selectedSnippet, setSelectedSnippet] = useState('');
  const [selectionRange, setSelectionRange] = useState<{ start: number; end: number } | null>(null);
  const [rewriteInstruction, setRewriteInstruction] = useState('');
  const [rewriting, setRewriting] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [copied, setCopied] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const lastLoadedInitialRef = useRef<string | undefined>(undefined);

  const activeTemplate = useMemo(
    () => LEGAL_DRAFT_TEMPLATES.find((t) => t.id === templateId) || LEGAL_DRAFT_TEMPLATES[0],
    [templateId]
  );

  useEffect(() => {
    if (initialDraftId && initialDraftId !== lastLoadedInitialRef.current) {
      const found = drafts.find((d) => d.id === initialDraftId);
      if (found) {
        lastLoadedInitialRef.current = initialDraftId;
        loadDraftIntoEditor(found);
      }
    }
  }, [initialDraftId, drafts]);

  function loadDraftIntoEditor(d: LegalDraft) {
    setSelectedDraftId(d.id);
    setTitle(d.title);
    setJurisdiction(d.jurisdiction);
    setDraftContent(d.content);
    setPreviousDraftContent(null);
    setHasUnsavedChanges(false);
    setSelectedSnippet('');
    setSelectionRange(null);
    setRewriteInstruction('');
    setEditorMode('preview');
    setError('');
    setNotice('');
    const matchedTemplate = LEGAL_DRAFT_TEMPLATES.find(
      (t) =>
        t.label.toLowerCase() === d.templateType.toLowerCase() ||
        d.templateType.toLowerCase().includes(t.shortLabel.toLowerCase())
    );
    if (matchedTemplate) {
      setTemplateId(matchedTemplate.id);
    }
  }

  const handleSelectTemplate = (nextId: string) => {
    const next = LEGAL_DRAFT_TEMPLATES.find((t) => t.id === nextId);
    if (!next) return;
    setTemplateId(nextId);
    setJurisdiction(next.defaultJurisdiction);
    setFieldValues(buildInitialFieldValues(nextId));
    setSpecialTerms('');
    setError('');
    setNotice('');
  };

  const handleResetNew = () => {
    setSelectedDraftId('');
    setTitle('');
    setFieldValues(buildInitialFieldValues(templateId));
    setSpecialTerms('');
    setDraftContent('');
    setPreviousDraftContent(null);
    setHasUnsavedChanges(false);
    setSelectedSnippet('');
    setSelectionRange(null);
    setRewriteInstruction('');
    setError('');
    setNotice('');
  };

  const composePartiesSummary = (): string => {
    const candidates = [
      fieldValues.partyA,
      fieldValues.partyB,
      fieldValues.landlord,
      fieldValues.tenant,
      fieldValues.sender,
      fieldValues.recipient,
      fieldValues.applicantName,
      fieldValues.publicAuthority,
      fieldValues.company,
      fieldValues.serviceProvider,
    ]
      .map((s) => (s || '').trim())
      .filter(Boolean);
    return candidates.slice(0, 2).join(' & ');
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!emailVerified) {
      setError('Please verify your email address before generating and saving drafts.');
      return;
    }

    const structuredFields: Record<string, string> = {};
    for (const field of activeTemplate.fields) {
      const value = (fieldValues[field.key] || '').trim();
      if (value) {
        structuredFields[field.label] = value;
      } else if (field.required) {
        setError(`Please fill in "${field.label}".`);
        return;
      }
    }

    const partiesSummary = composePartiesSummary();
    const resolvedTitle =
      title.trim() ||
      (partiesSummary
        ? `${activeTemplate.shortLabel} — ${partiesSummary}`
        : activeTemplate.label);

    const primaryFacts =
      fieldValues.purpose ||
      fieldValues.facts ||
      fieldValues.informationSought ||
      fieldValues.scopeOfWork ||
      fieldValues.propertyAddress ||
      `Generate a complete ${activeTemplate.label} governed by Indian law.`;

    setGenerating(true);
    try {
      const data = await postJsonWithTimeout<{ content?: string }>(
        '/api/legal/draft',
        {
          templateType: activeTemplate.label,
          title: resolvedTitle,
          jurisdiction: jurisdiction.trim() || activeTemplate.defaultJurisdiction,
          parties: partiesSummary,
          structuredFields,
          keyFacts: primaryFacts,
          specialTerms,
        },
        { timeoutMs: 70_000 }
      );

      const content = data.content || '';
      setDraftContent(content);
      setPreviousDraftContent(null);
      setTitle(resolvedTitle);
      setSelectedSnippet('');
      setSelectionRange(null);
      setEditorMode('edit');

      const newId = await saveDraftRecord({
        ownerId: uid,
        title: resolvedTitle,
        templateType: activeTemplate.label,
        jurisdiction: jurisdiction.trim() || activeTemplate.defaultJurisdiction,
        partiesSummary,
        content,
      });
      setSelectedDraftId(newId);
      setHasUnsavedChanges(false);
      setNotice('Draft generated and saved to Firestore. Highlight any paragraph to use AI Rewrite.');
      toast.success('Draft generated and saved to your library.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate draft.';
      setError(msg);
      toast.error(msg);
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveToFirestore = async () => {
    if (!draftContent.trim()) return;
    if (!emailVerified) {
      const msg = 'Please verify your email address before saving drafts.';
      setError(msg);
      toast.error(msg);
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const resolvedTitle = title.trim() || activeTemplate.label;
      const partiesSummary = composePartiesSummary();
      if (selectedDraftId) {
        await updateDraftRecord({
          draftId: selectedDraftId,
          title: resolvedTitle,
          partiesSummary,
          content: draftContent,
        });
        setNotice('Draft updated in Firestore.');
        toast.success('Draft changes saved.');
      } else {
        const newId = await saveDraftRecord({
          ownerId: uid,
          title: resolvedTitle,
          templateType: activeTemplate.label,
          jurisdiction: jurisdiction.trim() || 'India',
          partiesSummary,
          content: draftContent,
        });
        setSelectedDraftId(newId);
        setNotice('Draft saved to Firestore.');
        toast.success('Draft saved to your library.');
      }
      setHasUnsavedChanges(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save draft to Firestore.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError('');
    setConfirmDeleteId(null);
    try {
      await deleteDraftRecord(id);
      if (selectedDraftId === id) {
        handleResetNew();
      }
      toast.info('Draft deleted.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not delete draft.';
      setError(msg);
      toast.error(msg);
    }
  };

  const handleTextareaSelection = () => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (end > start) {
      const snippet = el.value.slice(start, end).trim();
      if (snippet.length >= 4) {
        setSelectedSnippet(el.value.slice(start, end));
        setSelectionRange({ start, end });
        return;
      }
    }
    setSelectedSnippet('');
    setSelectionRange(null);
  };

  const handlePreviewSelection = () => {
    const sel = window.getSelection()?.toString() || '';
    if (sel.trim().length >= 4) {
      setSelectedSnippet(sel.trim());
      setSelectionRange(null);
    }
  };

  const handleAiRewrite = async (instructionOverride?: string) => {
    const instruction = (instructionOverride ?? rewriteInstruction).trim();
    if (!selectedSnippet.trim()) {
      setError('Highlight a paragraph or clause inside the draft first.');
      return;
    }
    if (!instruction) {
      setError('Choose a quick rewrite option or type your rewrite instruction.');
      return;
    }
    setError('');
    setNotice('');
    setRewriting(true);
    try {
      const data = await postJsonWithTimeout<{ rewritten?: string }>(
        '/api/legal/draft-rewrite',
        {
          selectedText: selectedSnippet,
          instruction,
          templateType: activeTemplate.label,
          jurisdiction: jurisdiction.trim() || activeTemplate.defaultJurisdiction,
        },
        { timeoutMs: 70_000 }
      );
      if (!data.rewritten) {
        throw new Error('Could not rewrite the selected text. Please try again.');
      }

      setPreviousDraftContent(draftContent);
      let updated = draftContent;
      if (
        selectionRange &&
        draftContent.slice(selectionRange.start, selectionRange.end) === selectedSnippet
      ) {
        updated =
          draftContent.slice(0, selectionRange.start) +
          data.rewritten +
          draftContent.slice(selectionRange.end);
      } else if (draftContent.includes(selectedSnippet)) {
        updated = draftContent.replace(selectedSnippet, data.rewritten);
      } else {
        updated = `${draftContent.trim()}\n\n${data.rewritten}`;
      }

      setDraftContent(updated);
      setHasUnsavedChanges(true);
      setSelectedSnippet('');
      setSelectionRange(null);
      setRewriteInstruction('');
      setNotice('Clause rewritten with AI. Review and click Save to Firestore to keep changes.');
      toast.success('Selected clause rewritten.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI Rewrite failed.';
      setError(msg);
      toast.error(msg);
    } finally {
      setRewriting(false);
    }
  };

  const handleUndoRewrite = () => {
    if (previousDraftContent === null) return;
    setDraftContent(previousDraftContent);
    setPreviousDraftContent(null);
    setHasUnsavedChanges(true);
    setNotice('Reverted the last AI Rewrite.');
    toast.info('Reverted the last AI Rewrite.');
  };

  const insertFormatting = (prefix: string, suffix = '') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = draftContent.slice(start, end);
    const nextText =
      draftContent.slice(0, start) + prefix + (selected || 'clause text') + suffix + draftContent.slice(end);
    setDraftContent(nextText);
    setHasUnsavedChanges(true);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + (selected || 'clause text').length);
    });
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(draftContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      toast.success('Draft copied to clipboard.');
    } catch {
      const msg = 'Unable to copy automatically. Select the text and copy manually.';
      setError(msg);
      toast.error(msg);
    }
  };

  const handleDownloadDocx = async () => {
    if (!draftContent.trim()) return;
    setExportingDocx(true);
    setError('');
    try {
      await exportDraftAsDocx({
        title: title.trim() || activeTemplate.label,
        templateType: activeTemplate.label,
        jurisdiction: jurisdiction.trim() || 'India',
        content: draftContent,
      });
      toast.success('DOCX document downloaded.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not export DOCX file.';
      setError(msg);
      toast.error(msg);
    } finally {
      setExportingDocx(false);
    }
  };

  const handleDownloadPdf = () => {
    if (!draftContent.trim()) return;
    setError('');
    try {
      exportDraftAsPdf({
        title: title.trim() || activeTemplate.label,
        templateType: activeTemplate.label,
        jurisdiction: jurisdiction.trim() || 'India',
        content: draftContent,
      });
      toast.success('PDF document exported.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not export PDF file.';
      setError(msg);
      toast.error(msg);
    }
  };

  const handlePrintDraft = () => {
    if (!draftContent.trim()) return;
    setEditorMode('preview');
    window.setTimeout(() => window.print(), 80);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="print:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900">
            Legal Drafter
          </h1>
          <p className="text-xs text-zinc-500 mt-1">
            Draft structured Indian agreements, legal notices, and RTI applications with highlight-to-rewrite AI editing and DOCX/PDF export.
          </p>
        </div>

        <button
          type="button"
          onClick={handleResetNew}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-slate-900 hover:bg-zinc-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <FileSignature className="w-3.5 h-3.5 text-amber-700" />
          <span>New draft</span>
        </button>
      </div>

      {/* Template Selector Strip */}
      <div className="print:hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {LEGAL_DRAFT_TEMPLATES.map((tpl) => {
          const active = tpl.id === templateId;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => handleSelectTemplate(tpl.id)}
              className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-zinc-200 text-slate-800 hover:border-amber-400'
              }`}
            >
              <p className="text-xs font-semibold truncate">{tpl.shortLabel}</p>
              <p
                className={`text-[11px] mt-1 line-clamp-2 leading-snug ${
                  active ? 'text-slate-300' : 'text-zinc-500'
                }`}
              >
                {tpl.description}
              </p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start print:block">
        {/* Left: Dynamic Form + Saved Drafts */}
        <div className="xl:col-span-5 space-y-5 print:hidden">
          <form
            onSubmit={handleGenerate}
            className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4"
          >
            <div className="pb-2 border-b border-zinc-100">
              <h2 className="text-sm font-semibold text-slate-900">{activeTemplate.label}</h2>
              <p className="text-[11px] text-zinc-500 mt-0.5">{activeTemplate.description}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="draft-title" className="block text-xs font-medium text-slate-700 mb-1">
                  Draft title
                </label>
                <input
                  id="draft-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={`e.g. ${activeTemplate.shortLabel} — Matter Name`}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="draft-jurisdiction"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Jurisdiction / City & State
                </label>
                <input
                  id="draft-jurisdiction"
                  type="text"
                  value={jurisdiction}
                  onChange={(e) => setJurisdiction(e.target.value)}
                  placeholder="e.g. Mumbai, Maharashtra"
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              {activeTemplate.fields.map((field) => {
                const value = fieldValues[field.key] ?? '';
                return (
                  <div
                    key={`${activeTemplate.id}-${field.key}`}
                    className={field.fullWidth ? 'sm:col-span-2' : ''}
                  >
                    <label
                      htmlFor={`field-${field.key}`}
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      {field.label}
                      {field.required && <span className="text-amber-700 ml-0.5">*</span>}
                    </label>
                    {field.type === 'select' ? (
                      <select
                        id={`field-${field.key}`}
                        value={value}
                        onChange={(e) =>
                          setFieldValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-slate-900"
                      >
                        {(field.options || []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : field.type === 'textarea' ? (
                      <textarea
                        id={`field-${field.key}`}
                        rows={3}
                        value={value}
                        onChange={(e) =>
                          setFieldValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        placeholder={field.placeholder}
                        className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs text-slate-900 placeholder:text-zinc-400"
                      />
                    ) : (
                      <input
                        id={`field-${field.key}`}
                        type={field.type === 'date' ? 'date' : 'text'}
                        value={value}
                        onChange={(e) =>
                          setFieldValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        placeholder={field.placeholder}
                        className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs text-slate-900 placeholder:text-zinc-400"
                      />
                    )}
                  </div>
                );
              })}

              <div className="sm:col-span-2">
                <label
                  htmlFor="draft-special-terms"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Specific terms / custom clauses (optional)
                </label>
                <input
                  id="draft-special-terms"
                  type="text"
                  value={specialTerms}
                  onChange={(e) => setSpecialTerms(e.target.value)}
                  placeholder="e.g. Arbitration seat in Mumbai, English language, force majeure"
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs text-slate-900 placeholder:text-zinc-400"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                {notice}
              </div>
            )}

            <button
              type="submit"
              disabled={generating}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  <span>Generating draft…</span>
                </>
              ) : (
                <>
                  <FileSignature className="w-4 h-4 text-amber-400" />
                  <span>Generate Draft</span>
                </>
              )}
            </button>
          </form>

          {/* Saved Drafts List */}
          <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900">Saved drafts</span>
              <span className="font-mono text-zinc-500 tabular-nums">{drafts.length}</span>
            </div>
            {drafts.length === 0 ? (
              <EmptyState
                compact
                icon={FileSignature}
                title="No saved drafts yet"
                description="Fill in the template form above and generate a draft to store it in your library."
              />
            ) : (
              <ul className="divide-y divide-zinc-100 max-h-60 overflow-y-auto">
                {drafts.map((d) => {
                  const isActive = selectedDraftId === d.id;
                  const confirming = confirmDeleteId === d.id;
                  return (
                    <li
                      key={d.id}
                      className={`group px-4 py-3 flex items-center justify-between gap-2 ${
                        isActive ? 'bg-slate-50' : 'hover:bg-zinc-50'
                      }`}
                    >
                      {confirming ? (
                        <div className="w-full flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-red-800 font-medium truncate">Delete draft?</span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleDelete(d.id)}
                              className="px-2 py-0.5 rounded bg-red-700 text-white font-medium cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-0.5 rounded border border-zinc-300 bg-white text-zinc-700 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => loadDraftIntoEditor(d)}
                            className="flex-1 text-left min-w-0 cursor-pointer"
                          >
                            <p
                              className={`text-xs truncate ${
                                isActive
                                  ? 'font-semibold text-slate-900'
                                  : 'font-medium text-slate-700'
                              }`}
                            >
                              {d.title}
                            </p>
                            <p className="text-[11px] text-zinc-500 truncate mt-0.5">
                              {d.jurisdiction} · {formatTimestamp(d.updatedAt)}
                            </p>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(d.id)}
                            aria-label={`Delete ${d.title}`}
                            className={`p-1 text-zinc-400 hover:text-red-700 cursor-pointer shrink-0 transition-opacity ${
                              isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Right: Editable Rich Markdown Workspace + AI Rewrite + Exports */}
        <section className="xl:col-span-7 bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col min-h-[640px] print:border-0 print:rounded-none print:min-h-0">
          {/* Print-Only Header */}
          <div className="hidden print:block pb-4 mb-5 border-b-2 border-slate-900">
            <div className="flex items-baseline justify-between gap-4">
              <p className="font-display text-lg font-bold text-slate-900">LexCore AI</p>
              <p className="text-[10px] font-mono text-amber-800">{activeTemplate.label}</p>
            </div>
            <h2 className="font-display text-xl font-semibold text-slate-900 mt-2">
              {title.trim() || activeTemplate.label}
            </h2>
            <p className="text-[10px] text-zinc-500 mt-0.5">
              Jurisdiction: {jurisdiction.trim() || 'India'}
            </p>
          </div>

          {/* Editor Top Action Bar */}
          <div className="print:hidden px-4 py-3 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-0.5 p-0.5 bg-zinc-100 rounded-lg">
              <button
                type="button"
                onClick={() => setEditorMode('edit')}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  editorMode === 'edit' ? 'bg-white text-slate-900 shadow-xs' : 'text-zinc-600'
                }`}
              >
                Edit Markdown
              </button>
              <button
                type="button"
                onClick={() => setEditorMode('preview')}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  editorMode === 'preview' ? 'bg-white text-slate-900 shadow-xs' : 'text-zinc-600'
                }`}
              >
                Formatted Preview
              </button>
            </div>

            {draftContent && (
              <div className="flex flex-wrap items-center gap-1.5">
                {previousDraftContent !== null && (
                  <button
                    type="button"
                    onClick={handleUndoRewrite}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-zinc-300 text-slate-700 hover:bg-zinc-50 cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>Undo</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void handleSaveToFirestore()}
                  disabled={saving}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md bg-slate-900 text-white hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5 text-amber-400" />
                  <span>
                    {saving ? 'Saving…' : hasUnsavedChanges ? 'Save changes*' : 'Save'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-zinc-300 text-slate-700 hover:bg-zinc-50 cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleDownloadDocx()}
                  disabled={exportingDocx}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-zinc-300 text-slate-700 hover:bg-zinc-50 cursor-pointer disabled:opacity-60"
                >
                  <FileText className="w-3.5 h-3.5 text-slate-700" />
                  <span>{exportingDocx ? 'DOCX…' : 'DOCX'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-zinc-300 text-slate-700 hover:bg-zinc-50 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5 text-amber-700" />
                  <span>PDF</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrintDraft}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-zinc-300 text-slate-700 hover:bg-zinc-50 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-600" />
                  <span>Print</span>
                </button>
              </div>
            )}
          </div>

          {/* Formatting & Highlight AI Rewrite Bar */}
          {draftContent && (
            <div className="print:hidden border-b border-zinc-200 bg-zinc-50/70 px-4 py-2.5 space-y-2.5">
              {editorMode === 'edit' && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => insertFormatting('## ')}
                      title="Heading"
                      aria-label="Insert heading"
                      className="p-1.5 rounded hover:bg-zinc-200/70 text-slate-700 cursor-pointer"
                    >
                      <Heading2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormatting('**', '**')}
                      title="Bold"
                      aria-label="Bold"
                      className="p-1.5 rounded hover:bg-zinc-200/70 text-slate-700 cursor-pointer"
                    >
                      <Bold className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormatting('*', '*')}
                      title="Italic"
                      aria-label="Italic"
                      className="p-1.5 rounded hover:bg-zinc-200/70 text-slate-700 cursor-pointer"
                    >
                      <Italic className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormatting('- ')}
                      title="Bullet list"
                      aria-label="Bullet list"
                      className="p-1.5 rounded hover:bg-zinc-200/70 text-slate-700 cursor-pointer"
                    >
                      <List className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormatting('1. ')}
                      title="Numbered list"
                      aria-label="Numbered list"
                      className="p-1.5 rounded hover:bg-zinc-200/70 text-slate-700 cursor-pointer"
                    >
                      <ListOrdered className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-[11px] text-zinc-500">
                    {selectedSnippet
                      ? `Selected ${selectedSnippet.trim().split(/\s+/).length} words for AI Rewrite`
                      : 'Highlight any paragraph below to trigger AI Rewrite'}
                  </p>
                </div>
              )}

              {selectedSnippet && (
                <div className="rounded-lg border border-amber-300 bg-amber-50/70 p-3 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-950">
                      <Sparkles className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span>AI Rewrite selected clause</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSnippet('');
                        setSelectionRange(null);
                      }}
                      aria-label="Clear selection"
                      className="text-amber-800/70 hover:text-amber-950 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-700 italic line-clamp-2 border-l-2 border-amber-400 pl-2">
                    “{selectedSnippet.trim()}”
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {AI_REWRITE_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        disabled={rewriting}
                        onClick={() => void handleAiRewrite(preset)}
                        className="px-2.5 py-1 rounded-md border border-amber-300 bg-white text-[11px] font-medium text-amber-950 hover:bg-amber-100/70 cursor-pointer disabled:opacity-50"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={rewriteInstruction}
                      onChange={(e) => setRewriteInstruction(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleAiRewrite();
                        }
                      }}
                      placeholder="Custom instruction (e.g. Change notice period to 60 days)…"
                      className="flex-1 rounded-md border border-amber-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-zinc-400"
                    />
                    <button
                      type="button"
                      disabled={rewriting || !rewriteInstruction.trim()}
                      onClick={() => void handleAiRewrite()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {rewriting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      )}
                      <span>{rewriting ? 'Rewriting…' : 'AI Rewrite'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Editor Body */}
          <div className="flex-1 p-5 overflow-y-auto print:p-0 print:overflow-visible">
            {generating ? (
              <DraftEditorSkeleton />
            ) : !draftContent ? (
              <EmptyState
                icon={FileSignature}
                title="Ready to draft"
                description="Choose one of the five Indian legal templates above, fill in the details, and click Generate Draft to edit, rewrite clauses, save, or export."
                ctaLabel="Focus draft form"
                onCta={() => document.getElementById('draft-title')?.focus()}
              />
            ) : editorMode === 'preview' ? (
              <div
                onMouseUp={handlePreviewSelection}
                className="legal-prose text-[13.5px] max-w-none cursor-text"
              >
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{draftContent}</ReactMarkdown>
              </div>
            ) : (
              <textarea
                ref={textareaRef}
                value={draftContent}
                onChange={(e) => {
                  setDraftContent(e.target.value);
                  setHasUnsavedChanges(true);
                }}
                onMouseUp={handleTextareaSelection}
                onKeyUp={handleTextareaSelection}
                rows={26}
                aria-label="Draft markdown editor"
                className="w-full h-full min-h-[500px] rounded-lg border border-zinc-300 p-4 text-xs font-mono leading-relaxed text-slate-900 focus:border-slate-900"
              />
            )}

            {/* Print-Only Legal Disclaimer Footer */}
            {draftContent && (
              <div className="hidden print:block mt-8 pt-3 border-t border-zinc-300 text-[10px] text-zinc-500">
                LexCore AI — Informational draft only. Review with a qualified Advocate before execution.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
