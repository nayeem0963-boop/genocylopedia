export type VerificationStatus =
  | 'VERIFIED'
  | 'IN_REVIEW'
  | 'PENDING'
  | 'DISPUTED'
  | 'REJECTED'
  /** Batch pathway: a cited source supports inclusion. It does not mean a person verified the record. */
  | 'DOCUMENTED'

export type EvidenceType =
  | 'ARCHIVE'
  | 'GOVERNMENT'
  | 'NEWS'
  | 'ORAL_HISTORY'
  | 'BOOK'
  | 'ENCYCLOPEDIA'
  | 'OTHER'

export type VictimCategory =
  | 'CIVILIAN_GENOCIDE_VICTIM'
  | 'FREEDOM_FIGHTER'
  | 'MARTYRED_INTELLECTUAL'
  | 'OTHER_WARTIME'
  | 'UNCERTAIN'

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
  pageNumber?: string
  gazetteReference?: string
  extractionMethod?: string
  accessedOn?: string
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
  /** Other documented spellings, and whether district and village are a home address. */
  altNames?: string[]
  placeKind?: 'address' | 'reported'
  fatherName?: string
  motherName?: string
  district: string
  upazila: string
  village?: string
  incidentDate?: string
  birthDate?: string
  deathDate?: string
  categories?: VictimCategory[]
  incidentDescription: string
  gazetteRef?: GazetteReference
  /** Who checked the record, in words, when the status badge alone would overstate it. */
  verificationNote?: string
  birthPlace?: string
  /** Where the cited sources disagree, in words the reader can check. */
  sourceNote?: string
  /** Profession as the gazette records it. */
  occupation?: string
  /** What happened on incidentDate, e.g. "Date of arrest". */
  incidentDateLabel?: string
  verificationStatus: VerificationStatus
  /** Only set on batch-pathway records. Legacy records have neither. */
  evidenceBasis?: import('../lib/v2/types.ts').EvidenceBasis
  reviewMethod?: import('../lib/v2/types.ts').ReviewMethod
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
