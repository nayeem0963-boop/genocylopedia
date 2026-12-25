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

export type RecordCategory =
  | 'shaheed_muktijoddha'
  | 'shaheed_buddhijibi'
  | 'civilian_genocide_victim'

export type RecordAffiliation =
  | 'civilian'
  | 'armed_forces'
  | 'epr_bgb'
  | 'police'
  | 'ansar'
  | 'intellectual'

export interface GazetteReference {
  memoNumber?: string
  publicationDate?: string
  volume?: string
  sourceAgency?: string
  url?: string
}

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
  category?: RecordCategory
  affiliation?: RecordAffiliation
  gazetteRef?: GazetteReference
  verificationStatus: VerificationStatus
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
  createdAt: string
}
