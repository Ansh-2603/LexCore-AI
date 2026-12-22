import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  ActivityEvent,
  FlaggedClause,
  ModuleId,
  RiskLevel,
  UserProfile,
} from '../types/legal';

export function truncate(str: string, max: number): string {
  const clean = str.trim();
  return clean.length > max ? clean.slice(0, max) : clean;
}

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || 'item';
}

export function formatTimestamp(ts?: Timestamp | null): string {
  if (!ts) return 'Just now';
  try {
    const d = ts.toDate();
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return 'Recent';
  }
}

export async function ensureUserProfile(params: {
  uid: string;
  displayName: string;
  email: string;
  roleLabel?: UserProfile['roleLabel'];
}): Promise<void> {
  const path = `users/${params.uid}`;
  const ref = doc(db, 'users', params.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: sanitizeId(params.uid),
        displayName: truncate(params.displayName || params.email.split('@')[0] || 'Counsel', 120),
        email: truncate(params.email, 200),
        roleLabel: params.roleLabel || 'Advocate',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function logActivity(params: {
  ownerId: string;
  actionType: ActivityEvent['actionType'];
  title: string;
  detail: string;
  riskLevel: 'None' | RiskLevel;
  targetModule: ModuleId;
  targetId: string;
}): Promise<void> {
  const path = 'activities';
  try {
    await addDoc(collection(db, path), {
      ownerId: sanitizeId(params.ownerId),
      actionType: params.actionType,
      title: truncate(params.title, 200) || 'Activity',
      detail: truncate(params.detail, 280),
      riskLevel: params.riskLevel,
      targetModule: params.targetModule,
      targetId: truncate(params.targetId, 128),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createChatSessionRecord(params: {
  ownerId: string;
  title: string;
  practiceArea: string;
}): Promise<string> {
  const path = 'chatSessions';
  try {
    const ref = await addDoc(collection(db, path), {
      ownerId: sanitizeId(params.ownerId),
      title: truncate(params.title, 160) || 'New Legal Query',
      practiceArea: truncate(params.practiceArea, 80) || 'General Indian Law',
      status: 'active',
      messageCount: 0,
      lastMessagePreview: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function addChatMessageRecord(params: {
  ownerId: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: string[];
  nextMessageCount: number;
}): Promise<void> {
  const messagesPath = `chatSessions/${params.sessionId}/messages`;
  const sessionPath = `chatSessions/${params.sessionId}`;
  try {
    await addDoc(collection(db, messagesPath), {
      ownerId: sanitizeId(params.ownerId),
      sessionId: sanitizeId(params.sessionId),
      role: params.role,
      content: truncate(params.content, 16000) || ' ',
      citations: (params.citations || []).slice(0, 12).map((c) => truncate(c, 240)),
      createdAt: serverTimestamp(),
    });

    await updateDoc(doc(db, sessionPath), {
      messageCount: Math.min(5000, Math.max(0, Math.floor(params.nextMessageCount))),
      lastMessagePreview: truncate(params.content.replace(/[#*_`]/g, ''), 220),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, messagesPath);
  }
}

export async function deleteChatSessionRecord(sessionId: string): Promise<void> {
  const path = `chatSessions/${sessionId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveAnalyzedDocumentRecord(params: {
  ownerId: string;
  title: string;
  fileName: string;
  docType: string;
  jurisdiction: string;
  summary: string;
  overallRisk: RiskLevel;
  highRiskCount: number;
  flaggedClauses: FlaggedClause[];
  sourceExcerpt: string;
}): Promise<string> {
  const path = 'documents';
  const safeClauses = params.flaggedClauses.slice(0, 20).map((c) => ({
    heading: truncate(c.heading || 'Clause Observation', 200),
    severity: (['Low', 'Moderate', 'High'].includes(c.severity) ? c.severity : 'Moderate') as RiskLevel,
    issue: truncate(c.issue || '', 1200),
    recommendation: truncate(c.recommendation || '', 1200),
    indianLawRef: truncate(c.indianLawRef || 'Indian Contract Act, 1872', 300),
  }));
  const computedHigh = safeClauses.filter((c) => c.severity === 'High').length;
  try {
    const ref = await addDoc(collection(db, path), {
      ownerId: sanitizeId(params.ownerId),
      title: truncate(params.title, 200) || 'Analyzed Document',
      fileName: truncate(params.fileName, 200) || 'document.txt',
      docType: truncate(params.docType, 100) || 'Legal Agreement',
      jurisdiction: truncate(params.jurisdiction, 100) || 'India',
      summary: truncate(params.summary, 4000) || 'Analysis complete.',
      overallRisk: params.overallRisk,
      highRiskCount: computedHigh,
      flaggedClauses: safeClauses,
      sourceExcerpt: truncate(params.sourceExcerpt, 4000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      ownerId: params.ownerId,
      actionType: 'document',
      title: truncate(params.title, 200),
      detail: `${computedHigh} high-risk clause${computedHigh === 1 ? '' : 's'} flagged · ${params.docType}`,
      riskLevel: params.overallRisk,
      targetModule: 'analyzer',
      targetId: ref.id,
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAnalyzedDocumentRecord(docId: string): Promise<void> {
  const path = `documents/${docId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveDraftRecord(params: {
  ownerId: string;
  title: string;
  templateType: string;
  jurisdiction: string;
  partiesSummary: string;
  content: string;
}): Promise<string> {
  const path = 'drafts';
  try {
    const ref = await addDoc(collection(db, path), {
      ownerId: sanitizeId(params.ownerId),
      title: truncate(params.title, 200) || 'Legal Draft',
      templateType: truncate(params.templateType, 120) || 'Custom Draft',
      jurisdiction: truncate(params.jurisdiction, 100) || 'India',
      partiesSummary: truncate(params.partiesSummary, 500),
      content: truncate(params.content, 24000) || 'Draft content',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      ownerId: params.ownerId,
      actionType: 'draft',
      title: truncate(params.title, 200),
      detail: `${params.templateType} · ${params.jurisdiction}`,
      riskLevel: 'None',
      targetModule: 'drafter',
      targetId: ref.id,
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDraftRecord(params: {
  draftId: string;
  title: string;
  partiesSummary: string;
  content: string;
}): Promise<void> {
  const path = `drafts/${params.draftId}`;
  try {
    await updateDoc(doc(db, path), {
      title: truncate(params.title, 200) || 'Legal Draft',
      partiesSummary: truncate(params.partiesSummary, 500),
      content: truncate(params.content, 24000) || 'Draft content',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDraftRecord(draftId: string): Promise<void> {
  const path = `drafts/${draftId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function toggleBookmarkRecord(params: {
  ownerId: string;
  existingBookmarkId?: string;
  codeId: string;
  citation: string;
  title: string;
  actName: string;
  category: string;
  summary: string;
}): Promise<void> {
  if (params.existingBookmarkId) {
    const path = `bookmarks/${params.existingBookmarkId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
    return;
  }

  const path = 'bookmarks';
  try {
    const ref = await addDoc(collection(db, path), {
      ownerId: sanitizeId(params.ownerId),
      codeId: sanitizeId(params.codeId),
      citation: truncate(params.citation, 160),
      title: truncate(params.title, 240),
      actName: truncate(params.actName, 180),
      category: truncate(params.category, 80),
      summary: truncate(params.summary, 1200),
      createdAt: serverTimestamp(),
    });
    await logActivity({
      ownerId: params.ownerId,
      actionType: 'statute',
      title: truncate(params.citation, 200),
      detail: `Bookmarked from ${params.actName}`,
      riskLevel: 'None',
      targetModule: 'statutes',
      targetId: ref.id,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
