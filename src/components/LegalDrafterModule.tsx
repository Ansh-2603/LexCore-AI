import React, { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileSignature,
  Loader2,
  Save,
  Trash2,
} from 'lucide-react';
import { DRAFT_TEMPLATES } from '../data/indianStatutes';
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

export function LegalDrafterModule({
  uid,
  emailVerified,
  drafts,
  initialDraftId,
}: LegalDrafterModuleProps) {
  const [selectedDraftId, setSelectedDraftId] = useState<string>(initialDraftId || '');
  const [templateId, setTemplateId] = useState<string>(DRAFT_TEMPLATES[0].id);
  const [title, setTitle] = useState('');
  const [jurisdiction, setJurisdiction] = useState<string>(DRAFT_TEMPLATES[0].defaultJurisdiction);
  const [parties, setParties] = useState('');
  const [keyFacts, setKeyFacts] = useState('');
  const [specialTerms, setSpecialTerms] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [activeTab, setActiveTab] = useState<'preview' | 'edit'>('preview');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (initialDraftId) {
      const found = drafts.find((d) => d.id === initialDraftId);
      if (found) loadDraftIntoEditor(found);
    }
  }, [initialDraftId, drafts]);

  const activeTemplate =
    DRAFT_TEMPLATES.find((t) => t.id === templateId) || DRAFT_TEMPLATES[0];

  function loadDraftIntoEditor(d: LegalDraft) {
    setSelectedDraftId(d.id);
    setTitle(d.title);
    setJurisdiction(d.jurisdiction);
    setParties(d.partiesSummary);
    setDraftContent(d.content);
    setActiveTab('preview');
    setError('');
    setNotice('');
  }

  const handleResetNew = () => {
    setSelectedDraftId('');
    setTitle('');
    setParties('');
    setKeyFacts('');
    setSpecialTerms('');
    setDraftContent('');
    setError('');
    setNotice('');
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!emailVerified) {
      setError('Please verify your email address before saving generated drafts.');
      return;
    }
    if (keyFacts.trim().length < 10) {
      setError('Please provide concise facts or drafting instructions (at least 10 characters).');
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch('/api/legal/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateType: activeTemplate.label,
          title: title.trim() || activeTemplate.label,
          jurisdiction: jurisdiction.trim() || 'New Delhi, India',
          parties,
          keyFacts,
          specialTerms,
        }),
      });
      const data = (await res.json()) as { content?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not generate legal draft.');

      const content = data.content || '';
      const resolvedTitle = title.trim() || activeTemplate.label;
      setDraftContent(content);
      setTitle(resolvedTitle);
      setActiveTab('preview');

      const newId = await saveDraftRecord({
        ownerId: uid,
        title: resolvedTitle,
        templateType: activeTemplate.label,
        jurisdiction: jurisdiction.trim() || 'India',
        partiesSummary: parties.trim(),
        content,
      });
      setSelectedDraftId(newId);
      setNotice('Draft generated and saved to your workspace.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate draft.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveEdits = async () => {
    if (!selectedDraftId || !draftContent.trim()) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await updateDraftRecord({
        draftId: selectedDraftId,
        title: title.trim() || 'Untitled Legal Draft',
        partiesSummary: parties.trim(),
        content: draftContent,
      });
      setNotice('Changes saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save edits.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDraftRecord(id);
      if (selectedDraftId === id) {
        handleResetNew();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete draft.');
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(draftContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Unable to copy automatically. Select the text and copy manually.');
    }
  };

  const handleDownload = () => {
    const blob = new Blob([draftContent], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title || 'lexcore-draft').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-200">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">Legal Drafter</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Generate Indian legal notices, agreements, RTI requests, and consumer complaints ready
            for Advocate review.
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

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Generator Form + Saved Drafts List */}
        <div className="xl:col-span-5 space-y-5">
          <form
            onSubmit={handleGenerate}
            className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4"
          >
            <div>
              <label
                htmlFor="draft-template"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Document template
              </label>
              <select
                id="draft-template"
                value={templateId}
                onChange={(e) => {
                  const next = DRAFT_TEMPLATES.find((t) => t.id === e.target.value);
                  setTemplateId(e.target.value);
                  if (next) setJurisdiction(next.defaultJurisdiction);
                }}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {DRAFT_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-zinc-500">{activeTemplate.description}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="draft-title"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Title
                </label>
                <input
                  id="draft-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Notice to ABC Traders"
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="draft-jurisdiction"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Seat / City & State
                </label>
                <input
                  id="draft-jurisdiction"
                  type="text"
                  value={jurisdiction}
                  onChange={(e) => setJurisdiction(e.target.value)}
                  placeholder="Mumbai, Maharashtra"
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="draft-parties"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Parties (optional)
              </label>
              <input
                id="draft-parties"
                type="text"
                value={parties}
                onChange={(e) => setParties(e.target.value)}
                placeholder="e.g. Sunrise Foods Pvt. Ltd. and Horizon Logistics LLP"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="draft-facts"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Key facts & purpose
              </label>
              <textarea
                id="draft-facts"
                value={keyFacts}
                onChange={(e) => setKeyFacts(e.target.value)}
                rows={4}
                placeholder="Describe amounts in INR, dates, breach details, notice period, or core obligations…"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs text-slate-900 placeholder:text-zinc-400"
              />
            </div>

            <div>
              <label
                htmlFor="draft-terms"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Special terms or relief sought (optional)
              </label>
              <input
                id="draft-terms"
                type="text"
                value={specialTerms}
                onChange={(e) => setSpecialTerms(e.target.value)}
                placeholder="e.g. 15-day compliance window, SIAC/Mumbai arbitration"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs text-slate-900"
              />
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
                <span>Generate legal draft</span>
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
              <p className="p-4 text-xs text-zinc-500">Generated drafts are stored here.</p>
            ) : (
              <ul className="divide-y divide-zinc-100 max-h-60 overflow-y-auto">
                {drafts.map((d) => (
                  <li
                    key={d.id}
                    className={`group px-4 py-3 flex items-start justify-between gap-2 ${
                      selectedDraftId === d.id ? 'bg-slate-50' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => loadDraftIntoEditor(d)}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <p className="text-xs font-medium text-slate-900 truncate">{d.title}</p>
                      <p className="text-[11px] text-zinc-500 truncate mt-0.5">
                        {d.jurisdiction} · {formatTimestamp(d.updatedAt)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(d.id)}
                      aria-label={`Delete ${d.title}`}
                      className="opacity-0 group-hover:opacity-100 p-1 text-zinc-400 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Right: Formatted Draft Preview & Editor */}
        <section className="xl:col-span-7 bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col min-h-[580px]">
          <div className="px-4 py-3 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-0.5 p-0.5 bg-zinc-100 rounded-lg">
              <button
                type="button"
                onClick={() => setActiveTab('preview')}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  activeTab === 'preview' ? 'bg-white text-slate-900 shadow-xs' : 'text-zinc-600'
                }`}
              >
                Formatted preview
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('edit')}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  activeTab === 'edit' ? 'bg-white text-slate-900 shadow-xs' : 'text-zinc-600'
                }`}
              >
                Edit text
              </button>
            </div>

            {draftContent && (
              <div className="flex items-center gap-2">
                {selectedDraftId && activeTab === 'edit' && (
                  <button
                    type="button"
                    onClick={() => void handleSaveEdits()}
                    disabled={saving}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md bg-slate-900 text-white hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{saving ? 'Saving…' : 'Save'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-zinc-300 text-slate-700 hover:bg-zinc-50 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-zinc-300 text-slate-700 hover:bg-zinc-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 p-6 overflow-y-auto">
            {!draftContent ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-16">
                <FileSignature className="w-8 h-8 text-zinc-300 mb-3" />
                <p className="text-sm font-medium text-slate-800">No draft open</p>
                <p className="mt-1 text-xs text-zinc-500 max-w-sm">
                  Select a template, enter key facts in INR or statutory details, and click Generate
                  legal draft to preview and edit your document here.
                </p>
              </div>
            ) : activeTab === 'preview' ? (
              <div className="legal-prose text-[13.5px] max-w-none">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{draftContent}</ReactMarkdown>
              </div>
            ) : (
              <textarea
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                rows={24}
                aria-label="Draft markdown editor"
                className="w-full h-full min-h-[480px] rounded-lg border border-zinc-300 p-3.5 text-xs font-mono leading-relaxed text-slate-900"
              />
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
