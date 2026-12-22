import { Timestamp } from 'firebase/firestore';

export type ModuleId = 'dashboard' | 'chat' | 'analyzer' | 'statutes' | 'drafter';

export type RiskLevel = 'Low' | 'Moderate' | 'High';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  roleLabel: 'Advocate' | 'In-House Counsel' | 'Law Student' | 'Legal Researcher' | 'Citizen';
  barCouncilId?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ChatSession {
  id: string;
  ownerId: string;
  title: string;
  practiceArea: string;
  status: 'active' | 'archived';
  messageCount: number;
  lastMessagePreview: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ChatMessage {
  id: string;
  ownerId: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  citations: string[];
  createdAt?: Timestamp | null;
}

export interface FlaggedClause {
  heading: string;
  severity: RiskLevel;
  issue: string;
  recommendation: string;
  indianLawRef: string;
}

export interface AnalyzedDocument {
  id: string;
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
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface LegalDraft {
  id: string;
  ownerId: string;
  title: string;
  templateType: string;
  jurisdiction: string;
  partiesSummary: string;
  content: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface StatuteBookmark {
  id: string;
  ownerId: string;
  codeId: string;
  citation: string;
  title: string;
  actName: string;
  category: string;
  summary: string;
  createdAt?: Timestamp | null;
}

export interface ActivityEvent {
  id: string;
  ownerId: string;
  actionType: 'document' | 'chat' | 'draft' | 'statute';
  title: string;
  detail: string;
  riskLevel: 'None' | RiskLevel;
  targetModule: ModuleId;
  targetId: string;
  createdAt?: Timestamp | null;
}
