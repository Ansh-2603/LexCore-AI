import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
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
}): Promise<UserProfile | null> {
  const path = `users/${params.uid}`;
  const ref = doc(db, 'users', params.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const profileData: Omit<UserProfile, 'createdAt' | 'updatedAt'> = {
        uid: sanitizeId(params.uid),
        displayName: truncate(params.displayName || params.email.split('@')[0] || 'Counsel', 120),
        email: truncate(params.email, 200),
        roleLabel: params.roleLabel || 'Advocate',
      };
      await setDoc(ref, {
        ...profileData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return profileData;
    }
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function acceptDisclaimerRecord(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      disclaimerAccepted: true,
      disclaimerAcceptedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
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

export async function renameChatSessionRecord(params: {
  sessionId: string;
  title: string;
  practiceArea: string;
}): Promise<void> {
  const path = `chatSessions/${params.sessionId}`;
  try {
    await updateDoc(doc(db, path), {
      title: truncate(params.title, 160) || 'Legal Consultation',
      practiceArea: truncate(params.practiceArea, 80) || 'General Indian Law',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteChatSessionRecord(
  sessionId: string,
  ownerId: string
): Promise<void> {
  const path = `chatSessions/${sessionId}`;
  const messagesPath = `chatSessions/${sessionId}/messages`;
  try {
    // Delete child messages while parent session still exists so relational rules pass
    while (true) {
      const snap = await getDocs(
        query(collection(db, messagesPath), where('ownerId', '==', ownerId), limit(200))
      );
      if (snap.empty) break;
      const batch = writeBatch(db);
      snap.docs.forEach((docSnap) => batch.delete(docSnap.ref));
      await batch.commit();
      if (snap.size < 200) break;
    }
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
  mediumRiskCount?: number;
  standardCount?: number;
  mimeType?: string;
  fileSizeBytes?: number;
  effectiveDate?: string;
  parties?: Array<{ name: string; role: string }>;
  deadlines?: Array<{ label: string; dateOrWindow: string; significance: string }>;
  missingProtections?: Array<{ clause: string; importance: string; suggestedFix: string }>;
  flaggedClauses: FlaggedClause[];
  sourceExcerpt: string;
}): Promise<string> {
  const path = 'documents';
  const safeClauses = params.flaggedClauses.slice(0, 24).map((c) => {
    const normalizedSeverity: RiskLevel =
      c.severity === 'High'
        ? 'High'
        : c.severity === 'Medium' || c.severity === 'Moderate'
          ? 'Medium'
          : 'Standard';
    return {
      heading: truncate(c.heading || 'Clause Observation', 200),
      severity: normalizedSeverity,
      exactQuote: truncate(c.exactQuote || '', 1500),
      issue: truncate(c.issue || '', 1500),
      recommendation: truncate(c.recommendation || '', 1500),
      redlineWording: truncate(c.redlineWording || '', 2000),
      indianLawRef: truncate(c.indianLawRef || 'Indian Contract Act, 1872', 300),
    };
  });

  const computedHigh = safeClauses.filter((c) => c.severity === 'High').length;
  const computedMedium = safeClauses.filter((c) => c.severity === 'Medium').length;
  const computedStandard = safeClauses.filter((c) => c.severity === 'Standard').length;

  const safeParties = (params.parties || []).slice(0, 15).map((p) => ({
    name: truncate(p.name || 'Party', 200),
    role: truncate(p.role || 'Signatory', 160),
  }));

  const safeDeadlines = (params.deadlines || []).slice(0, 15).map((d) => ({
    label: truncate(d.label || 'Milestone', 180),
    dateOrWindow: truncate(d.dateOrWindow || 'Refer to agreement', 160),
    significance: truncate(d.significance || '', 400),
  }));

  const safeMissing = (params.missingProtections || []).slice(0, 15).map((m) => ({
    clause: truncate(m.clause || 'Standard Protection', 180),
    importance: truncate(m.importance || '', 500),
    suggestedFix: truncate(m.suggestedFix || '', 700),
  }));

  const safeActivityRisk: 'None' | RiskLevel =
    params.overallRisk === 'High'
      ? 'High'
      : params.overallRisk === 'Medium' || params.overallRisk === 'Moderate'
        ? 'Moderate'
        : 'Low';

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
      mediumRiskCount: computedMedium,
      standardCount: computedStandard,
      mimeType: truncate(params.mimeType || 'text/plain', 120),
      fileSizeBytes: Math.min(50000000, Math.max(0, Math.floor(params.fileSizeBytes || 0))),
      effectiveDate: truncate(params.effectiveDate || 'Not specified', 160),
      parties: safeParties,
      deadlines: safeDeadlines,
      missingProtections: safeMissing,
      flaggedClauses: safeClauses,
      sourceExcerpt: truncate(params.sourceExcerpt, 8000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      ownerId: params.ownerId,
      actionType: 'document',
      title: truncate(params.title, 200),
      detail: `${computedHigh} high · ${computedMedium} medium · ${params.docType}`,
      riskLevel: safeActivityRisk,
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
