import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  FileSearch,
  MessageSquareText,
  Search,
  Upload,
} from 'lucide-react';
import {
  ActivityEvent,
  AnalyzedDocument,
  ChatSession,
  LegalDraft,
  ModuleId,
  StatuteBookmark,
} from '../types/legal';
import { formatTimestamp } from '../lib/workspaceData';

interface DashboardModuleProps {
  documents: AnalyzedDocument[];
  chatSessions: ChatSession[];
  drafts: LegalDraft[];
  bookmarks: StatuteBookmark[];
  activities: ActivityEvent[];
  loading: boolean;
  onNavigate: (mod: ModuleId, targetId?: string) => void;
}

const ACTION_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'document', label: 'Documents' },
  { id: 'chat', label: 'Queries' },
  { id: 'draft', label: 'Drafts' },
  { id: 'statute', label: 'Statutes' },
] as const;

export function DashboardModule({
  documents,
  chatSessions,
  drafts,
  bookmarks,
  activities,
  loading,
  onNavigate,
}: DashboardModuleProps) {
  const [filter, setFilter] = useState<'all' | ActivityEvent['actionType']>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const totalDocuments = documents.length;
  const activeSessions = chatSessions.filter((s) => s.status === 'active').length;
  const totalHighRiskClauses = useMemo(
    () => documents.reduce((acc, d) => acc + (Number(d.highRiskCount) || 0), 0),
    [documents]
  );

  const filteredActivities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activities.filter((item) => {
      if (filter !== 'all' && item.actionType !== filter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q) ||
        item.actionType.toLowerCase().includes(q)
      );
    });
  }, [activities, filter, searchQuery]);

  const highRiskDocs = useMemo(
    () => documents.filter((d) => d.highRiskCount > 0 || d.overallRisk === 'High').slice(0, 4),
    [documents]
  );

  const actionLabel = (type: ActivityEvent['actionType']) => {
    switch (type) {
      case 'document':
        return 'Document Analysis';
      case 'chat':
        return 'Legal AI Chat';
      case 'draft':
        return 'Legal Draft';
      case 'statute':
        return 'Statute Bookmark';
    }
  };

  const riskTextClass = (risk: ActivityEvent['riskLevel']) => {
    switch (risk) {
      case 'High':
        return 'text-red-700 font-semibold';
      case 'Moderate':
      case 'Medium':
        return 'text-amber-700 font-semibold';
      case 'Low':
      case 'Standard':
        return 'text-emerald-700 font-medium';
      default:
        return 'text-zinc-400';
    }
  };

  return (
    <div className="space-y-8">
      {/* Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-zinc-200">
        <div>
          <h1 className="font-display text-3xl font-semibold text-slate-900 tracking-tight">
            Workspace Overview
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Real-time snapshot of analyzed contracts, active Indian law queries, and flagged risks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('analyzer')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-zinc-300 bg-white text-slate-900 hover:bg-zinc-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Upload className="w-4 h-4 text-amber-700" />
            <span>Upload document</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('chat')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <MessageSquareText className="w-4 h-4 text-amber-400" />
            <span>Start legal query</span>
          </button>
        </div>
      </div>

      {/* Real-time KPI Strip (single elevation, flat hairline borders) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-zinc-200 rounded-xl p-5">
          <p className="text-xs font-medium text-zinc-500">Total documents analyzed</p>
          <p className="mt-3 font-display text-3xl font-semibold text-slate-900 tabular-nums">
            {loading ? '—' : totalDocuments}
          </p>
          <p className="mt-1.5 text-xs text-zinc-500">
            {loading
              ? 'Loading workspace records…'
              : `${documents.filter((d) => d.overallRisk === 'High').length} rated high risk overall`}
          </p>
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl p-5">
          <p className="text-xs font-medium text-zinc-500">Active chat sessions</p>
          <p className="mt-3 font-display text-3xl font-semibold text-slate-900 tabular-nums">
            {loading ? '—' : activeSessions}
          </p>
          <p className="mt-1.5 text-xs text-zinc-500">
            {loading ? 'Loading threads…' : `${chatSessions.length} total research threads`}
          </p>
        </div>

        <div className="bg-white border border-amber-200 bg-amber-50/35 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-amber-900">High-risk clauses flagged</p>
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
          </div>
          <p className="mt-3 font-display text-3xl font-semibold text-slate-900 tabular-nums">
            {loading ? '—' : totalHighRiskClauses}
          </p>
          <p className="mt-1.5 text-xs text-amber-900/80">
            {loading ? 'Scanning clause totals…' : 'Across all saved contract reviews'}
          </p>
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl p-5">
          <p className="text-xs font-medium text-zinc-500">Drafts & saved statutes</p>
          <p className="mt-3 font-display text-3xl font-semibold text-slate-900 tabular-nums">
            {loading ? '—' : drafts.length + bookmarks.length}
          </p>
          <p className="mt-1.5 text-xs text-zinc-500">
            {loading
              ? 'Loading library…'
              : `${drafts.length} drafts · ${bookmarks.length} bookmarked`}
          </p>
        </div>
      </div>

      {/* Main Content Split: Recent Activity Table + High-Risk Watchlist */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-8 bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-zinc-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">Recent activity</h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Live log of your legal workspace actions
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter activity…"
                  aria-label="Filter recent activity"
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-zinc-200 bg-zinc-50 text-slate-900 placeholder:text-zinc-400 focus:bg-white w-44"
                />
              </div>

              <div className="flex items-center gap-0.5 p-0.5 bg-zinc-100 rounded-lg">
                {ACTION_FILTERS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      filter === tab.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-zinc-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="h-10 bg-zinc-100 rounded-md animate-pulse" />
              ))}
            </div>
          ) : filteredActivities.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <FileSearch className="w-8 h-8 text-zinc-300 mx-auto mb-3" />
              <h3 className="text-sm font-semibold text-slate-900">
                {activities.length === 0 ? 'No workspace activity yet' : 'No matching records'}
              </h3>
              <p className="mt-1 text-xs text-zinc-500 max-w-sm mx-auto">
                {activities.length === 0
                  ? 'Upload an agreement for Indian law risk review or start a Legal AI Chat session to populate your chambers log.'
                  : 'Try clearing your search term or switching the activity filter.'}
              </p>
              {activities.length === 0 && (
                <div className="mt-5 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('analyzer')}
                    className="px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-300 text-slate-900 hover:bg-zinc-50 cursor-pointer"
                  >
                    Analyze a document
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('chat')}
                    className="px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
                  >
                    Start legal query
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[11px] font-medium text-zinc-500">
                    <th className="py-2.5 pl-5 pr-3">Matter</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Module</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Risk</th>
                    <th className="py-2.5 px-3 whitespace-nowrap font-mono">Timestamp</th>
                    <th className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-xs">
                  {filteredActivities.map((item) => (
                    <tr key={item.id} className="hover:bg-zinc-50/80 transition-colors">
                      <td className="py-3 pl-5 pr-3 max-w-xs">
                        <p className="font-medium text-slate-900 truncate">{item.title}</p>
                        <p className="text-[11px] text-zinc-500 truncate mt-0.5">{item.detail}</p>
                      </td>
                      <td className="py-3 px-3 text-zinc-600 whitespace-nowrap">
                        {actionLabel(item.actionType)}
                      </td>
                      <td className={`py-3 px-3 whitespace-nowrap ${riskTextClass(item.riskLevel)}`}>
                        {item.riskLevel === 'None' ? '—' : item.riskLevel}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-zinc-500 tabular-nums whitespace-nowrap">
                        {formatTimestamp(item.createdAt)}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onNavigate(item.targetModule, item.targetId)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-amber-700 cursor-pointer"
                        >
                          <span>Open</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right Side: Flagged Risk Watchlist */}
        <section className="xl:col-span-4 bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-zinc-200">
            <h2 className="font-display text-lg font-semibold text-slate-900">Risk alerts</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Documents with high-risk Indian law clauses
            </p>
          </div>

          {loading ? (
            <div className="p-5 space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-14 bg-zinc-100 rounded-md animate-pulse" />
              ))}
            </div>
          ) : highRiskDocs.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-xs font-medium text-slate-700">No high-risk alerts flagged</p>
              <p className="text-xs text-zinc-500 mt-1">
                Contracts with Section 27 restraints, unilateral arbitration, or indemnity traps
                will appear here after analysis.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {highRiskDocs.map((docItem) => (
                <li key={docItem.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate('analyzer', docItem.id)}
                    className="w-full text-left px-5 py-4 hover:bg-amber-50/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {docItem.title}
                      </p>
                      <span className="text-[11px] font-mono font-semibold text-amber-800 shrink-0 tabular-nums">
                        {docItem.highRiskCount} high
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-500 mt-1 truncate">
                      {docItem.docType} · {docItem.jurisdiction}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="px-5 py-3.5 bg-zinc-50 border-t border-zinc-200 flex items-center justify-between text-xs">
            <span className="text-zinc-500">Quick reference</span>
            <button
              type="button"
              onClick={() => onNavigate('statutes')}
              className="font-medium text-slate-900 hover:text-amber-700 cursor-pointer"
            >
              Browse Indian statutes →
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
