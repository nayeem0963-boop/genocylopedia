import type { EvidenceType, VictimCategory } from '../../../src/types/archive.ts'

export type { EvidenceType, VictimCategory }

export const VICTIM_CATEGORIES: VictimCategory[] = [
  'CIVILIAN_GENOCIDE_VICTIM', 'FREEDOM_FIGHTER', 'MARTYRED_INTELLECTUAL', 'OTHER_WARTIME', 'UNCERTAIN',
]

export type ReuseStatus = 'permitted' | 'unverified' | 'permission_required' | 'prohibited'

export interface SourceEntry {
  id: string
  publisher: string
  title: string
  url: string | null
  publicationDate: string | null
  accessDate: string | null
  accessStatus: 'accessed' | 'blocked_by_network' | 'not_attempted' | 'not_online'
  geographicCoverage: string
  victimCategories: VictimCategory[]
  format: string
  reportedRecordCount: number | null
  reportedCountBasis: string | null
  actualRecordCount: number | null
  reliability: string
  reuse: { status: ReuseStatus; conditions: string }
  extractionFeasibility: string
  evidenceType: EvidenceType
  /** Hosts the collector may contact for this source. */
  allowedHosts: string[]
  /** Batch pathway: owner-made findings about particular documents. None means nothing is cleared. */
  qualifications?: import('../../../src/lib/v2/types.ts').SourceQualification[]
}

export type MappedField =
  | 'nameBn' | 'nameEn' | 'fatherName' | 'motherName' | 'district' | 'upazila' | 'village'
  | 'parents' | 'birthDate' | 'deathDate' | 'incidentDate' | 'circumstances' | 'sourceEntryNumber'

export interface Mapping {
  sourceId: string
  format: 'csv' | 'xlsx' | 'html' | 'pdf' | 'ocr'
  /** Exactly one of url (collected and cached) or file (an authorized dataset on disk). */
  url?: string
  file?: string
  /** Field -> column header text (case and space insensitive) or zero-based column index. */
  columns: Partial<Record<MappedField, string | number>>
  /** True when the first row is data rather than headings; columns must then be indexes. */
  noHeader?: boolean
  tableIndex?: number
  sheet?: number | string
  /** x positions (PDF units) that separate PDF table columns. */
  pdfColumnBoundaries?: number[]
  /** Text outside this horizontal range (margins, running heads) is ignored. */
  pdfXRange?: [number, number]
  /** Column holding the serial number. Other lines continue the row above. */
  pdfRowStartColumn?: number
  /** Continuation lines further apart than this end the row (signature blocks). */
  pdfMaxLineGap?: number
  /** Ignore everything before the first "(1) (2) …" heading row. */
  pdfTableAfterNumbering?: boolean
  /** Column headings, when the document's own heading row is not extracted. */
  headings?: string[]
  /** Required before numeric dates such as 14/12/1971 are interpreted. */
  dateOrder?: 'DMY'
  categories?: VictimCategory[]
  /** Why the source supports those categories. Required when categories are given. */
  categoryBasis?: string
  gazetteReference?: string
  /** What the table must look like. Without it the structure check does not run. */
  checks?: import('../validators/v2.ts').RowExpectation
  /** Private file holding a second reading made another way: { "method": "...", "rows": [[...]] }. */
  reference?: string
  /** Title and date of the document itself, shown to reviewers. */
  documentTitle?: string
  documentDate?: string
}

export interface Evidence {
  sourceId: string
  title: string
  publisher: string
  sourceType: EvidenceType
  url: string | null
  accessedOn: string
  page: string | null
  gazetteReference: string | null
  locator: string
  extractionMethod: string
  documentSha256: string
  /** Set when records are merged: the source cells this citation was extracted from. */
  original?: Record<string, string>
}

export interface HistoricalRecord {
  sourceRecordId: string
  nameBn: string | null
  nameEn: string | null
  fatherName: string | null
  motherName: string | null
  district: string | null
  upazila: string | null
  village: string | null
  birthDate: string | null
  deathDate: string | null
  incidentDate: string | null
  circumstances: string | null
  categories: VictimCategory[]
  categoryBasis: string | null
  /** Source cells exactly as extracted, keyed by column heading. */
  original: Record<string, string>
  evidence: Evidence[]
  /** Characters the converter could not map. A record with any is not importable. */
  extractionProblems?: string[]
  /** Three separate questions; automation only ever answers the first. */
  review: {
    extractionChecked: boolean
    historicallyVerified: false
    communityApproved: false
  }
}

export interface Table {
  header: string[]
  rows: { cells: string[]; raw?: string[]; problems?: string[]; page: string | null; locator: string }[]
  warnings: string[]
}
