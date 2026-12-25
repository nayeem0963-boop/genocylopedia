import type { MartyrRecord } from './archive.ts'

/** One row of the source document, kept as extracted even when two rows are judged to be one person. */
export interface PilotEntry {
  entryNumber: number
  /** Id of the provisional identity this row belongs to. */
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
  generatedAt: string
  documents: { title: string; date: string; publisher: string; url: string | null; gazetteReference: string | null }[]
  entries: PilotEntry[]
  /** Provisional identities, in the app's own record shape. */
  records: MartyrRecord[]
  duplicates: { entries: [number, number]; reasons: string[]; decision: 'same' | 'distinct' | 'undecided'; note: string }[]
  limitations: string[]
}
