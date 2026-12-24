import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  ArrowLeftRight,
  Bookmark,
  BookOpen,
  ExternalLink,
  Globe,
  Loader2,
  Scale,
  Search,
  Send,
} from 'lucide-react';
import {
  CONSTITUTION_ARTICLES,
  CONSTITUTION_PARTS,
  ConstitutionArticle,
  LAW_CROSS_REFERENCE,
  LawCrossReference,
} from '../data/indianLegalReference';
import { toggleBookmarkRecord } from '../lib/workspaceData';
import { postJsonWithTimeout } from '../lib/apiClient';
import { StatuteBookmark, StatuteJumpTarget } from '../types/legal';
import { useToast } from './ToastProvider';
import { EmptyState } from './EmptyState';
import { CaseLawSkeleton } from './Skeletons';

interface StatuteExplorerModuleProps {
  uid: string;
  emailVerified: boolean;
  bookmarks: StatuteBookmark[];
  initialTarget?: StatuteJumpTarget;
}

type ExplorerTab = 'constitution' | 'crossref' | 'caselaw';

interface GroundedSource {
  url: string;
  title: string;
}

interface GroundedResult {
  query: string;
  courtFilter: string;
  summaryMarkdown: string;
  sources: GroundedSource[];
  fetchedAt: string;
}

const CASE_LAW_SUGGESTIONS = [
  'Article 21 Right to Privacy and digital surveillance',
  'Section 103 & 318 BNS implementation and bail rulings',
  'Unilateral appointment of arbitrators Section 12(5)',
  'Section 63 BSA electronic evidence certificate requirements',
  'Section 138 NI Act limitation and interim compensation',
];

export function StatuteExplorerModule({
  uid,
  emailVerified,
  bookmarks,
  initialTarget,
}: StatuteExplorerModuleProps) {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<ExplorerTab>('constitution');
  const [error, setError] = useState('');

  // Live Google Search Grounding toggle & state
  const [liveGroundingEnabled, setLiveGroundingEnabled] = useState(false);
  const [caseQuery, setCaseQuery] = useState('');
  const [courtFilter, setCourtFilter] = useState<
    'All Courts' | 'Supreme Court of India' | 'High Courts'
  >('All Courts');
  const [fetchingJudgments, setFetchingJudgments] = useState(false);
  const [groundedResult, setGroundedResult] = useState<GroundedResult | null>(null);

  // Tab 1: Constitution Analyzer state
  const [constSearch, setConstSearch] = useState('');
  const [constPart, setConstPart] = useState<string>('All Parts');
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [selectedArticleId, setSelectedArticleId] = useState<string>(CONSTITUTION_ARTICLES[6].id); // Article 21 default
  const [articleQuestion, setArticleQuestion] = useState('');
  const [articleExplanations, setArticleExplanations] = useState<Record<string, string>>({});
  const [explainingArticle, setExplainingArticle] = useState(false);

  // Tab 2: Old Law <-> New Law Cross-Reference state
  const [xrefSearch, setXrefSearch] = useState('');
  const [xrefPair, setXrefPair] = useState<'All' | 'IPC ↔ BNS' | 'CrPC ↔ BNSS' | 'IEA ↔ BSA'>('All');
  const [customXrefRows, setCustomXrefRows] = useState<LawCrossReference[]>([]);
  const [lookingUpXref, setLookingUpXref] = useState(false);
  const lastJumpKeyRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!initialTarget || initialTarget.key === lastJumpKeyRef.current) return;
    lastJumpKeyRef.current = initialTarget.key;
    setActiveTab(initialTarget.tab);
    if (initialTarget.tab === 'constitution') {
      if (initialTarget.articleId) setSelectedArticleId(initialTarget.articleId);
      setConstPart('All Parts');
      setShowSavedOnly(false);
      setConstSearch('');
    } else if (initialTarget.tab === 'crossref') {
      setXrefPair('All');
      setXrefSearch(initialTarget.query || '');
    } else if (initialTarget.tab === 'caselaw' && initialTarget.query) {
      setCaseQuery(initialTarget.query);
    }
  }, [initialTarget]);

  const bookmarkMap = useMemo(() => {
    const map = new Map<string, StatuteBookmark>();
    bookmarks.forEach((b) => map.set(b.codeId, b));
    return map;
  }, [bookmarks]);

  const filteredArticles = useMemo(() => {
    const q = constSearch.trim().toLowerCase();
    return CONSTITUTION_ARTICLES.filter((a) => {
      if (showSavedOnly && !bookmarkMap.has(a.id)) return false;
      if (constPart !== 'All Parts' && a.part !== constPart) return false;
      if (!q) return true;
      return (
        a.articleNumber.toLowerCase().includes(q) ||
        a.title.toLowerCase().includes(q) ||
        a.part.toLowerCase().includes(q) ||
        a.plainEnglish.toLowerCase().includes(q) ||
        a.keywords.some((k) => k.toLowerCase().includes(q)) ||
        a.landmarkCases.some((c) => c.caseName.toLowerCase().includes(q))
      );
    });
  }, [constSearch, constPart, showSavedOnly, bookmarkMap]);

  const activeArticle: ConstitutionArticle | undefined =
    filteredArticles.find((a) => a.id === selectedArticleId) ||
    CONSTITUTION_ARTICLES.find((a) => a.id === selectedArticleId) ||
    filteredArticles[0];

  const allXrefRows = useMemo(
    () => [...customXrefRows, ...LAW_CROSS_REFERENCE],
    [customXrefRows]
  );

  const filteredXrefRows = useMemo(() => {
    const q = xrefSearch.trim().toLowerCase();
    return allXrefRows.filter((row) => {
      if (xrefPair !== 'All' && row.pair !== xrefPair) return false;
      if (!q) return true;
      return (
        row.offenceOrTopic.toLowerCase().includes(q) ||
        row.oldSection.toLowerCase().includes(q) ||
        row.newSection.toLowerCase().includes(q) ||
        row.keyChanges.toLowerCase().includes(q) ||
        row.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [allXrefRows, xrefPair, xrefSearch]);

  const fetchRecentJudgments = async (queryOverride?: string) => {
    const targetQuery = (queryOverride ?? caseQuery).trim();
    if (targetQuery.length < 2) {
      setError('Enter an Article, statute section, or legal topic to fetch recent judgments.');
      return;
    }

    setError('');
    setLiveGroundingEnabled(true);
    setCaseQuery(targetQuery);
    setActiveTab('caselaw');
    setFetchingJudgments(true);

    try {
      const data = await postJsonWithTimeout<{
        summaryMarkdown?: string;
        sources?: GroundedSource[];
        fetchedAt?: string;
      }>('/api/legal/recent-judgments', { query: targetQuery, courtFilter }, { timeoutMs: 70_000 });
      setGroundedResult({
        query: targetQuery,
        courtFilter,
        summaryMarkdown: data.summaryMarkdown || '',
        sources: Array.isArray(data.sources) ? data.sources : [],
        fetchedAt: data.fetchedAt || new Date().toISOString(),
      });
      toast.success('Fetched grounded Indian court judgments.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach live case law search.';
      setError(msg);
      toast.error(msg);
    } finally {
      setFetchingJudgments(false);
    }
  };

  const handleToggleGrounding = () => {
    if (!liveGroundingEnabled) {
      setLiveGroundingEnabled(true);
      const suggestedTopic =
        activeTab === 'constitution' && activeArticle
          ? `${activeArticle.articleNumber} Constitution of India ${activeArticle.title}`
          : activeTab === 'crossref' && xrefSearch.trim()
            ? xrefSearch.trim()
            : caseQuery.trim() || 'Article 21 Constitution of India Supreme Court';
      setCaseQuery(suggestedTopic);
      setActiveTab('caselaw');
      void fetchRecentJudgments(suggestedTopic);
    } else {
      setLiveGroundingEnabled(false);
    }
  };

  const handleBookmarkArticle = async (article: ConstitutionArticle) => {
    setError('');
    if (!emailVerified) {
      setError('Please verify your email address before bookmarking Articles.');
      return;
    }
    try {
      const wasSaved = Boolean(bookmarkMap.get(article.id)?.id);
      await toggleBookmarkRecord({
        ownerId: uid,
        existingBookmarkId: bookmarkMap.get(article.id)?.id,
        codeId: article.id,
        citation: article.articleNumber,
        title: article.title,
        actName: 'Constitution of India',
        category: article.part,
        summary: article.plainEnglish,
      });
      toast.success(
        wasSaved
          ? `Removed ${article.articleNumber} from bookmarks.`
          : `Saved ${article.articleNumber} to bookmarks.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to update bookmark.';
      setError(msg);
      toast.error(msg);
    }
  };

  const handleExplainArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeArticle || explainingArticle) return;
    setError('');
    setExplainingArticle(true);
    try {
      const data = await postJsonWithTimeout<{ explanation?: string }>(
        '/api/legal/statute-explain',
        {
          citation: activeArticle.articleNumber,
          actName: 'Constitution of India',
          title: activeArticle.title,
          question: articleQuestion,
        },
        { timeoutMs: 70_000 }
      );
      setArticleExplanations((prev) => ({
        ...prev,
        [activeArticle.id]: data.explanation || '',
      }));
      setArticleQuestion('');
      toast.success(`Commentary ready for ${activeArticle.articleNumber}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to explain Article.';
      setError(msg);
      toast.error(msg);
    } finally {
      setExplainingArticle(false);
    }
  };

  const handleDynamicCrossRefLookup = async () => {
    const q = xrefSearch.trim();
    if (!q || lookingUpXref) return;
    setError('');
    setLookingUpXref(true);
    try {
      const data = await postJsonWithTimeout<{ rows?: LawCrossReference[] }>(
        '/api/legal/cross-reference-lookup',
        {
          query: q,
          pair: xrefPair === 'All' ? undefined : xrefPair,
        },
        { timeoutMs: 70_000 }
      );
      if (!data.rows || data.rows.length === 0) {
        const msg = `No direct mapping found for "${q}". Try specifying IPC, CrPC, IEA, BNS, BNSS, or BSA.`;
        setError(msg);
        toast.info(msg);
        return;
      }
      setCustomXrefRows((prev) => [...data.rows!, ...prev]);
      toast.success(`Added ${data.rows.length} cross-reference mapping${data.rows.length > 1 ? 's' : ''}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to look up section mapping.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLookingUpXref(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with Live Case Law Grounding Toggle */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900">
            Statute &amp; Constitution Explorer
          </h1>
          <p className="text-xs text-zinc-500 mt-1">
            Constitution of India analysis, IPC/CrPC/IEA ↔ BNS/BNSS/BSA cross-reference, and live
            grounded judgments.
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleGrounding}
          aria-pressed={liveGroundingEnabled}
          className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            liveGroundingEnabled
              ? 'bg-slate-900 border-slate-900 text-amber-300'
              : 'bg-white border-zinc-300 text-slate-800 hover:bg-zinc-50'
          }`}
        >
          <Globe className={`w-3.5 h-3.5 ${liveGroundingEnabled ? 'text-amber-400' : 'text-zinc-500'}`} />
          <span>Fetch Recent Judgments: {liveGroundingEnabled ? 'On' : 'Off'}</span>
        </button>
      </div>

      {/* Three-Tab Segmented Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Explorer sections"
          className="flex flex-wrap items-center gap-1 p-1 bg-zinc-100 rounded-lg"
        >
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'constitution'}
            onClick={() => setActiveTab('constitution')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'constitution'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-zinc-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Constitution of India</span>
          </button>

          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'crossref'}
            onClick={() => setActiveTab('crossref')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'crossref'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-zinc-600 hover:text-slate-900'
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Old ↔ New Law</span>
          </button>

          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'caselaw'}
            onClick={() => setActiveTab('caselaw')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'caselaw'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-zinc-600 hover:text-slate-900'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Live Case Law</span>
          </button>
        </div>

        {activeTab === 'constitution' && (
          <button
            type="button"
            onClick={() => setShowSavedOnly((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              showSavedOnly
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-white border-zinc-300 text-slate-700 hover:bg-zinc-50'
            }`}
          >
            <Bookmark
              className={`w-3.5 h-3.5 ${showSavedOnly ? 'fill-amber-600 text-amber-600' : ''}`}
            />
            <span>Saved ({bookmarks.length})</span>
          </button>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <span>{error}</span>
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 1: Constitution of India Analyzer                            */}
      {/* ================================================================ */}
      {activeTab === 'constitution' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={constSearch}
                onChange={(e) => setConstSearch(e.target.value)}
                placeholder="Search Article 21, Writ Jurisdiction, Right to Privacy…"
                aria-label="Search Constitutional Articles"
                className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-zinc-300 bg-white text-slate-900 placeholder:text-zinc-400"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {CONSTITUTION_PARTS.map((part) => (
                <button
                  key={part}
                  type="button"
                  onClick={() => setConstPart(part)}
                  className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    constPart === part
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                  }`}
                >
                  {part}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Article Index */}
            <aside className="lg:col-span-4 bg-white border border-zinc-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900">Articles</span>
                <span className="font-mono text-zinc-500 tabular-nums">
                  {filteredArticles.length}
                </span>
              </div>
              {filteredArticles.length === 0 ? (
                <EmptyState
                  compact
                  icon={Bookmark}
                  title={showSavedOnly ? 'No bookmarked Articles yet' : 'No matching Articles'}
                  description={
                    showSavedOnly
                      ? 'Save any Constitutional Article to keep it pinned in your quick-reference list.'
                      : 'Try searching by Article number, Part, or legal doctrine.'
                  }
                  ctaLabel={showSavedOnly ? 'Show all Articles' : 'Reset search'}
                  onCta={() => {
                    setShowSavedOnly(false);
                    setConstSearch('');
                    setConstPart('All Parts');
                  }}
                />
              ) : (
                <ul className="divide-y divide-zinc-100 max-h-[640px] overflow-y-auto">
                  {filteredArticles.map((art) => {
                    const selected = activeArticle?.id === art.id;
                    const saved = bookmarkMap.has(art.id);
                    return (
                      <li key={art.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedArticleId(art.id)}
                          className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                            selected ? 'bg-slate-50' : 'hover:bg-zinc-50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold text-amber-800">
                              {art.articleNumber}
                            </span>
                            {saved && (
                              <span className="text-[11px] font-medium text-slate-500">Saved</span>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-slate-900 mt-1">{art.title}</p>
                          <p className="text-[11px] text-zinc-500 mt-0.5 truncate">{art.part}</p>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </aside>

            {/* Article Detail */}
            <section className="lg:col-span-8 bg-white border border-zinc-200 rounded-xl p-6 space-y-6">
              {!activeArticle ? (
                <div className="py-12 text-center text-xs text-zinc-500">
                  Select an Article to inspect its text, rights impact, and Supreme Court cases.
                </div>
              ) : (
                <>
                  <div className="pb-5 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-mono text-amber-800">
                        {activeArticle.articleNumber} · {activeArticle.part}
                      </p>
                      <h2 className="mt-1 font-display text-2xl font-semibold text-slate-900">
                        {activeArticle.title}
                      </h2>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          void fetchRecentJudgments(
                            `${activeArticle.articleNumber} Constitution of India ${activeArticle.title}`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-slate-800 hover:bg-zinc-50 cursor-pointer whitespace-nowrap"
                      >
                        <Globe className="w-3.5 h-3.5 text-amber-700" />
                        <span>Recent rulings</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleBookmarkArticle(activeArticle)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                          bookmarkMap.has(activeArticle.id)
                            ? 'bg-amber-50 border-amber-300 text-amber-900'
                            : 'bg-white border-zinc-300 text-slate-700 hover:bg-zinc-50'
                        }`}
                      >
                        <Bookmark
                          className={`w-3.5 h-3.5 ${
                            bookmarkMap.has(activeArticle.id)
                              ? 'fill-amber-600 text-amber-600'
                              : ''
                          }`}
                        />
                        <span>{bookmarkMap.has(activeArticle.id) ? 'Saved' : 'Save'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Constitutional Article Text */}
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-slate-900">
                      Constitutional text
                    </h3>
                    <blockquote className="rounded-xl bg-zinc-50 border border-zinc-200 px-5 py-4 font-display text-[15px] text-slate-800 leading-relaxed">
                      “{activeArticle.articleText}”
                    </blockquote>
                  </div>

                  {/* Plain-English Breakdown & Fundamental Rights Impact */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-1.5">
                      <h3 className="text-xs font-semibold text-slate-900">
                        Plain-English breakdown
                      </h3>
                      <p className="text-sm text-zinc-700 leading-relaxed">
                        {activeArticle.plainEnglish}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-xs font-semibold text-slate-900">
                        Fundamental Rights impact
                      </h3>
                      <p className="text-sm text-zinc-700 leading-relaxed">
                        {activeArticle.fundamentalRightsImpact}
                      </p>
                    </div>
                  </div>

                  {/* Landmark Supreme Court Judgments */}
                  <div className="space-y-2.5 pt-2 border-t border-zinc-100">
                    <h3 className="text-xs font-semibold text-slate-900">
                      Landmark Supreme Court judgments
                    </h3>
                    <ul className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden">
                      {activeArticle.landmarkCases.map((c) => (
                        <li key={c.caseName} className="px-4 py-3 bg-white">
                          <div className="flex items-baseline justify-between gap-3">
                            <p className="text-xs font-semibold text-slate-900">{c.caseName}</p>
                            <span className="font-mono text-[11px] text-amber-800 tabular-nums shrink-0">
                              {c.year}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-600 mt-1 leading-relaxed">
                            {c.principle}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Scenario Question Explainer */}
                  <div className="pt-4 border-t border-zinc-200 space-y-3">
                    <h3 className="text-xs font-semibold text-slate-900">
                      Ask about a scenario under {activeArticle.articleNumber}
                    </h3>
                    <form onSubmit={handleExplainArticle} className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={articleQuestion}
                        onChange={(e) => setArticleQuestion(e.target.value)}
                        placeholder={`e.g. How does ${activeArticle.articleNumber} apply to internet shutdowns or writ maintainability?`}
                        className="flex-1 rounded-lg border border-zinc-300 px-3.5 py-2 text-xs text-slate-900 placeholder:text-zinc-400"
                      />
                      <button
                        type="submit"
                        disabled={explainingArticle}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                      >
                        {explainingArticle ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                            <span>Analyzing…</span>
                          </>
                        ) : (
                          <>
                            <Send className="w-3.5 h-3.5" />
                            <span>Explain</span>
                          </>
                        )}
                      </button>
                    </form>

                    {articleExplanations[activeArticle.id] && (
                      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 legal-prose text-[13px]">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {articleExplanations[activeArticle.id]}
                        </ReactMarkdown>
                      </div>
                    )}
                  </div>
                </>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 2: Old Law <-> New Law Cross-Reference Table                 */}
      {/* ================================================================ */}
      {activeTab === 'crossref' && (
        <div className="space-y-4">
          <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={xrefSearch}
                  onChange={(e) => setXrefSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && filteredXrefRows.length === 0) {
                      void handleDynamicCrossRefLookup();
                    }
                  }}
                  placeholder='Search "420 IPC", "Cheating", "Electronic Evidence", "Anticipatory Bail", "103 BNS"…'
                  aria-label="Search legacy and new Indian criminal law sections"
                  className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-zinc-300 bg-white text-slate-900 placeholder:text-zinc-400"
                />
              </div>

              <button
                type="button"
                onClick={() => void handleDynamicCrossRefLookup()}
                disabled={lookingUpXref || !xrefSearch.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {lookingUpXref ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                    <span>Mapping…</span>
                  </>
                ) : (
                  <>
                    <ArrowLeftRight className="w-3.5 h-3.5 text-amber-400" />
                    <span>AI Convert Section</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['All', 'IPC ↔ BNS', 'CrPC ↔ BNSS', 'IEA ↔ BSA'] as const).map((pair) => (
                  <button
                    key={pair}
                    type="button"
                    onClick={() => setXrefPair(pair)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                      xrefPair === pair
                        ? 'bg-slate-900 text-white'
                        : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200/70'
                    }`}
                  >
                    {pair}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
                <span>Quick lookup:</span>
                {['420 IPC', 'Electronic Evidence', 'Anticipatory Bail', '498A'].map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setXrefSearch(term)}
                    className="underline underline-offset-2 text-slate-700 hover:text-amber-700 cursor-pointer"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <section className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-zinc-200 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900">
                Side-by-side statutory comparison (effective 1 July 2024)
              </span>
              <span className="font-mono text-zinc-500 tabular-nums">
                {filteredXrefRows.length} entries
              </span>
            </div>

            {filteredXrefRows.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="text-sm font-medium text-slate-800">
                  No instant table match for “{xrefSearch}”
                </p>
                <p className="text-xs text-zinc-500">
                  Click AI Convert Section to generate a structured IPC/CrPC/IEA ↔ BNS/BNSS/BSA
                  mapping right inside this table.
                </p>
                <button
                  type="button"
                  onClick={() => void handleDynamicCrossRefLookup()}
                  disabled={lookingUpXref}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-amber-400" />
                  <span>Convert “{xrefSearch}”</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-semibold text-zinc-600">
                      <th className="py-3 pl-5 pr-3 whitespace-nowrap">Code Pair & Offence</th>
                      <th className="py-3 px-3 whitespace-nowrap">Old Section</th>
                      <th className="py-3 px-3 whitespace-nowrap">New Section</th>
                      <th className="py-3 px-3 min-w-[260px]">Key Changes / Amendments</th>
                      <th className="py-3 px-3 min-w-[200px]">Punishment / Procedure</th>
                      <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">Rulings</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 text-xs align-top">
                    {filteredXrefRows.map((row) => (
                      <tr key={row.id} className="hover:bg-zinc-50/70 transition-colors">
                        <td className="py-3.5 pl-5 pr-3">
                          <p className="font-semibold text-slate-900">{row.offenceOrTopic}</p>
                          <p className="text-[11px] text-zinc-500 mt-0.5">{row.pair}</p>
                        </td>
                        <td className="py-3.5 px-3 font-mono text-[12px] text-zinc-700 whitespace-nowrap">
                          {row.oldSection}
                        </td>
                        <td className="py-3.5 px-3 font-mono text-[12px] font-semibold text-amber-800 whitespace-nowrap">
                          {row.newSection}
                        </td>
                        <td className="py-3.5 px-3 text-zinc-700 leading-relaxed">
                          {row.keyChanges}
                        </td>
                        <td className="py-3.5 px-3 text-zinc-600 leading-relaxed">
                          {row.punishmentOrProcedure}
                        </td>
                        <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              void fetchRecentJudgments(
                                `${row.newSection} ${row.oldSection} ${row.offenceOrTopic}`
                              )
                            }
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-amber-700 cursor-pointer"
                          >
                            <Globe className="w-3.5 h-3.5" />
                            <span>Search</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================================================================ */}
      {/* TAB 3: Live Case Law Grounding (Google Search)                   */}
      {/* ================================================================ */}
      {activeTab === 'caselaw' && (
        <div className="space-y-5">
          <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Live Supreme Court & High Court Case Law
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Powered by live Google Search grounding with clickable source links.
                </p>
              </div>
              <select
                value={courtFilter}
                onChange={(e) =>
                  setCourtFilter(
                    e.target.value as 'All Courts' | 'Supreme Court of India' | 'High Courts'
                  )
                }
                aria-label="Filter court"
                className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 shrink-0"
              >
                <option value="All Courts">All Courts</option>
                <option value="Supreme Court of India">Supreme Court of India</option>
                <option value="High Courts">High Courts</option>
              </select>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void fetchRecentJudgments();
              }}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={caseQuery}
                  onChange={(e) => setCaseQuery(e.target.value)}
                  placeholder="Enter Article, BNS/BNSS/BSA section, Act, or legal doctrine…"
                  aria-label="Search recent Indian court judgments"
                  className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-zinc-300 bg-white text-slate-900 placeholder:text-zinc-400"
                />
              </div>

              <button
                type="submit"
                disabled={fetchingJudgments || !caseQuery.trim()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {fetchingJudgments ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                    <span>Searching web…</span>
                  </>
                ) : (
                  <>
                    <Globe className="w-4 h-4 text-amber-400" />
                    <span>Fetch Recent Judgments</span>
                  </>
                )}
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-zinc-500">Suggested searches:</span>
              {CASE_LAW_SUGGESTIONS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => void fetchRecentJudgments(topic)}
                  className="text-[11px] font-medium text-slate-700 hover:text-amber-700 underline underline-offset-2 cursor-pointer"
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>

          {fetchingJudgments && <CaseLawSkeleton />}

          {!fetchingJudgments && groundedResult && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <article className="lg:col-span-8 bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
                <div className="pb-3 border-b border-zinc-200 flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-mono text-amber-800">
                      {groundedResult.courtFilter} · Grounded via Google Search
                    </p>
                    <h3 className="mt-0.5 font-display text-xl font-semibold text-slate-900">
                      {groundedResult.query}
                    </h3>
                  </div>
                </div>

                <div className="legal-prose text-[13.5px]">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {groundedResult.summaryMarkdown}
                  </ReactMarkdown>
                </div>
              </article>

              <aside className="lg:col-span-4 bg-white border border-zinc-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900">Grounded sources</span>
                  <span className="font-mono text-zinc-500 tabular-nums">
                    {groundedResult.sources.length}
                  </span>
                </div>

                {groundedResult.sources.length === 0 ? (
                  <p className="p-4 text-xs text-zinc-500">
                    No direct external URLs were returned for this query. Try broadening the topic.
                  </p>
                ) : (
                  <ul className="divide-y divide-zinc-100">
                    {groundedResult.sources.map((src) => (
                      <li key={src.url}>
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-start justify-between gap-2 px-4 py-3 hover:bg-zinc-50 transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-900 leading-snug line-clamp-2">
                              {src.title}
                            </p>
                            <p className="text-[11px] text-zinc-500 truncate mt-0.5 font-mono">
                              {src.url}
                            </p>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </aside>
            </div>
          )}

          {!fetchingJudgments && !groundedResult && (
            <div className="bg-white border border-zinc-200 rounded-xl">
              <EmptyState
                icon={Globe}
                title="Search live Indian case law"
                description="Fetch current Supreme Court and High Court rulings via live Google Search grounding with clickable source links."
                ctaLabel="Explore Article 21 rulings"
                onCta={() =>
                  void fetchRecentJudgments('Article 21 Right to Privacy and digital surveillance')
                }
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
