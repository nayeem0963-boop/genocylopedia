import type { MartyrRecord, VictimCategory } from './archive.ts'

/** One source entry, kept as extracted even when two entries are judged to be one person. */
export interface PilotEntry {
  /** Stable reference such as "gazette:15" or "app:record-064". */
  key: string
  label: string
  dataset: 'gazette' | 'app'
  /** Serial number in the gazette; null for other datasets. */
  entryNumber: number | null
  /** Id of the provisional identity this entry belongs to. */
  identityId: string
  page: string | null
  nameBn: string | null
  fatherName: string | null
  motherName: string | null
  village: string | null
  upazila: string | null
  district: string | null
  /** Source cells by column heading: converted to Unicode, and as encoded in the file. */
  cells: { heading: string; text: string; encoded?: string }[]
  humanChecked: boolean
}

export interface PilotDataset {
  synthetic: boolean
  /** True only when every source in the dataset allows republication. */
  reusePermitted: boolean
  /** Extracted gazette records that are not in the registry yet, and drafts whose name resembles one. */
  unregistered: { records: number; matches: { appKey: string; label: string; nameBn: string; signal: string }[] }
  generatedAt: string
  documents: { title: string; date: string; publisher: string; url: string | null; gazetteReference: string | null }[]
  entries: PilotEntry[]
  /** Provisional identities, in the app's own record shape. */
  records: MartyrRecord[]
  /** Every pair of entries that was compared because the names resemble each other. */
  candidates: RegistryCandidate[]
  counts: RegistryCounts
  limitations: string[]
}

export interface RegistryCandidate {
  a: string
  b: string
  signal: string
  class: 'confirmed' | 'owner_provisional' | 'probable' | 'possible' | 'distinct' | 'insufficient'
  confidence: 'high' | 'medium' | 'low'
  evidence: string
  reasoning: string
}

export interface RegistryCounts {
  sourceEntries: number
  identities: number
  confirmedDuplicateEntries: number
  ownerProvisionalMerges: number
  probableCandidates: number
  unresolvedCandidates: number
  distinctPairs: number
  humanVerified: number
  awaitingVerification: number
}

/** One individual in the master registry. */
export interface RegistryIdentity {
  id: string
  nameBn: string
  searchNameBn: string
  nameEn: string | null
  alternativeSpellings: string[]
  fatherName: string | null
  motherName: string | null
  address: { village: string | null; upazila: string | null; district: string | null } | null
  reportedPlaces: string[]
  categories: VictimCategory[]
  sourceKeys: string[]
  verificationStatus: 'PENDING' | 'DISPUTED'
  humanVerified: false
  /** Already on the public site, under this identifier. */
  published?: boolean
  duplicateHistory: { a: string; b: string; class: string; confidence: string; evidence: string; reasoning: string }[]
  openCandidates: { with: string; class: string }[]
  conflicts: string[]
}

export type { BatchDecision, Candidate, Manifest, ReleaseStatus, ReviewMethod } from '../lib/v2/types.ts'
