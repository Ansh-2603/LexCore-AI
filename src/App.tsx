/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signOut,
  User,
} from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { AlertCircle, Menu, RefreshCw, Scale, Search } from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  isFirebaseConfigured,
  missingFirebaseEnvVars,
  OperationType,
} from './lib/firebase';
import { acceptDisclaimerRecord, ensureUserProfile } from './lib/workspaceData';
import {
  ActivityEvent,
  AnalyzedDocument,
  ChatSession,
  LegalDraft,
  ModuleId,
  StatuteBookmark,
  StatuteJumpTarget,
} from './types/legal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { Sidebar } from './components/Sidebar';
import { DashboardModule } from './components/DashboardModule';
import { LegalChatModule } from './components/LegalChatModule';
import { DocumentAnalyzerModule } from './components/DocumentAnalyzerModule';
import { StatuteExplorerModule } from './components/StatuteExplorerModule';
import { LegalDrafterModule } from './components/LegalDrafterModule';
import { LegalDisclaimerModal } from './components/LegalDisclaimerModal';
import { CommandPalette } from './components/CommandPalette';
import { ToastProvider, useToast } from './components/ToastProvider';

const MODULE_LABELS: Record<ModuleId, string> = {
  dashboard: 'Dashboard',
  chat: 'Legal AI Chat',
  analyzer: 'Document Analyzer',
  statutes: 'Statute & Constitution Explorer',
  drafter: 'Legal Drafter',
};

function sortByTimestampDesc<T extends { createdAt?: { toMillis?: () => number } | null; updatedAt?: { toMillis?: () => number } | null }>(
  items: T[],
  useUpdated = false
): T[] {
  return [...items].sort((a, b) => {
    const aMs = (useUpdated ? a.updatedAt?.toMillis?.() : a.createdAt?.toMillis?.()) ?? Date.now();
    const bMs = (useUpdated ? b.updatedAt?.toMillis?.() : b.createdAt?.toMillis?.()) ?? Date.now();
    return bMs - aMs;
  });
}

function WorkspaceApp() {
  const toast = useToast();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [targetItemId, setTargetItemId] = useState<string | undefined>(undefined);
  const [statuteJumpTarget, setStatuteJumpTarget] = useState<StatuteJumpTarget | undefined>(
    undefined
  );
  const [commandOpen, setCommandOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [profileLoaded, setProfileLoaded] = useState(false);
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(true);

  const [documents, setDocuments] = useState<AnalyzedDocument[]>([]);
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([]);
  const [drafts, setDrafts] = useState<LegalDraft[]>([]);
  const [bookmarks, setBookmarks] = useState<StatuteBookmark[]>([]);
  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [verificationNotice, setVerificationNotice] = useState('');
  const [refreshingVerification, setRefreshingVerification] = useState(false);

  useEffect(() => {
    const handleGlobalShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalShortcut);
    return () => window.removeEventListener('keydown', handleGlobalShortcut);
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) return;
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setDocuments([]);
        setChatSessions([]);
        setDrafts([]);
        setBookmarks([]);
        setActivities([]);
        setProfileLoaded(false);
        setDisclaimerAccepted(true);
        setCommandOpen(false);
        setDataLoading(false);
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid || '';
  const emailVerified = Boolean(user?.emailVerified);

  useEffect(() => {
    if (!authReady || !uid || !user) return;
    if (!emailVerified) {
      setProfileLoaded(false);
      setDataLoading(false);
      return;
    }

    let cancelled = false;
    void ensureUserProfile({
      uid,
      displayName: user.displayName || user.email?.split('@')[0] || 'Counsel',
      email: user.email || '',
    })
      .then((profile) => {
        if (cancelled) return;
        setDisclaimerAccepted(Boolean(profile?.disclaimerAccepted));
        setProfileLoaded(true);
      })
      .catch(() => {
        if (cancelled) return;
        setProfileLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, uid, emailVerified, user]);

  useEffect(() => {
    if (!isFirebaseConfigured || !db || !authReady || !uid) return;
    setDataLoading(true);
    let settled = 0;
    const markSettled = () => {
      settled += 1;
      if (settled >= 5) setDataLoading(false);
    };

    const docsQuery = query(collection(db, 'documents'), where('ownerId', '==', uid), limit(100));
    const unsubDocs = onSnapshot(
      docsQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AnalyzedDocument, 'id'>),
        }));
        setDocuments(sortByTimestampDesc(list, true));
        markSettled();
      },
      (err) => {
        markSettled();
        handleFirestoreError(err, OperationType.LIST, 'documents');
      }
    );

    const chatQuery = query(collection(db, 'chatSessions'), where('ownerId', '==', uid), limit(100));
    const unsubChats = onSnapshot(
      chatQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ChatSession, 'id'>),
        }));
        setChatSessions(sortByTimestampDesc(list, true));
        markSettled();
      },
      (err) => {
        markSettled();
        handleFirestoreError(err, OperationType.LIST, 'chatSessions');
      }
    );

    const draftsQuery = query(collection(db, 'drafts'), where('ownerId', '==', uid), limit(100));
    const unsubDrafts = onSnapshot(
      draftsQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<LegalDraft, 'id'>),
        }));
        setDrafts(sortByTimestampDesc(list, true));
        markSettled();
      },
      (err) => {
        markSettled();
        handleFirestoreError(err, OperationType.LIST, 'drafts');
      }
    );

    const bookmarksQuery = query(collection(db, 'bookmarks'), where('ownerId', '==', uid), limit(100));
    const unsubBookmarks = onSnapshot(
      bookmarksQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StatuteBookmark, 'id'>),
        }));
        setBookmarks(sortByTimestampDesc(list, false));
        markSettled();
      },
      (err) => {
        markSettled();
        handleFirestoreError(err, OperationType.LIST, 'bookmarks');
      }
    );

    const activityQuery = query(collection(db, 'activities'), where('ownerId', '==', uid), limit(60));
    const unsubActivities = onSnapshot(
      activityQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ActivityEvent, 'id'>),
        }));
        setActivities(sortByTimestampDesc(list, false));
        markSettled();
      },
      (err) => {
        markSettled();
        handleFirestoreError(err, OperationType.LIST, 'activities');
      }
    );

    return () => {
      unsubDocs();
      unsubChats();
      unsubDrafts();
      unsubBookmarks();
      unsubActivities();
    };
  }, [authReady, uid]);

  const handleNavigate = (mod: ModuleId, targetId?: string) => {
    setActiveModule(mod);
    setTargetItemId(targetId);
  };

  const handleJumpStatute = (target: StatuteJumpTarget) => {
    setActiveModule('statutes');
    setTargetItemId(undefined);
    setStatuteJumpTarget(target);
  };

  const handleAcceptDisclaimer = async () => {
    if (!uid) return;
    await acceptDisclaimerRecord(uid);
    setDisclaimerAccepted(true);
    toast.success('Terms acknowledged. Welcome to LexCore AI.');
  };

  const handleSignOut = async () => {
    await signOut(auth);
    toast.info('Signed out of LexCore AI.');
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      setVerificationNotice('Verification email sent. Check your inbox and spam folder.');
      toast.success('Verification email sent.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send verification email right now.';
      setVerificationNotice(msg);
      toast.error(msg);
    }
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    setRefreshingVerification(true);
    try {
      await reload(auth.currentUser);
      setUser({ ...auth.currentUser } as User);
      const verified = auth.currentUser.emailVerified;
      setVerificationNotice(
        verified
          ? 'Email verified! Your workspace is now unlocked for saving.'
          : 'Not verified yet. Please click the link in your email first.'
      );
      if (verified) {
        toast.success('Email verified. Saving is now unlocked.');
      } else {
        toast.info('Email not verified yet. Check your inbox.');
      }
    } catch {
      setVerificationNotice('Unable to refresh verification status right now.');
      toast.error('Unable to refresh verification status.');
    } finally {
      setRefreshingVerification(false);
    }
  };

  if (!isFirebaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-6 py-12">
        <div className="max-w-xl w-full bg-white border border-zinc-200 rounded-xl p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-amber-400 shrink-0">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-semibold text-slate-900">
                Environment setup required
              </h1>
              <p className="text-xs text-zinc-500">
                LexCore AI could not detect required Firebase configuration values
              </p>
            </div>
          </div>
          <p className="text-sm text-zinc-600 leading-relaxed">
            Copy <code className="font-mono text-xs bg-zinc-100 border border-zinc-200 px-1.5 py-0.5 rounded">.env.example</code> to{' '}
            <code className="font-mono text-xs bg-zinc-100 border border-zinc-200 px-1.5 py-0.5 rounded">.env.local</code> and populate the missing client environment variables below before restarting the app.
          </p>
          <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4 space-y-2">
            <p className="text-xs font-semibold text-amber-950">
              Missing environment variables ({missingFirebaseEnvVars.length})
            </p>
            <ul className="space-y-1">
              {missingFirebaseEnvVars.map((envKey) => (
                <li
                  key={envKey}
                  className="font-mono text-xs text-amber-900"
                >
                  {envKey}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-zinc-500">
              Server-side AI features also require <code className="font-mono">GEMINI_API_KEY</code>.
            </span>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reload Workspace
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-white gap-3">
        <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-400">
          <Scale className="w-5 h-5" />
        </div>
        <p className="font-display text-lg tracking-tight">LexCore AI</p>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeModule={activeModule}
        onSelectModule={(mod) => handleNavigate(mod)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        userEmail={user.email || ''}
        userName={user.displayName || user.email?.split('@')[0] || 'Counsel'}
        onSignOut={() => void handleSignOut()}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Persistent Non-Intrusive Legal Disclaimer Banner */}
        <div className="print:hidden w-full bg-slate-900 text-amber-200/95 border-b border-slate-800 px-4 py-1.5 text-center shrink-0">
          <p className="text-[11px] sm:text-xs tracking-wide">
            Informational purposes only. Not a substitute for a qualified Advocate.
          </p>
        </div>

        {/* Workspace Top Header (3-zone contract) */}
        <header className="print:hidden h-14 bg-white border-b border-zinc-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 rounded-md text-slate-700 hover:bg-zinc-100 cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-zinc-500 whitespace-nowrap truncate">
              <span className="font-display text-sm font-semibold text-slate-900">LexCore AI</span>
              <span aria-hidden="true">/</span>
              <span className="truncate font-medium text-zinc-600">{MODULE_LABELS[activeModule]}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open global search"
              className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-white hover:border-zinc-300 text-xs text-zinc-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              <span className="hidden md:inline">Search docs, chats, BNS…</span>
              <span className="hidden sm:inline md:hidden">Search…</span>
              <kbd className="hidden sm:inline font-mono text-[10px] text-zinc-500 bg-white border border-zinc-200 px-1.5 py-0.5 rounded">
                Ctrl K
              </kbd>
            </button>

            <span className="hidden lg:inline text-xs text-zinc-500 whitespace-nowrap truncate max-w-[180px]">
              {user.displayName || user.email}
            </span>
          </div>
        </header>

        {/* Email Verification Notice (for newly registered Email/Password accounts) */}
        {!emailVerified && (
          <div className="print:hidden bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                Please verify your email address to save documents, chats, drafts, and bookmarks.
                {verificationNotice ? ` ${verificationNotice}` : ''}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleResendVerification()}
                className="px-2.5 py-1 rounded-md border border-amber-300 bg-white text-amber-900 font-medium hover:bg-amber-100/50 cursor-pointer whitespace-nowrap"
              >
                Resend link
              </button>
              <button
                type="button"
                onClick={() => void handleRefreshVerification()}
                disabled={refreshingVerification}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 text-white font-medium hover:bg-slate-800 cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <RefreshCw className={`w-3 h-3 ${refreshingVerification ? 'animate-spin' : ''}`} />
                <span>Refresh status</span>
              </button>
            </div>
          </div>
        )}

        {/* Active Module Viewport */}
        <main className="print-reset flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
          <ErrorBoundary
            key={activeModule}
            scope={MODULE_LABELS[activeModule]}
            onReset={() => setActiveModule('dashboard')}
          >
            <div className="view-enter max-w-7xl mx-auto print-reset">
              {activeModule === 'dashboard' && (
                <DashboardModule
                  documents={documents}
                  chatSessions={chatSessions}
                  drafts={drafts}
                  bookmarks={bookmarks}
                  activities={activities}
                  loading={dataLoading}
                  onNavigate={handleNavigate}
                />
              )}
              {activeModule === 'chat' && (
                <LegalChatModule
                  uid={uid}
                  emailVerified={emailVerified}
                  sessions={chatSessions}
                  documents={documents}
                  initialSessionId={targetItemId}
                />
              )}
              {activeModule === 'analyzer' && (
                <DocumentAnalyzerModule
                  uid={uid}
                  emailVerified={emailVerified}
                  documents={documents}
                  initialDocId={targetItemId}
                />
              )}
              {activeModule === 'statutes' && (
                <StatuteExplorerModule
                  uid={uid}
                  emailVerified={emailVerified}
                  bookmarks={bookmarks}
                  initialTarget={statuteJumpTarget}
                />
              )}
              {activeModule === 'drafter' && (
                <LegalDrafterModule
                  uid={uid}
                  emailVerified={emailVerified}
                  drafts={drafts}
                  initialDraftId={targetItemId}
                />
              )}
            </div>
          </ErrorBoundary>
        </main>

        {/* Quiet Footer Disclaimer */}
        <footer className="print:hidden border-t border-zinc-200 bg-white px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-zinc-500 shrink-0">
          <span>LexCore AI · Indian Law Workspace</span>
          <span>Informational purposes only. Not a substitute for a qualified Advocate.</span>
        </footer>
      </div>

      {/* Global Ctrl+K / Cmd+K Command Palette */}
      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        documents={documents}
        chatSessions={chatSessions}
        drafts={drafts}
        onNavigateModule={handleNavigate}
        onJumpStatute={handleJumpStatute}
      />

      {/* First-Time Terms of Use & Legal Disclaimer Modal */}
      {emailVerified && profileLoaded && !disclaimerAccepted && (
        <LegalDisclaimerModal
          userName={user.displayName || user.email?.split('@')[0] || 'Counsel'}
          onAccept={handleAcceptDisclaimer}
          onDeclineSignOut={handleSignOut}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <WorkspaceApp />
      </ToastProvider>
    </ErrorBoundary>
  );
}
