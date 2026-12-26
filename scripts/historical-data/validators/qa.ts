// Runs the row checks inside extraction and records what actually ran. A row's extraction counts as
// passed only if the structure was checked and a second, independently made reading agreed.
import { digest } from '../../../src/lib/v2/digest.ts'
import type { HistoricalRecord, Mapping, SourceEntry, Table } from '../lib/types.ts'
import { mapTable, type DocumentMeta } from '../normalizers/map.ts'
import { compareIndependent, validateRows, type Extraction, type RowIssue } from './v2.ts'

export const PARSER_VERSION = 'parser-2.1.0'

/** Changing anything that decides how cells are read gives a new extraction version. */
export async function extractionVersion(mapping: Mapping): Promise<string> {
  const read = [mapping.format, mapping.columns, mapping.noHeader ?? false, mapping.tableIndex ?? null, mapping.sheet ?? null, mapping.pdfColumnBoundaries ?? null,
    mapping.pdfXRange ?? null, mapping.pdfRowStartColumn ?? null, mapping.pdfMaxLineGap ?? null, mapping.pdfTableAfterNumbering ?? false, mapping.headings ?? null, mapping.dateOrder ?? null]
  return `${PARSER_VERSION}+${(await digest(read)).slice(0, 12)}`
}

export interface RowQA { ran: string[]; failed: string[] }
export interface ExtractionReport {
  schema: 'genocyclopedia.v2-extraction'
  documentSha256: string
  parserVersion: string
  layout: string
  /** By sourceRecordId, with the digest of the record as checked. */
  records: Record<string, RowQA & { recordDigest: string }>
  /** Failures that belong to no single row. */
  document: string[]
}

export async function extractionReport(table: Table, mapping: Mapping, source: SourceEntry, meta: DocumentMeta, reference: Extraction | null, confidence: (number | undefined)[] = []): Promise<ExtractionReport> {
  const ran: string[] = []
  const issues: RowIssue[] = []
  // An OCR document must have a confidence threshold; without measured confidence it cannot pass.
  if (mapping.checks && (mapping.format !== 'ocr' || mapping.checks.minimumConfidence !== undefined)) {
    ran.push('structure')
    issues.push(...validateRows(table, mapping.checks, confidence))
  }
  if (reference) {
    ran.push('independent_reading')
    issues.push(...compareIndependent({ method: mapping.format, rows: table.rows.map((row) => row.cells) }, reference))
  }
  const document = issues.filter((issue) => issue.row < 0).map((issue) => issue.check)
  if (mapping.format !== 'ocr' && table.warnings.some((warning) => /skipped|no text layer/.test(warning))) document.push('pages were skipped')

  const records: ExtractionReport['records'] = {}
  for (const [index, row] of table.rows.entries()) {
    const [record] = mapTable({ ...table, rows: [row] }, mapping, source, meta)
    if (!record) continue
    const failed = [...new Set([...document, ...issues.filter((issue) => issue.row === index).map((issue) => issue.check)])]
    if (records[record.sourceRecordId]) failed.push('two rows share one identifier')
    records[record.sourceRecordId] = { ran, failed, recordDigest: await digest(record) }
  }
  return { schema: 'genocyclopedia.v2-extraction', documentSha256: meta.sha256, parserVersion: await extractionVersion(mapping), layout: `${mapping.format}:${mapping.sourceId}`, records, document }
}

export const checkedRecord = async (report: ExtractionReport | null, record: HistoricalRecord): Promise<RowQA | null> => {
  const found = report?.records[record.sourceRecordId]
  return found && found.recordDigest === await digest(record) ? { ran: found.ran, failed: found.failed } : null
}
