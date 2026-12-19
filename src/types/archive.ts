export type VerificationStatus =
  | 'VERIFIED'
  | 'IN_REVIEW'
  | 'PENDING'
  | 'DISPUTED'
  | 'REJECTED'

export type EvidenceType =
  | 'ARCHIVE'
  | 'GOVERNMENT'
  | 'NEWS'
  | 'ORAL_HISTORY'
  | 'BOOK'
  | 'OTHER'

export interface Event {
  id: string
  slug: string
  name: string
  region: string
  startYear: number
  endYear: number
  summary: string
  status: 'ACTIVE' | 'ARCHIVED'
}

export interface EvidenceSource {
  id: string
  martyrId: string
  title: string
  sourceOrganization: string
  sourceType: EvidenceType
  citationText: string
  url?: string
  publicationYear?: number
  reviewStatus?: 'PENDING' | 'APPROVED' | 'REJECTED'
  submittedBy?: string
}

export interface AuditLog {
  id: string
  martyrId: string
  action: string
  actorLabel: string
  detail: string
  createdAt: string
}

export interface MartyrRecord {
  id: string
  eventId: string
  nameEn: string
  nameBn: string
  fatherName?: string
  motherName?: string
  district: string
  upazila: string
  village?: string
  incidentDate?: string
  incidentDescription: string
  verificationStatus: VerificationStatus
  submittedBy?: string
  evidenceSources: EvidenceSource[]
  auditLogs: AuditLog[]
  createdAt: string
}

export interface VerificationVote {
  id: string
  martyrId: string
  reviewerId: string
  decision: 'CORROBORATE' | 'NEEDS_INFO' | 'FLAG'
  comment: string
  createdAt: string
}

export interface UserProfile {
  id: string
  displayName: string
  affiliation?: string
  isReviewer: boolean
  role: 'member' | 'reviewer' | 'admin'
  createdAt: string
}
