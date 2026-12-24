import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  History,
  Loader2,
  MessageSquarePlus,
  Paperclip,
  Pencil,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { postJsonWithTimeout } from '../lib/apiClient';
import {
  addChatMessageRecord,
  createChatSessionRecord,
  deleteChatSessionRecord,
  formatTimestamp,
  logActivity,
  renameChatSessionRecord,
} from '../lib/workspaceData';
import { AnalyzedDocument, ChatMessage, ChatSession } from '../types/legal';
import { useToast } from './ToastProvider';
import { EmptyState } from './EmptyState';
import { ChatMessagesSkeleton } from './Skeletons';

interface LegalChatModuleProps {
  uid: string;
  emailVerified: boolean;
  sessions: ChatSession[];
  documents: AnalyzedDocument[];
  initialSessionId?: string;
}

const PRACTICE_AREAS = [
  'General Indian Law',
  'Constitution & Writs',
  'Criminal Law (BNS / BNSS / BSA)',
  'Contract & Commercial',
  'Corporate & IBC',
  'Arbitration & Disputes',
  'DPDP Act & Cyber Law',
  'Property & Tenancy',
  'Consumer & Labour',
];

const STARTER_PROMPTS_CITIZEN = [
  'My landlord refused to return my security deposit after I vacated. What step-by-step legal options do I have in India?',
  'Someone sent me a bounced cheque notice under Section 138. How many days do I have to reply and what should I do?',
  'What are my basic rights if the police call me for questioning or try to arrest me?',
  'Can my former employer stop me from joining a competitor company in India?',
];

const STARTER_PROMPTS_ADVOCATE = [
  'Analyze the distinction between Section 318(4) BNS and legacy Section 420 IPC regarding mens rea at inception in commercial breach disputes.',
  'Compare staggered police custody remand under Section 187 BNSS against the legacy 15-day rule under Section 167 CrPC.',
  'What are the admissibility requirements for WhatsApp and cloud records under Section 63 BSA compared with Section 65B IEA?',
  'Evaluate maintainability of a High Court writ petition under Article 226 where an alternative statutory appeal exists.',
];

function parseGroundedCitation(entry: string): { title: string; url: string | null } {
  const sepIdx = entry.lastIndexOf(' | ');
  if (sepIdx !== -1) {
    const title = entry.slice(0, sepIdx).trim();
    const url = entry.slice(sepIdx + 3).trim();
    if (/^https?:\/\//i.test(url)) {
      return { title: title || url, url };
    }
  }
  return { title: entry, url: null };
}

function parseUserMessageContent(content: string): { docTitle: string | null; body: string } {
  const match = content.match(/^\[Context:\s*([^\]]+)\]\r?\n([\s\S]*)$/);
  if (!match) return { docTitle: null, body: content };
  return { docTitle: match[1].trim(), body: match[2] };
}

export function LegalChatModule({
  uid,
  emailVerified,
  sessions,
  documents,
  initialSessionId,
}: LegalChatModuleProps) {
  const toast = useToast();
  const [selectedSessionId, setSelectedSessionId] = useState<string>(() => {
    if (initialSessionId && sessions.some((s) => s.id === initialSessionId)) {
      return initialSessionId;
    }
    return sessions[0]?.id || '';
  });
  const [isComposingNew, setIsComposingNew] = useState(false);
  const pendingSessionIdRef = useRef<string | null>(null);
  const lastAppliedInitialIdRef = useRef<string | undefined>(
    initialSessionId && sessions.some((s) => s.id === initialSessionId)
      ? initialSessionId
      : undefined
  );
  const [practiceArea, setPracticeArea] = useState('General Indian Law');
  const [mode, setMode] = useState<'citizen' | 'advocate'>('advocate');
  const [verifyWithSearch, setVerifyWithSearch] = useState(false);
  const [attachedDocId, setAttachedDocId] = useState<string>('');
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  // Rename / Delete state
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const attachContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!attachMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        attachContainerRef.current &&
        !attachContainerRef.current.contains(event.target as Node)
      ) {
        setAttachMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAttachMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [attachMenuOpen]);

  const handleCopyMessage = async (msgId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(msgId);
      setTimeout(() => {
        setCopiedMsgId((prev) => (prev === msgId ? null : prev));
      }, 1800);
      toast.success('Response copied to clipboard.');
    } catch {
      toast.error('Clipboard unavailable in this browser.');
    }
  };

  useEffect(() => {
    if (
      pendingSessionIdRef.current &&
      sessions.some((s) => s.id === pendingSessionIdRef.current)
    ) {
      pendingSessionIdRef.current = null;
    }

    if (
      initialSessionId &&
      initialSessionId !== lastAppliedInitialIdRef.current &&
      sessions.some((s) => s.id === initialSessionId)
    ) {
      lastAppliedInitialIdRef.current = initialSessionId;
      setIsComposingNew(false);
      setSelectedSessionId(initialSessionId);
      return;
    }

    if (
      selectedSessionId &&
      pendingSessionIdRef.current !== selectedSessionId &&
      !sessions.some((s) => s.id === selectedSessionId)
    ) {
      setSelectedSessionId(sessions[0]?.id || '');
      return;
    }

    if (!selectedSessionId && !isComposingNew && sessions.length > 0) {
      setSelectedSessionId(sessions[0].id);
    }
  }, [initialSessionId, sessions, selectedSessionId, isComposingNew]);

  const selectedSessionExists = Boolean(
    selectedSessionId &&
      (sessions.some((s) => s.id === selectedSessionId) ||
        pendingSessionIdRef.current === selectedSessionId)
  );

  useEffect(() => {
    if (!uid || !selectedSessionId || !selectedSessionExists) {
      setMessages([]);
      setMessagesLoading(false);
      return;
    }
    setMessagesLoading(true);
    const path = `chatSessions/${selectedSessionId}/messages`;
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items: ChatMessage[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ChatMessage, 'id'>),
          }))
          .sort(
            (a, b) =>
              (a.createdAt?.toMillis() ?? Date.now()) -
              (b.createdAt?.toMillis() ?? Date.now())
          );
        setMessages(items);
        setMessagesLoading(false);
      },
      (err) => {
        setMessagesLoading(false);
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );
    return unsub;
  }, [uid, selectedSessionId, selectedSessionExists]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const activeSession = sessions.find((s) => s.id === selectedSessionId) || null;
  const attachedDoc = useMemo(
    () => documents.find((d) => d.id === attachedDocId) || null,
    [documents, attachedDocId]
  );

  const starterPrompts =
    mode === 'citizen' ? STARTER_PROMPTS_CITIZEN : STARTER_PROMPTS_ADVOCATE;

  const handleNewSession = () => {
    pendingSessionIdRef.current = null;
    setIsComposingNew(true);
    setSelectedSessionId('');
    setMessages([]);
    setError('');
    setRenamingId(null);
    setConfirmDeleteId(null);
    setMobileHistoryOpen(false);
  };

  const handleStartRename = (session: ChatSession) => {
    setRenamingId(session.id);
    setRenameValue(session.title);
    setConfirmDeleteId(null);
  };

  const handleSaveRename = async (session: ChatSession) => {
    const clean = renameValue.trim();
    if (!clean) {
      setRenamingId(null);
      return;
    }
    setError('');
    try {
      await renameChatSessionRecord({
        sessionId: session.id,
        title: clean,
        practiceArea: session.practiceArea,
      });
      setRenamingId(null);
      toast.success('Session renamed.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to rename session.';
      setError(msg);
      toast.error(msg);
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    setError('');
    setConfirmDeleteId(null);
    const wasSelected = selectedSessionId === sessionId;
    if (pendingSessionIdRef.current === sessionId) {
      pendingSessionIdRef.current = null;
    }
    if (wasSelected) {
      const remaining = sessions.filter((s) => s.id !== sessionId);
      setMessages([]);
      setSelectedSessionId(remaining[0]?.id || '');
      if (remaining.length === 0) setIsComposingNew(true);
    }
    try {
      await deleteChatSessionRecord(sessionId, uid);
      toast.info('Chat session deleted.');
    } catch (err) {
      if (wasSelected) {
        setSelectedSessionId(sessionId);
        setIsComposingNew(false);
      }
      const msg = err instanceof Error ? err.message : 'Failed to delete session.';
      setError(msg);
      toast.error(msg);
    }
  };

  const handleSend = async (promptOverride?: string) => {
    const queryText = (promptOverride ?? inputText).trim();
    if (!queryText || sending) return;
    if (!emailVerified) {
      setError('Please verify your email address before saving chat sessions.');
      return;
    }

    setError('');
    setSending(true);
    setInputText('');
    setAttachMenuOpen(false);

    try {
      let currentSessionId = selectedSessionId;
      let currentCount = activeSession?.messageCount || messages.length;
      const sessionArea = activeSession?.practiceArea || practiceArea;

      if (!currentSessionId) {
        const title = queryText.length > 72 ? `${queryText.slice(0, 69)}…` : queryText;
        currentSessionId = await createChatSessionRecord({
          ownerId: uid,
          title,
          practiceArea: sessionArea,
        });
        currentCount = 0;
        pendingSessionIdRef.current = currentSessionId;
        setIsComposingNew(false);
        setSelectedSessionId(currentSessionId);
        await logActivity({
          ownerId: uid,
          actionType: 'chat',
          title,
          detail: `${mode === 'citizen' ? 'Citizen Mode' : 'Advocate Mode'}${attachedDoc ? ` · Attached: ${attachedDoc.title}` : ''}`,
          riskLevel: 'None',
          targetModule: 'chat',
          targetId: currentSessionId,
        });
      }

      const historyPayload = [
        ...messages.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: queryText },
      ];

      await addChatMessageRecord({
        ownerId: uid,
        sessionId: currentSessionId,
        role: 'user',
        content: attachedDoc ? `[Context: ${attachedDoc.title}]\n${queryText}` : queryText,
        citations: [],
        nextMessageCount: currentCount + 1,
      });

      const data = await postJsonWithTimeout<{
        answer?: string;
        citations?: string[];
      }>(
        '/api/legal/chat',
        {
          messages: historyPayload,
          practiceArea: sessionArea,
          mode,
          useSearchGrounding: verifyWithSearch,
          attachedDocument: attachedDoc
            ? {
                title: attachedDoc.title,
                docType: attachedDoc.docType,
                jurisdiction: attachedDoc.jurisdiction,
                effectiveDate: attachedDoc.effectiveDate,
                summary: attachedDoc.summary,
                overallRisk: attachedDoc.overallRisk,
                parties: attachedDoc.parties,
                deadlines: attachedDoc.deadlines,
                flaggedClauses: attachedDoc.flaggedClauses,
                missingProtections: attachedDoc.missingProtections,
                sourceExcerpt: attachedDoc.sourceExcerpt,
              }
            : null,
        },
        { timeoutMs: 70_000 }
      );

      await addChatMessageRecord({
        ownerId: uid,
        sessionId: currentSessionId,
        role: 'assistant',
        content: data.answer || 'No response text received.',
        citations: Array.isArray(data.citations) ? data.citations : [],
        nextMessageCount: currentCount + 2,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send legal query.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSending(false);
    }
  };

  const renderSessionList = () => (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between shrink-0 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-slate-900">Chat history</span>
          <span className="text-[11px] font-mono text-zinc-500 tabular-nums">
            {sessions.length}
          </span>
        </div>
        <button
          type="button"
          onClick={handleNewSession}
          title="New chat session"
          aria-label="Create new chat session"
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-[11px] font-medium text-slate-800 transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-3 h-3 text-amber-700" />
          <span>New</span>
        </button>
      </div>

      {sessions.length === 0 ? (
        <EmptyState
          compact
          icon={MessageSquarePlus}
          title="No saved consultations"
          description="Ask any Indian law question to start a session saved to your account."
        />
      ) : (
        <div className="flex-1 overflow-y-auto divide-y divide-zinc-100">
          {sessions.map((s) => {
            const isActive = s.id === selectedSessionId;
            const isRenaming = renamingId === s.id;
            const isConfirmingDelete = confirmDeleteId === s.id;

            return (
              <div
                key={s.id}
                className={`group px-3.5 py-3 transition-colors ${
                  isActive ? 'bg-slate-50' : 'hover:bg-zinc-50'
                }`}
              >
                {isRenaming ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleSaveRename(s);
                        if (e.key === 'Escape') setRenamingId(null);
                      }}
                      autoFocus
                      aria-label="Rename chat session"
                      className="flex-1 min-w-0 rounded border border-zinc-300 bg-white px-2 py-1 text-xs text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveRename(s)}
                      aria-label="Save name"
                      className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRenamingId(null)}
                      aria-label="Cancel rename"
                      className="p-1 text-zinc-500 hover:bg-zinc-100 rounded cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : isConfirmingDelete ? (
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-red-800 font-medium truncate">Delete session?</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleDeleteSession(s.id)}
                        className="px-2 py-0.5 rounded bg-red-700 text-white font-medium hover:bg-red-800 cursor-pointer"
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
                  <div className="flex items-start justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsComposingNew(false);
                        setSelectedSessionId(s.id);
                        setMobileHistoryOpen(false);
                      }}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <p
                        className={`text-xs truncate ${
                          isActive ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'
                        }`}
                      >
                        {s.title}
                      </p>
                      <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                        {s.practiceArea} · {formatTimestamp(s.updatedAt)}
                      </p>
                    </button>

                    <div
                      className={`flex items-center gap-0.5 transition-opacity shrink-0 ${
                        isActive
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleStartRename(s)}
                        aria-label={`Rename ${s.title}`}
                        title="Rename session"
                        className="p-1 text-zinc-400 hover:text-slate-900 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(s.id);
                          setRenamingId(null);
                        }}
                        aria-label={`Delete ${s.title}`}
                        title="Delete session"
                        className="p-1 text-zinc-400 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="flex flex-col min-h-[600px] h-[calc(100vh-180px)] lg:h-[calc(100vh-148px)]">
      {/* Top Bar: Title + Mode Toggle + Search Verification + Practice Area + New Session */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-4 border-b border-zinc-200 shrink-0">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900">
            Legal AI Chat
          </h1>
          <p className="text-xs text-zinc-500 mt-1">
            {mode === 'citizen'
              ? 'Citizen Mode: plain-English explanations and step-by-step next actions.'
              : 'Advocate / Student Mode: formal statutory citations across BNS/BNSS/BSA & legacy codes.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Citizen vs Advocate / Student Mode Toggle */}
          <div
            role="group"
            aria-label="Response mode"
            className="flex items-center p-0.5 bg-zinc-100 border border-zinc-200 rounded-lg"
          >
            <button
              type="button"
              onClick={() => setMode('citizen')}
              aria-pressed={mode === 'citizen'}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'citizen'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-zinc-600 hover:text-slate-900'
              }`}
            >
              Citizen Mode
            </button>
            <button
              type="button"
              onClick={() => setMode('advocate')}
              aria-pressed={mode === 'advocate'}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'advocate'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-zinc-600 hover:text-slate-900'
              }`}
            >
              Advocate / Student Mode
            </button>
          </div>

          {/* Grounded Citation Verification Toggle */}
          <button
            type="button"
            onClick={() => setVerifyWithSearch((prev) => !prev)}
            aria-pressed={verifyWithSearch}
            title="Verify case citations via Google Search grounding"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              verifyWithSearch
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-white border-zinc-300 text-zinc-600 hover:bg-zinc-50'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Verify citations: {verifyWithSearch ? 'On' : 'Off'}</span>
          </button>

          <select
            value={activeSession ? activeSession.practiceArea : practiceArea}
            onChange={(e) => setPracticeArea(e.target.value)}
            disabled={Boolean(activeSession)}
            aria-label="Practice area"
            className="text-xs font-medium rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-slate-900 disabled:bg-zinc-50 disabled:text-zinc-600"
          >
            {PRACTICE_AREAS.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setMobileHistoryOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-slate-800 cursor-pointer whitespace-nowrap"
          >
            <History className="w-3.5 h-3.5" />
            <span>History</span>
          </button>

          <button
            type="button"
            onClick={handleNewSession}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <MessageSquarePlus className="w-3.5 h-3.5 text-amber-400" />
            <span>New chat</span>
          </button>
        </div>
      </div>

      {/* Main Split: History Sidebar + Conversation */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 pt-4 min-h-0 relative">
        {/* Desktop History Sidebar */}
        <aside className="hidden lg:flex lg:col-span-3 flex-col bg-white border border-zinc-200 rounded-xl overflow-hidden min-h-0">
          {renderSessionList()}
        </aside>

        {/* Mobile History Drawer */}
        {mobileHistoryOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-slate-950/50"
              onClick={() => setMobileHistoryOpen(false)}
            />
            <aside className="relative z-10 w-80 max-w-[85vw] bg-white h-full border-r border-zinc-200 flex flex-col">
              <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">Saved sessions</span>
                <button
                  type="button"
                  onClick={() => setMobileHistoryOpen(false)}
                  aria-label="Close history"
                  className="p-1 text-zinc-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 min-h-0">{renderSessionList()}</div>
            </aside>
          </div>
        )}

        {/* Active Conversation Panel */}
        <section className="lg:col-span-9 flex flex-col bg-white border border-zinc-200 rounded-xl overflow-hidden min-h-0">
          {activeSession && (
            <div className="px-5 py-2.5 border-b border-zinc-100 bg-zinc-50/70 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 truncate">
                  {activeSession.title}
                </p>
                <p className="text-[11px] text-zinc-500 truncate">
                  {activeSession.practiceArea} · Updated {formatTimestamp(activeSession.updatedAt)}
                </p>
              </div>
              <span className="text-[11px] font-mono text-zinc-500 tabular-nums shrink-0">
                {messages.length} {messages.length === 1 ? 'msg' : 'msgs'}
              </span>
            </div>
          )}
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
            {messagesLoading && messages.length === 0 ? (
              <ChatMessagesSkeleton />
            ) : messages.length === 0 ? (
              <div className="max-w-2xl mx-auto py-6">
                <p className="text-xs font-mono text-amber-800 mb-1.5">
                  {mode === 'citizen' ? 'Citizen Mode Active' : 'Advocate / Student Mode Active'}
                </p>
                <h2 className="font-display text-2xl font-semibold text-slate-900">
                  {attachedDoc
                    ? `Ask follow-up questions about “${attachedDoc.title}”`
                    : 'Ask an Indian law question'}
                </h2>
                <p className="mt-1.5 text-sm text-zinc-600 leading-relaxed">
                  Complex replies follow a structured format: Legal Issue, Applicable Law (BNS/BNSS/BSA
                  + IPC/CrPC/IEA equivalents), Analysis, and Recommended Next Steps.
                </p>

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void handleSend(prompt)}
                      className="text-left p-4 rounded-xl border border-zinc-200 hover:border-amber-400 hover:bg-amber-50/30 transition-colors cursor-pointer"
                    >
                      <p className="text-xs font-medium text-slate-800 leading-relaxed">{prompt}</p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const parsedSources = (msg.citations || []).map(parseGroundedCitation);
                const linkSources = parsedSources.filter((s) => s.url);
                const plainCitations = parsedSources.filter((s) => !s.url);

                return (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[90%] rounded-xl px-4 py-3 text-sm ${
                        msg.role === 'user'
                          ? 'bg-slate-900 text-white'
                          : 'bg-zinc-50 border border-zinc-200 text-slate-800'
                      }`}
                    >
                      {msg.role === 'assistant' ? (
                        <>
                          <div className="legal-prose text-[13.5px]">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                          </div>

                          {linkSources.length > 0 && (
                            <div className="mt-3 pt-2.5 border-t border-zinc-200 space-y-1.5">
                              <p className="text-[11px] font-semibold text-slate-800">
                                Verified web sources
                              </p>
                              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                                {linkSources.map((src) => (
                                  <a
                                    key={src.url}
                                    href={src.url!}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] text-amber-800 hover:underline max-w-[260px] truncate"
                                  >
                                    <span className="truncate">{src.title}</span>
                                    <ExternalLink className="w-3 h-3 shrink-0" />
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}

                          {plainCitations.length > 0 && (
                            <div className="mt-3 pt-2.5 border-t border-zinc-200 text-[11px] text-zinc-600">
                              <span className="font-semibold text-slate-800">Citations: </span>
                              {plainCitations.map((c) => c.title).join(' · ')}
                            </div>
                          )}

                          <div className="mt-2.5 pt-2 border-t border-zinc-200/70 flex items-center justify-end">
                            <button
                              type="button"
                              onClick={() => void handleCopyMessage(msg.id, msg.content)}
                              className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-slate-900 cursor-pointer"
                            >
                              {copiedMsgId === msg.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-700" />
                                  <span className="text-emerald-700">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        </>
                      ) : (() => {
                        const parsed = parseUserMessageContent(msg.content);
                        return (
                          <div className="space-y-1.5">
                            {parsed.docTitle && (
                              <div className="inline-flex items-center gap-1.5 rounded-md bg-slate-800 border border-slate-700 px-2 py-0.5 text-[11px] text-amber-300 max-w-full">
                                <FileText className="w-3 h-3 shrink-0" />
                                <span className="truncate">{parsed.docTitle}</span>
                              </div>
                            )}
                            <p className="whitespace-pre-wrap leading-relaxed">{parsed.body}</p>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                );
              })
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-xl bg-zinc-50 border border-zinc-200 px-4 py-2.5 text-xs text-zinc-600">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-700" />
                  <span>
                    {verifyWithSearch
                      ? 'Researching statutes & verifying citations online…'
                      : 'Analyzing Indian law provisions…'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="mx-5 mb-2 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>{error}</span>
            </div>
          )}

          {/* Input Bar with "Attach Analyzed Document" Dropdown */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="border-t border-zinc-200 p-3 bg-white space-y-2 shrink-0"
          >
            {attachedDoc && (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-amber-50/70 border border-amber-200 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  <span className="font-medium text-slate-900 truncate">
                    Attached: {attachedDoc.title}
                  </span>
                  <span className="text-[11px] text-zinc-500 hidden sm:inline shrink-0">
                    ({attachedDoc.docType})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachedDocId('')}
                  aria-label="Detach document"
                  className="text-zinc-500 hover:text-slate-900 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="flex items-end gap-2 relative">
              {/* Attach Analyzed Document Dropdown Trigger */}
              <div ref={attachContainerRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setAttachMenuOpen((prev) => !prev)}
                  title="Attach Analyzed Document"
                  aria-label="Attach Analyzed Document"
                  aria-expanded={attachMenuOpen}
                  aria-haspopup="listbox"
                  className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    attachedDoc
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-white border-zinc-300 text-slate-700 hover:bg-zinc-50'
                  }`}
                >
                  <Paperclip className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">
                    {attachedDoc ? 'Change doc' : 'Attach doc'}
                  </span>
                </button>

                {attachMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Analyzed documents"
                    className="absolute bottom-full left-0 mb-2 w-80 max-w-[82vw] bg-white border border-zinc-200 rounded-xl shadow-lg z-30 overflow-hidden"
                  >
                    <div className="px-3.5 py-2.5 border-b border-zinc-100 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900">
                        Attach Analyzed Document
                      </span>
                      <button
                        type="button"
                        onClick={() => setAttachMenuOpen(false)}
                        aria-label="Close document picker"
                        className="text-zinc-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {documents.length === 0 ? (
                      <p className="p-4 text-xs text-zinc-500 leading-relaxed">
                        No analyzed documents yet. Upload a contract or notice in the Document
                        Analyzer first to ground your chat in it.
                      </p>
                    ) : (
                      <div className="max-h-64 overflow-y-auto divide-y divide-zinc-100">
                        {documents.map((docItem) => {
                          const selected = docItem.id === attachedDocId;
                          const riskColor =
                            docItem.overallRisk === 'High'
                              ? 'text-red-700'
                              : docItem.overallRisk === 'Medium' ||
                                  docItem.overallRisk === 'Moderate'
                                ? 'text-amber-700'
                                : 'text-emerald-700';
                          return (
                            <button
                              key={docItem.id}
                              type="button"
                              role="option"
                              aria-selected={selected}
                              onClick={() => {
                                setAttachedDocId(selected ? '' : docItem.id);
                                setAttachMenuOpen(false);
                                toast.info(
                                  selected
                                    ? 'Detached document context.'
                                    : `Attached “${docItem.title}” as chat context.`
                                );
                              }}
                              className={`w-full text-left px-3.5 py-2.5 hover:bg-zinc-50 transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                                selected ? 'bg-amber-50/60' : ''
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-slate-900 truncate">
                                  {docItem.title}
                                </p>
                                <p className="text-[11px] text-zinc-500 truncate mt-0.5">
                                  {docItem.docType} · {docItem.jurisdiction}
                                </p>
                                <p className={`text-[10px] font-medium mt-0.5 ${riskColor}`}>
                                  {docItem.overallRisk} Risk · {docItem.highRiskCount} high flagged
                                </p>
                              </div>
                              {selected && (
                                <Check className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                rows={2}
                placeholder={
                  attachedDoc
                    ? `Ask a follow-up question about “${attachedDoc.title}”…`
                    : mode === 'citizen'
                      ? 'Describe your situation in plain English…'
                      : 'Ask a legal question, section comparison, or precedent query…'
                }
                aria-label="Legal query input"
                className="flex-1 resize-none rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-zinc-400 focus:border-slate-900"
              />

              <button
                type="submit"
                disabled={sending || !inputText.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
