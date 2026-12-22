import React, { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  Bookmark,
  BookOpen,
  Loader2,
  Search,
  Send,
} from 'lucide-react';
import {
  INDIAN_STATUTES,
  IndianStatuteEntry,
  STATUTE_CATEGORIES,
} from '../data/indianStatutes';
import { toggleBookmarkRecord } from '../lib/workspaceData';
import { StatuteBookmark } from '../types/legal';

interface StatuteExplorerModuleProps {
  uid: string;
  emailVerified: boolean;
  bookmarks: StatuteBookmark[];
}

export function StatuteExplorerModule({
  uid,
  emailVerified,
  bookmarks,
}: StatuteExplorerModuleProps) {
  const [category, setCategory] = useState<string>('All');
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(INDIAN_STATUTES[0].id);
  const [customQuestion, setCustomQuestion] = useState('');
  const [aiExplanation, setAiExplanation] = useState<Record<string, string>>({});
  const [explaining, setExplaining] = useState(false);
  const [error, setError] = useState('');

  const bookmarkMap = useMemo(() => {
    const map = new Map<string, StatuteBookmark>();
    bookmarks.forEach((b) => map.set(b.codeId, b));
    return map;
  }, [bookmarks]);

  const filteredStatutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return INDIAN_STATUTES.filter((s) => {
      if (showSavedOnly && !bookmarkMap.has(s.id)) return false;
      if (category !== 'All' && s.category !== category) return false;
      if (!q) return true;
      return (
        s.citation.toLowerCase().includes(q) ||
        (s.formerRef && s.formerRef.toLowerCase().includes(q)) ||
        s.title.toLowerCase().includes(q) ||
        s.actName.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q)
      );
    });
  }, [category, showSavedOnly, searchQuery, bookmarkMap]);

  const activeStatute: IndianStatuteEntry | undefined =
    filteredStatutes.find((s) => s.id === selectedId) ||
    INDIAN_STATUTES.find((s) => s.id === selectedId) ||
    filteredStatutes[0];

  const handleToggleBookmark = async (entry: IndianStatuteEntry) => {
    setError('');
    if (!emailVerified) {
      setError('Please verify your email address to bookmark statutes.');
      return;
    }
    try {
      await toggleBookmarkRecord({
        ownerId: uid,
        existingBookmarkId: bookmarkMap.get(entry.id)?.id,
        codeId: entry.id,
        citation: entry.citation,
        title: entry.title,
        actName: entry.actName,
        category: entry.category,
        summary: entry.summary,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update bookmark.');
    }
  };

  const handleExplain = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeStatute || explaining) return;
    setError('');
    setExplaining(true);
    try {
      const res = await fetch('/api/legal/statute-explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          citation: activeStatute.citation,
          actName: activeStatute.actName,
          title: activeStatute.title,
          question: customQuestion,
        }),
      });
      const data = (await res.json()) as { explanation?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not generate explanation.');
      setAiExplanation((prev) => ({
        ...prev,
        [activeStatute.id]: data.explanation || '',
      }));
      setCustomQuestion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to explain statute.');
    } finally {
      setExplaining(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-200">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            Statute & Constitution Explorer
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Search Constitutional Articles, BNS/BNSS/BSA 2023 (with IPC/CrPC/IEA equivalents), and
            core commercial statutes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowSavedOnly((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            showSavedOnly
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-white border-zinc-300 text-slate-800 hover:bg-zinc-50'
          }`}
        >
          <Bookmark className={`w-3.5 h-3.5 ${showSavedOnly ? 'fill-amber-600 text-amber-600' : ''}`} />
          <span>Saved ({bookmarks.length})</span>
        </button>
      </div>

      {/* Search & Category Tabs */}
      <div className="space-y-3">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Article 21, IPC 420, Section 138, DPDP, non-compete…"
            aria-label="Search statutes and constitutional articles"
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-zinc-300 bg-white text-slate-900 placeholder:text-zinc-400 focus:border-slate-900"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {STATUTE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                category === cat
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-zinc-200 text-zinc-600 hover:text-slate-900 hover:bg-zinc-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Provisions Index */}
        <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900">Provisions</span>
            <span className="font-mono text-zinc-500 tabular-nums">{filteredStatutes.length}</span>
          </div>

          {filteredStatutes.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500">
              No provisions match your current filter.
            </div>
          ) : (
            <ul className="divide-y divide-zinc-100 max-h-[600px] overflow-y-auto">
              {filteredStatutes.map((entry) => {
                const isSelected = activeStatute?.id === entry.id;
                const isSaved = bookmarkMap.has(entry.id);
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(entry.id)}
                      className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                        isSelected ? 'bg-slate-50' : 'hover:bg-zinc-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-amber-800">
                          {entry.citation}
                        </span>
                        {isSaved && (
                          <span className="text-[11px] font-medium text-slate-600">Saved</span>
                        )}
                      </div>
                      <p className="text-sm font-medium text-slate-900 mt-1">{entry.title}</p>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        {entry.actName}
                        {entry.formerRef ? ` · formerly ${entry.formerRef}` : ''}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Selected Provision Detail + AI Scholar Explanation */}
        <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl p-6 space-y-6">
          {!activeStatute ? (
            <div className="py-12 text-center text-sm text-zinc-500">
              <BookOpen className="w-8 h-8 text-zinc-300 mx-auto mb-2" />
              Select a provision from the index to inspect key principles and landmark cases.
            </div>
          ) : (
            <>
              <div className="pb-5 border-b border-zinc-200">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono text-amber-800">
                      {activeStatute.citation}
                      {activeStatute.formerRef ? ` (formerly ${activeStatute.formerRef})` : ''}
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-semibold text-slate-900">
                      {activeStatute.title}
                    </h2>
                    <p className="mt-1 text-xs text-zinc-500">
                      {activeStatute.actName} · {activeStatute.category} · Enacted{' '}
                      {activeStatute.year}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleBookmark(activeStatute)}
                    aria-label={
                      bookmarkMap.has(activeStatute.id) ? 'Remove bookmark' : 'Bookmark statute'
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer shrink-0 ${
                      bookmarkMap.has(activeStatute.id)
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-white border-zinc-300 text-slate-700 hover:bg-zinc-50'
                    }`}
                  >
                    <Bookmark
                      className={`w-3.5 h-3.5 ${
                        bookmarkMap.has(activeStatute.id) ? 'fill-amber-600 text-amber-600' : ''
                      }`}
                    />
                    <span>{bookmarkMap.has(activeStatute.id) ? 'Saved' : 'Save'}</span>
                  </button>
                </div>
                <p className="mt-4 text-sm text-zinc-700 leading-relaxed">{activeStatute.summary}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 mb-2">Key takeaways</h3>
                  <ul className="space-y-1.5 text-xs text-zinc-700 leading-relaxed list-disc pl-4">
                    {activeStatute.keyTakeaways.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-900 mb-2">
                    Landmark judgments
                  </h3>
                  <ul className="space-y-1.5 text-xs text-zinc-700 leading-relaxed list-disc pl-4">
                    {activeStatute.landmarkCases.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Live AI Provision Explainer */}
              <div className="pt-5 border-t border-zinc-200 space-y-4">
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Deep analysis
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Request an expanded commentary or ask how this provision applies to your fact
                    pattern.
                  </p>
                </div>

                <form onSubmit={handleExplain} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={customQuestion}
                    onChange={(e) => setCustomQuestion(e.target.value)}
                    placeholder="Optional: ask a specific scenario question about this provision…"
                    className="flex-1 rounded-lg border border-zinc-300 px-3.5 py-2 text-xs text-slate-900 placeholder:text-zinc-400 focus:border-slate-900"
                  />
                  <button
                    type="submit"
                    disabled={explaining}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    {explaining ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                        <span>Explaining…</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Explain provision</span>
                      </>
                    )}
                  </button>
                </form>

                {aiExplanation[activeStatute.id] && (
                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 legal-prose text-[13px]">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {aiExplanation[activeStatute.id]}
                    </ReactMarkdown>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
