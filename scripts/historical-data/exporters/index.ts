import type { PilotDataset } from '../../../src/types/pilot.ts'
import type { Decision } from '../deduplication/index.ts'
import type { MartyrRecord } from '../../../src/types/archive.ts'
import type { DuplicatePair } from '../deduplication/index.ts'
import { probableUniqueCount } from '../deduplication/index.ts'
import type { Issue } from '../validators/index.ts'
import { VICTIM_CATEGORIES, type HistoricalRecord, type SourceEntry } from '../lib/types.ts'

const CSV_FIELDS = [
  'sourceRecordId', 'nameBn', 'nameEn', 'fatherName', 'motherName', 'district', 'upazila', 'village',
  'birthDate', 'deathDate', 'incidentDate', 'circumstances', 'categories', 'categoryBasis',
] as const

function csvCell(value: string): string {
  // A leading =, +, - or @ would be run as a formula by spreadsheet programs.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export function toCsv(records: HistoricalRecord[]): string {
  const header = [...CSV_FIELDS, 'sources', 'pages', 'gazetteReferences', 'sourceUrls', 'accessedOn', 'extractionChecked']
  const rows = records.map((record) => [
    ...CSV_FIELDS.map((field) => Array.isArray(record[field]) ? (record[field] as string[]).join('; ') : (record[field] as string | null) ?? ''),
    ...(['sourceId', 'page', 'gazetteReference', 'url', 'accessedOn'] as const).map((field) => record.evidence.map((item) => item[field] ?? '').join('; ')),
    String(record.review.extractionChecked),
  ])
  // BOM so that Excel on Windows reads Bengali correctly.
  return `\ufeff${[header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`
}

/** The app's own record shape. Status is always PENDING: nothing here has been reviewed. */
export function toAppRecords(records: HistoricalRecord[], generatedAt: string): MartyrRecord[] {
  return records.map((record) => {
    const id = `historical-${record.sourceRecordId.replace(/[^A-Za-z0-9-]+/g, '-')}`
    return {
      id,
      eventId: 'bangladesh-1971',
      nameEn: record.nameEn ?? '',
      nameBn: record.nameBn ?? '',
      fatherName: record.fatherName ?? undefined,
      motherName: record.motherName ?? undefined,
      district: record.district ?? '',
      upazila: record.upazila ?? '',
      village: record.village ?? undefined,
      birthDate: record.birthDate ?? undefined,
      deathDate: record.deathDate ?? undefined,
      incidentDate: record.incidentDate ?? undefined,
      categories: record.categories,
      incidentDescription: record.circumstances ?? '',
      verificationStatus: 'PENDING',
      evidenceSources: record.evidence.map((item, index) => ({
        id: `${id}-source-${index + 1}`,
        martyrId: id,
        title: item.title,
        sourceOrganization: item.publisher,
        sourceType: item.sourceType,
        citationText: citation(item),
        url: item.url ?? undefined,
        pageNumber: item.page ?? undefined,
        gazetteReference: item.gazetteReference ?? undefined,
        extractionMethod: item.extractionMethod,
        accessedOn: item.accessedOn,
      })),
      auditLogs: [{
        id: `${id}-audit`, martyrId: id, action: 'Extracted from source', actorLabel: 'Automated extraction',
        detail: record.review.extractionChecked
          ? 'Extraction checked against the source. Not historically verified or community reviewed.'
          : 'Awaiting editorial review. Not yet checked against the source.',
        createdAt: generatedAt,
      }],
      createdAt: generatedAt,
    }
  })
}

const ENCODED = ' (as encoded in the file)'
const entryNumber = (locator: string) => Number(locator.match(/(\d+)\D*$/)?.[1])

/** What the review interface shows: every source row, plus the identities they add up to. */
export function toPilotDataset(input: {
  entries: HistoricalRecord[]
  identities: HistoricalRecord[]
  pairs: DuplicatePair[]
  decisions: Decision[]
  documents: PilotDataset['documents']
  generatedAt: string
  synthetic?: boolean
}): PilotDataset {
  const { entries, identities, pairs, decisions, documents, generatedAt, synthetic = false } = input
  const records = toAppRecords(identities, generatedAt)
  // Evidence locators say which source rows each identity was built from.
  const owner = new Map(identities.flatMap((identity, index) => identity.evidence.map((item) => [`${item.documentSha256} ${item.locator}`, records[index].id] as const)))
  const numberOf = new Map(entries.map((entry) => [entry.sourceRecordId, entryNumber(entry.evidence[0].locator)]))
  return {
    synthetic,
    generatedAt,
    documents,
    records,
    entries: entries.map((entry) => ({
      entryNumber: numberOf.get(entry.sourceRecordId)!,
      identityId: owner.get(`${entry.evidence[0].documentSha256} ${entry.evidence[0].locator}`)!,
      page: entry.evidence[0].page,
      nameBn: entry.nameBn,
      fatherName: entry.fatherName,
      motherName: entry.motherName,
      village: entry.village,
      upazila: entry.upazila,
      district: entry.district,
      cells: Object.entries(entry.original)
        .filter(([heading]) => !heading.endsWith(ENCODED))
        .map(([heading, text]) => ({ heading, text, encoded: entry.original[heading + ENCODED] })),
      humanChecked: entry.review.extractionChecked,
    })),
    duplicates: pairs.map((pair) => {
      const made = decisions.find(({ a, b }) => (a === pair.a && b === pair.b) || (a === pair.b && b === pair.a))
      const numbers = [numberOf.get(pair.a)!, numberOf.get(pair.b)!].sort((a, b) => a - b) as [number, number]
      return { entries: numbers, reasons: pair.reasons, decision: made?.decision ?? 'undecided', note: made?.note ?? '' }
    }),
    limitations: LIMITATIONS,
  }
}

const LIMITATIONS = [
  'Text was converted automatically from a legacy Bengali font and no person has checked it against the source.',
  'The profession column was not compared with the page images.',
  'The source gives no English names, birth or death dates, circumstances or place of death.',
  'Village, upazila and district are the recorded address, sometimes a birthplace. They are not where the person was killed.',
  'Source spellings are kept, including apparent misprints.',
  'Permission to republish gazette content is unconfirmed.',
]

export function citation(item: HistoricalRecord['evidence'][number]): string {
  return [item.publisher, item.title, item.gazetteReference, item.page && `page ${item.page}`, item.locator, `accessed ${item.accessedOn}`]
    .filter(Boolean).join(', ')
}

export interface ReportInput {
  records: HistoricalRecord[]
  pairs: DuplicatePair[]
  issues: Issue[]
  sources: SourceEntry[]
  target: number
  generatedAt: string
  /** Hand-written findings appended to the pilot report. */
  notes?: string
}

const table = (head: string[], rows: (string | number)[][]) =>
  [`| ${head.join(' | ')} |`, `|${head.map(() => ' --- ').join('|')}|`, ...rows.map((row) => `| ${row.join(' | ')} |`)].join('\n')

const MISSABLE = ['nameBn', 'nameEn', 'fatherName', 'motherName', 'district', 'upazila', 'village', 'birthDate', 'deathDate', 'circumstances'] as const

/** Aggregate figures only, so these two reports are safe to commit. */
export function pilotReport({ records, pairs, sources, target, generatedAt, notes }: ReportInput): string {
  const used = sources.filter((source) => records.some((record) => record.evidence.some((item) => item.sourceId === source.id)))
  const count = (level: string) => pairs.filter((pair) => pair.level === level).length
  return `# Pilot collection report

Generated ${generatedAt}. These are record counts, not estimates of the death toll.

## Totals

${table(['Measure', 'Count'], [
    ['Target', target],
    ['Extracted records', records.length],
    ['Probable unique identities', probableUniqueCount(records, pairs)],
    ['Exact duplicate pairs', count('exact')],
    ['Probable duplicate pairs', count('probable')],
    ['Uncertain pairs', count('uncertain')],
    ['Records checked against the source by a person', records.filter((record) => record.review.extractionChecked).length],
  ])}

## Sources accessed

${used.length ? table(['Source', 'Publisher', 'Records', 'Reuse status'], used.map((source) => [source.id, source.publisher, records.filter((record) => record.evidence.some((item) => item.sourceId === source.id)).length, source.reuse.status])) : 'No source document has been extracted.'}

## Missing information

${table(['Field', 'Missing', 'Of'], MISSABLE.map((field) => [field, records.filter((record) => !record[field]).length, records.length]))}

## Classification

A record can have more than one category.

${table(['Category', 'Records'], VICTIM_CATEGORIES.map((category) => [category, records.filter((record) => record.categories.includes(category)).length]))}

## Copyright and reuse

${used.length ? used.map((source) => `- **${source.id}** (${source.reuse.status}): ${source.reuse.conditions}`).join('\n') : 'No material has been copied. See SOURCE_REGISTRY.md.'}
${notes ? `\n${notes.trim()}\n` : ''}`
}

export function evidenceReport({ records, issues, generatedAt }: ReportInput): string {
  const tally = new Map<string, number>()
  for (const issue of issues) tally.set(`${issue.level}: ${issue.message}`, (tally.get(`${issue.level}: ${issue.message}`) ?? 0) + 1)
  const items = records.flatMap((record) => record.evidence)
  return `# Evidence validation report

Generated ${generatedAt}. Checks traceability, not historical truth.

${table(['Measure', 'Count'], [
    ['Records', records.length],
    ['Records with at least one traceable source', records.filter((record) => record.evidence.length).length],
    ['Evidence items', items.length],
    ['With page number', items.filter((item) => item.page).length],
    ['With gazette reference', items.filter((item) => item.gazetteReference).length],
    ['With public URL', items.filter((item) => item.url).length],
    ['Independently verified records', 0],
    ['Community-approved records', 0],
  ])}

## Issues

${tally.size ? table(['Issue', 'Count'], [...tally]) : records.length ? 'No issues.' : 'Nothing to validate.'}
`
}

/** Contains names, so it is written to the git-ignored review folder. */
export function duplicateReview({ records, pairs, generatedAt }: ReportInput): string {
  const byId = new Map(records.map((record) => [record.sourceRecordId, record]))
  const describe = (id: string) => {
    const record = byId.get(id)!
    return `\`${id}\`: ${record.nameBn ?? record.nameEn}; father: ${record.fatherName ?? '—'}; district: ${record.district ?? '—'}`
  }
  return `# Duplicate review queue

Generated ${generatedAt}. Nothing has been merged. Record each decision in \`duplicate-decisions.json\`.

${pairs.length ? pairs.map((pair, index) => `## ${index + 1}. ${pair.level}

- ${describe(pair.a)}
- ${describe(pair.b)}
- Because: ${pair.reasons.join(', ')}
- Conflicting fields: ${pair.conflicts.join(', ') || 'none'}
`).join('\n') : 'No candidate duplicates.'}
`
}
