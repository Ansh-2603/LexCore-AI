import { Timestamp } from 'firebase/firestore';

export type ModuleId = 'dashboard' | 'chat' | 'analyzer' | 'statutes' | 'drafter';

export type RiskLevel = 'Low' | 'Moderate' | 'Medium' | 'High' | 'Standard';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  roleLabel: 'Advocate' | 'In-House Counsel' | 'Law Student' | 'Legal Researcher' | 'Citizen';
  barCouncilId?: string;
  disclaimerAccepted?: boolean;
  disclaimerAcceptedAt?: Timestamp | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface StatuteJumpTarget {
  tab: 'constitution' | 'crossref' | 'caselaw';
  articleId?: string;
  query?: string;
  key: string;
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

export interface DocumentParty {
  name: string;
  role: string;
}

export interface CriticalDeadline {
  label: string;
  dateOrWindow: string;
  significance: string;
}

export interface MissingProtection {
  clause: string;
  importance: string;
  suggestedFix: string;
}

export interface FlaggedClause {
  heading: string;
  severity: RiskLevel;
  exactQuote?: string;
  issue: string;
  recommendation: string;
  redlineWording?: string;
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
  mediumRiskCount?: number;
  standardCount?: number;
  mimeType?: string;
  fileSizeBytes?: number;
  effectiveDate?: string;
  parties?: DocumentParty[];
  deadlines?: CriticalDeadline[];
  missingProtections?: MissingProtection[];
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
