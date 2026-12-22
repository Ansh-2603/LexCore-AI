import React, { useEffect, useRef, useState } from 'react';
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
  Loader2,
  MessageSquarePlus,
  Send,
  Trash2,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  addChatMessageRecord,
  createChatSessionRecord,
  deleteChatSessionRecord,
  formatTimestamp,
  logActivity,
} from '../lib/workspaceData';
import { ChatMessage, ChatSession } from '../types/legal';

interface LegalChatModuleProps {
  uid: string;
  emailVerified: boolean;
  sessions: ChatSession[];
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

const STARTER_PROMPTS = [
  'What is the statutory timeline for issuing a notice under Section 138 of the NI Act after cheque dishonour?',
  'Are post-employment non-compete clauses enforceable in India under Section 27 of the Indian Contract Act?',
  'Compare anticipatory bail provisions under Section 482 BNSS with former Section 438 CrPC.',
  'What are the key consent and breach notification obligations under the DPDP Act, 2023?',
];

export function LegalChatModule({
  uid,
  emailVerified,
  sessions,
  initialSessionId,
}: LegalChatModuleProps) {
  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    initialSessionId || sessions[0]?.id || ''
  );
  const [practiceArea, setPracticeArea] = useState('General Indian Law');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialSessionId && sessions.some((s) => s.id === initialSessionId)) {
      setSelectedSessionId(initialSessionId);
    } else if (!selectedSessionId && sessions.length > 0) {
      setSelectedSessionId(sessions[0].id);
    }
  }, [initialSessionId, sessions, selectedSessionId]);

  useEffect(() => {
    if (!uid || !selectedSessionId) {
      setMessages([]);
      return;
    }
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
          .sort((a, b) => (a.createdAt?.toMillis() ?? Date.now()) - (b.createdAt?.toMillis() ?? Date.now()));
        setMessages(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );
    return unsub;
  }, [uid, selectedSessionId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const activeSession = sessions.find((s) => s.id === selectedSessionId) || null;

  const handleNewSession = () => {
    setSelectedSessionId('');
    setMessages([]);
    setError('');
  };

  const handleSend = async (promptOverride?: string) => {
    const queryText = (promptOverride ?? inputText).trim();
    if (!queryText || sending) return;
    if (!emailVerified) {
      setError('Please verify your email address before saving new chat sessions.');
      return;
    }

    setError('');
    setSending(true);
    setInputText('');

    try {
      let currentSessionId = selectedSessionId;
      let currentCount = activeSession?.messageCount || messages.length;
      let sessionArea = activeSession?.practiceArea || practiceArea;

      if (!currentSessionId) {
        const title = queryText.length > 72 ? `${queryText.slice(0, 69)}…` : queryText;
        currentSessionId = await createChatSessionRecord({
          ownerId: uid,
          title,
          practiceArea: sessionArea,
        });
        currentCount = 0;
        setSelectedSessionId(currentSessionId);
        await logActivity({
          ownerId: uid,
          actionType: 'chat',
          title,
          detail: `${sessionArea} query started`,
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
        content: queryText,
        citations: [],
        nextMessageCount: currentCount + 1,
      });

      const response = await fetch('/api/legal/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: historyPayload,
          practiceArea: sessionArea,
        }),
      });

      const data = (await response.json()) as {
        answer?: string;
        citations?: string[];
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error || 'Unable to reach Legal AI service.');
      }

      await addChatMessageRecord({
        ownerId: uid,
        sessionId: currentSessionId,
        role: 'assistant',
        content: data.answer || 'No response text received.',
        citations: Array.isArray(data.citations) ? data.citations : [],
        nextMessageCount: currentCount + 2,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send legal query.');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    setError('');
    try {
      await deleteChatSessionRecord(sessionId);
      if (selectedSessionId === sessionId) {
        const remaining = sessions.filter((s) => s.id !== sessionId);
        setSelectedSessionId(remaining[0]?.id || '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete session.');
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-148px)] min-h-[560px]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-200 shrink-0">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">Legal AI Chat</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Indian law research grounded in the Constitution, BNS/BNSS/BSA, and statutory codes.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <select
            value={activeSession ? activeSession.practiceArea : practiceArea}
            onChange={(e) => setPracticeArea(e.target.value)}
            disabled={Boolean(activeSession)}
            aria-label="Practice area"
            className="text-xs font-medium rounded-lg border border-zinc-300 bg-white px-3 py-2 text-slate-900 disabled:bg-zinc-50 disabled:text-zinc-600"
          >
            {PRACTICE_AREAS.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleNewSession}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <MessageSquarePlus className="w-3.5 h-3.5 text-amber-400" />
            <span>New session</span>
          </button>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 pt-4 min-h-0">
        {/* Session History Column */}
        <aside className="hidden lg:flex lg:col-span-3 flex-col bg-white border border-zinc-200 rounded-xl overflow-hidden min-h-0">
          <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900">Sessions</span>
            <span className="text-[11px] font-mono text-zinc-500 tabular-nums">
              {sessions.length}
            </span>
          </div>

          {sessions.length === 0 ? (
            <div className="p-5 text-xs text-zinc-500 leading-relaxed">
              Your saved Indian law consultations will appear here automatically once you submit a
              query.
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto divide-y divide-zinc-100">
              {sessions.map((s) => {
                const isActive = s.id === selectedSessionId;
                return (
                  <div
                    key={s.id}
                    className={`group px-4 py-3 transition-colors ${
                      isActive ? 'bg-slate-50' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedSessionId(s.id)}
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
                      <button
                        type="button"
                        onClick={() => handleDeleteSession(s.id)}
                        aria-label={`Delete ${s.title}`}
                        className="opacity-0 group-hover:opacity-100 p-1 text-zinc-400 hover:text-red-700 transition-opacity cursor-pointer"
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

        {/* Active Conversation Panel */}
        <section className="lg:col-span-9 flex flex-col bg-white border border-zinc-200 rounded-xl overflow-hidden min-h-0">
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
            {messages.length === 0 ? (
              <div className="max-w-2xl mx-auto py-8">
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  Ask an Indian law question
                </h2>
                <p className="mt-1.5 text-sm text-zinc-600">
                  Receive structured research notes referencing relevant Indian statutes, procedural
                  timelines, and landmark Supreme Court principles.
                </p>

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleSend(prompt)}
                      className="text-left p-4 rounded-xl border border-zinc-200 hover:border-amber-400 hover:bg-amber-50/30 transition-colors cursor-pointer"
                    >
                      <p className="text-xs font-medium text-slate-800 leading-relaxed">{prompt}</p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-4 py-3 text-sm ${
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
                        {Array.isArray(msg.citations) && msg.citations.length > 0 && (
                          <div className="mt-3 pt-2.5 border-t border-zinc-200 text-[11px] text-zinc-600">
                            <span className="font-semibold text-slate-800">Citations: </span>
                            {msg.citations.join(' · ')}
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    )}
                  </div>
                </div>
              ))
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-xl bg-zinc-50 border border-zinc-200 px-4 py-2.5 text-xs text-zinc-600">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-700" />
                  <span>Reviewing Indian statutes and jurisprudence…</span>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="mx-5 mb-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>{error}</span>
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="border-t border-zinc-200 p-3 bg-white flex items-end gap-2.5 shrink-0"
          >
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
              placeholder="Ask about BNS/BNSS provisions, contract enforceability, writ remedies, or limitation periods…"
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
          </form>
        </section>
      </div>
    </div>
  );
}
