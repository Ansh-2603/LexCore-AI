import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  CornerDownLeft,
  FileSearch,
  FileSignature,
  LayoutDashboard,
  MessageSquareText,
  Scale,
  Search,
  X,
} from 'lucide-react';
import { CONSTITUTION_ARTICLES, LAW_CROSS_REFERENCE } from '../data/indianLegalReference';
import {
  AnalyzedDocument,
  ChatSession,
  LegalDraft,
  ModuleId,
  StatuteJumpTarget,
} from '../types/legal';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  documents: AnalyzedDocument[];
  chatSessions: ChatSession[];
  drafts: LegalDraft[];
  onNavigateModule: (mod: ModuleId, targetId?: string) => void;
  onJumpStatute: (target: StatuteJumpTarget) => void;
}

interface PaletteItem {
  id: string;
  group: 'Documents' | 'Chat Sessions' | 'Drafts' | 'Constitution' | 'BNS / BNSS / BSA' | 'Modules';
  title: string;
  subtitle: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  onClose,
  documents,
  chatSessions,
  drafts,
  onNavigateModule,
  onJumpStatute,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const allItems = useMemo<PaletteItem[]>(() => {
    const items: PaletteItem[] = [];

    // Modules
    items.push(
      {
        id: 'mod-dashboard',
        group: 'Modules',
        title: 'Dashboard',
        subtitle: 'Workspace overview & recent activity',
        icon: LayoutDashboard,
        onSelect: () => onNavigateModule('dashboard'),
      },
      {
        id: 'mod-chat',
        group: 'Modules',
        title: 'Legal AI Chat',
        subtitle: 'Indian law Q&A in Citizen or Advocate mode',
        icon: MessageSquareText,
        onSelect: () => onNavigateModule('chat'),
      },
      {
        id: 'mod-analyzer',
        group: 'Modules',
        title: 'Document Analyzer',
        subtitle: 'Upload PDFs, images, or DOCX contracts for risk review',
        icon: FileSearch,
        onSelect: () => onNavigateModule('analyzer'),
      },
      {
        id: 'mod-statutes',
        group: 'Modules',
        title: 'Statute & Constitution Explorer',
        subtitle: 'Constitution Articles, IPC/BNS cross-reference & live case law',
        icon: BookOpen,
        onSelect: () => onNavigateModule('statutes'),
      },
      {
        id: 'mod-drafter',
        group: 'Modules',
        title: 'Legal Drafter',
        subtitle: 'Generate NDA, Rent, Notice, RTI, or Service agreements',
        icon: FileSignature,
        onSelect: () => onNavigateModule('drafter'),
      }
    );

    // Saved Analyzed Documents
    documents.forEach((doc) => {
      items.push({
        id: `doc-${doc.id}`,
        group: 'Documents',
        title: doc.title,
        subtitle: `${doc.docType} · ${doc.jurisdiction}`,
        badge: `${doc.overallRisk} Risk`,
        icon: FileSearch,
        onSelect: () => onNavigateModule('analyzer', doc.id),
      });
    });

    // Saved Chat Sessions
    chatSessions.forEach((session) => {
      items.push({
        id: `chat-${session.id}`,
        group: 'Chat Sessions',
        title: session.title,
        subtitle: `${session.practiceArea} · ${session.messageCount || 0} messages`,
        icon: MessageSquareText,
        onSelect: () => onNavigateModule('chat', session.id),
      });
    });

    // Saved Legal Drafts
    drafts.forEach((draft) => {
      items.push({
        id: `draft-${draft.id}`,
        group: 'Drafts',
        title: draft.title,
        subtitle: `${draft.templateType} · ${draft.jurisdiction}`,
        icon: FileSignature,
        onSelect: () => onNavigateModule('drafter', draft.id),
      });
    });

    // Constitution of India Articles
    CONSTITUTION_ARTICLES.forEach((art) => {
      items.push({
        id: `art-${art.id}`,
        group: 'Constitution',
        title: `${art.articleNumber} — ${art.title}`,
        subtitle: `${art.part} · ${art.plainEnglish}`,
        badge: 'Constitution',
        icon: Scale,
        onSelect: () =>
          onJumpStatute({
            tab: 'constitution',
            articleId: art.id,
            query: art.articleNumber,
            key: `art-${art.id}-${Date.now()}`,
          }),
      });
    });

    // Old Law <-> New Law Cross-Reference
    LAW_CROSS_REFERENCE.forEach((row) => {
      items.push({
        id: `xref-${row.id}`,
        group: 'BNS / BNSS / BSA',
        title: `${row.newSection} ↔ ${row.oldSection}`,
        subtitle: `${row.offenceOrTopic} · ${row.keyChanges}`,
        badge: row.pair,
        icon: ArrowLeftRight,
        onSelect: () =>
          onJumpStatute({
            tab: 'crossref',
            query: row.newSection.split(',')[0].trim(),
            key: `xref-${row.id}-${Date.now()}`,
          }),
      });
    });

    return items;
  }, [documents, chatSessions, drafts, onNavigateModule, onJumpStatute]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // Show a crisp starter mix across every category
      return [
        ...allItems.filter((i) => i.group === 'Documents').slice(0, 3),
        ...allItems.filter((i) => i.group === 'Chat Sessions').slice(0, 3),
        ...allItems.filter((i) => i.group === 'Drafts').slice(0, 2),
        ...allItems.filter((i) => i.group === 'Constitution').slice(0, 3),
        ...allItems.filter((i) => i.group === 'BNS / BNSS / BSA').slice(0, 3),
        ...allItems.filter((i) => i.group === 'Modules'),
      ];
    }

    return allItems
      .filter((item) => {
        const hay = `${item.title} ${item.subtitle} ${item.group} ${item.badge || ''}`.toLowerCase();
        return q.split(/\s+/).every((token) => hay.includes(token));
      })
      .slice(0, 24);
  }, [allItems, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredItems.length === 0 ? 0 : (prev + 1) % filteredItems.length
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredItems.length === 0 ? 0 : (prev - 1 + filteredItems.length) % filteredItems.length
        );
      } else if (e.key === 'Enter' && filteredItems[activeIndex]) {
        e.preventDefault();
        filteredItems[activeIndex].onSelect();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, filteredItems, activeIndex, onClose]);

  useEffect(() => {
    const activeEl = listRef.current?.querySelector(`[data-palette-index="${activeIndex}"]`);
    if (activeEl instanceof HTMLElement) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  if (!open) return null;

  let lastGroup = '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global workspace search"
      className="print:hidden fixed inset-0 z-[65] flex items-start justify-center pt-[10vh] px-3 sm:px-4 bg-slate-950/60 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[75vh]">
        {/* Search Input */}
        <div className="px-4 py-3.5 border-b border-zinc-200 flex items-center gap-3 shrink-0">
          <Search className="w-4 h-4 text-zinc-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to documents, chats, drafts, Article 21, 420 IPC, BNS…"
            aria-label="Search workspace"
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-zinc-400 focus:outline-none min-w-0"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1 text-zinc-400 hover:text-slate-800 rounded cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results List */}
        <div ref={listRef} className="flex-1 overflow-y-auto py-2">
          {filteredItems.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-zinc-500">
              No matching documents, chat sessions, or statutes found for “{query}”.
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const Icon = item.icon;
              const showGroupHeader = item.group !== lastGroup;
              lastGroup = item.group;
              const isSelected = idx === activeIndex;

              return (
                <React.Fragment key={item.id}>
                  {showGroupHeader && (
                    <p className="px-4 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      {item.group}
                    </p>
                  )}
                  <button
                    type="button"
                    data-palette-index={idx}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      item.onSelect();
                      onClose();
                    }}
                    className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isSelected ? 'bg-amber-50/70' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-slate-900 text-amber-400'
                            : 'bg-zinc-100 text-slate-600'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-900 truncate">{item.title}</p>
                        <p className="text-[11px] text-zinc-500 truncate">{item.subtitle}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.badge && (
                        <span className="hidden sm:inline text-[10px] font-mono text-zinc-500 bg-zinc-100 px-1.5 py-0.5 rounded">
                          {item.badge}
                        </span>
                      )}
                      {isSelected && <CornerDownLeft className="w-3.5 h-3.5 text-amber-700" />}
                    </div>
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2 bg-zinc-50 border-t border-zinc-200 flex items-center justify-between text-[11px] text-zinc-500 shrink-0">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
            <span>Esc Close</span>
          </div>
          <span className="hidden sm:inline font-mono">LexCore Quick Jump</span>
        </div>
      </div>
    </div>
  );
}
