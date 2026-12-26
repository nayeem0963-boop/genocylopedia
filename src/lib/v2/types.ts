// Schemas for the source-based, batch verification pathway. Verification is kept apart from
// victim category, and every unknown is treated as a reason to hold.
import type { EvidenceType, VictimCategory } from '../../types/archive.ts'

export type EvidenceBasis = 'official_documented' | 'institutional_documented' | 'independently_corroborated' | 'reported' | 'disputed' | 'unknown'
export type ExtractionQA = 'pending' | 'passed' | 'failed'
export type ReviewMethod = 'legacy_human_record' | 'human_record' | 'human_batch_sample' | 'unsampled_batch_member' | 'automated_only' | 'none'
export type ReleaseStatus = 'private' | 'eligible_for_batch_approval' | 'approved_pending_release' | 'published' | 'suspended' | 'withdrawn'
export type RiskClass = 'low' | 'elevated' | 'high' | 'unknown'
export type Permission = 'permitted' | 'unverified' | 'permission_required' | 'prohibited' | 'unknown'

export const REASON_CODES = [
  'SOURCE_UNQUALIFIED', 'RIGHTS_UNKNOWN', 'PRIVACY_RISK', 'EXTRACTION_MISMATCH', 'ROW_ALIGNMENT', 'CORE_CLAIM_MISSING',
  'DUPLICATE_CANDIDATE', 'FIELD_CONFLICT', 'UNSUPPORTED_CLAIM', 'SOURCE_REVOKED', 'AUDIT_FAILED', 'OUT_OF_SCOPE',
] as const
export type ReasonCode = typeof REASON_CODES[number]

/** Fields that may ever appear in a public V2 record. Nothing else is projected. */
export const PUBLIC_FIELDS = ['nameBn', 'nameEn', 'category', 'district', 'birthDate', 'deathDate'] as const
export type PublicField = typeof PUBLIC_FIELDS[number]

/** A dated, owner-made finding about one version of one source document. */
export interface SourceQualification {
  sourceId: string
  qualificationVersion: number
  documentSha256: string
  issuer: string
  documentDate: string
  title: string
  url: string
  sourceType: EvidenceType
  evidenceBasis: EvidenceBasis
  /** How a row is found in the document, e.g. "gazette serial and PDF page". */
  locatorScheme: string
  allowedFields: PublicField[]
  categories: VictimCategory[]
  scopeStatement: string
  /** Legal basis for republishing these fields, with where the evidence for it is kept. */
  permission: { status: Permission; basis: string; evidenceRef: string }
  authenticity: 'confirmed' | 'unknown'
  privacyRisk: RiskClass
  privacyCleared: boolean
  limitations: string[]
  /** Origins this source copies from. Sources sharing one are not independent. */
  originGroups: string[]
  extractionVersion: string
  reviewedBy: string
  reviewedAt: string
  expiresAt: string
  revokedAt: string | null
}

export interface Locator { sourceId: string; documentSha256: string; locator: string }

export interface Claim {
  field: PublicField
  value: string | null
  /** The source's own characters, never overwritten. */
  original: string
  precision: 'exact' | 'partial' | 'none'
  role: 'identity' | 'inclusion' | 'optional'
  evidence: Locator[]
}

export interface Candidate {
  id: string
  cohort: string
  synthetic: boolean
  claims: Claim[]
  aliases: string[]
  layout: string
  parserVersion: string
  extractionQA: ExtractionQA
  riskClass: RiskClass
  /** Codes raised by extraction or by a person; any one holds the candidate. */
  flags: ReasonCode[]
  /** Worth a targeted look even though nothing is wrong enough to hold it. */
  edgeCase: boolean
  /** What the extraction checks actually ran on this row. Without it, extraction is not passed. */
  checks?: ExtractionChecks
  /** The registry entry this row already is, such as "gazette:15", so it is not compared with itself. */
  registryKey?: string
}

/** Both must have run and passed before a row's extraction can count as passed. */
export const REQUIRED_CHECKS = ['structure', 'independent_reading'] as const

export interface ExtractionChecks {
  ran: string[]
  /** Names of failed checks, never content. */
  failed: string[]
  documentSha256: string
  /** Digest of the claims as they were when checked, so a later edit voids the result. */
  claimsDigest: string
}

export interface SamplingPolicy { version: string; targetRate: number; alpha: number }

export interface PopulationCohort { cohort: 'published' | 'staged' | 'registry'; status: 'included' | 'missing' | 'not_applicable'; count: number; digest: string }

export interface Calibration { sourceId: string; documentSha256: string; layout: string; parserVersion: string; rows: number; criticalErrors: number; uncorrectedErrors: number; approvedBy: string; approvedAt: string }

export interface Stratum { key: string; population: number; defectTarget: number; alpha: number; size: number }

export interface Manifest {
  schema: 'genocyclopedia.v2-manifest'
  version: 1
  policyVersion: string
  cohort: string
  synthetic: boolean
  createdAt: string
  sources: { sourceId: string; documentSha256: string; digest: string }[]
  /** `content` covers only what the row claims and where it says so; relabelling does not change it. */
  candidates: { id: string; layout: string; documentSha256: string; parserVersion: string; content: string; digest: string; projectionDigest: string; edgeCase: boolean }[]
  /** Who the candidates were compared with. */
  population: PopulationCohort[]
  exceptions: { id: string; codes: ReasonCode[] }[]
  calibrations: Calibration[]
  sampling: { algorithm: 'sha256-rank-v1'; policyVersion: string; ownerApproved: false; targetRate: number; alpha: number; strata: Stratum[] }
}

export interface AuditResult { id: string; result: 'pass' | 'minor' | 'critical'; at: string }

export interface BatchDecision {
  schema: 'genocyclopedia.v2-decision'
  version: 1
  manifestDigest: string
  /** Every seed ever drawn for this manifest. More than one means the sample was redrawn. */
  seeds: string[]
  sampleIds: string[]
  audit: AuditResult[]
  approval: { at: string; expiresAt: string; by: string; authority: 'owner' } | null
}

/** A separate, later instruction. Approving a batch is not permission to release it. */
export interface ReleaseAuthorization {
  schema: 'genocyclopedia.v2-release'
  version: 1
  manifestDigest: string
  decisionDigest: string
  authorizedAt: string
  by: string
  authority: 'owner'
}

/** One line of the append-only audit history. Each line carries the digest of the one before it. */
export interface HistoryEvent {
  type: 'drawn' | 'failed'
  at: string
  manifestDigest: string
  /** Digest of the sorted row contents: the same rows give the same value whatever the batch is called. */
  substance: string
  seed: string
  documents: { documentSha256: string; parserVersion: string }[]
  failedRows: string[]
  previous: string
  hash: string
}
