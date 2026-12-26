// Deterministic checks on every extracted row. They report codes and row positions, never content.
import type { ReasonCode } from '../../../src/lib/v2/types.ts'
import type { Table } from '../lib/types.ts'
import { cleanText, textExtractionProblem, toAsciiDigits, valueOrNull } from '../normalizers/bengali.ts'

export interface RowExpectation {
  columns: number
  serialColumn: number
  /** Columns that hold the name and whatever supports inclusion. */
  coreColumns: number[]
  nameColumn: number
  firstSerial: number
  lastSerial: number
  /** Lowest acceptable OCR confidence, when the text came from OCR. */
  minimumConfidence?: number
}
export interface RowIssue { row: number; code: ReasonCode; check: string }
export interface Extraction { method: string; rows: string[][] }

export function validateRows(table: Table, expected: RowExpectation, confidence: (number | undefined)[] = []): RowIssue[] {
  const issues: RowIssue[] = []
  const add = (row: number, code: ReasonCode, check: string) => issues.push({ row, code, check })
  const header = table.header.map(cleanText).join('|')
  let serial = expected.firstSerial - 1
  let page: string | null = null
  table.rows.forEach((row, index) => {
    const cells = row.cells.map(cleanText)
    if (cells.length !== expected.columns) add(index, 'ROW_ALIGNMENT', 'column count')
    if (header && cells.join('|') === header) add(index, 'ROW_ALIGNMENT', 'repeated heading')
    const number = Number(toAsciiDigits(cells[expected.serialColumn] ?? '').replace(/[.।]\s*$/, ''))
    if (!cells[expected.serialColumn]) add(index, 'ROW_ALIGNMENT', 'wrapped row')
    else if (!Number.isInteger(number) || number !== serial + 1) add(index, 'ROW_ALIGNMENT', 'serial gap or repeat')
    serial = Number.isInteger(number) && number > 0 ? number : serial + 1
    if (page !== null && row.page !== null && Number(row.page) < Number(page)) add(index, 'ROW_ALIGNMENT', 'page order')
    page = row.page ?? page
    if (/[0-9০-৯]/.test(cells[expected.nameColumn] ?? '')) add(index, 'ROW_ALIGNMENT', 'shifted column')
    for (const column of expected.coreColumns) if (valueOrNull(cells[column]) === null) add(index, 'CORE_CLAIM_MISSING', 'empty core field')
    if (row.problems?.length || cells.some((cell) => cell.includes('\ufffd') || textExtractionProblem(cell))) add(index, 'EXTRACTION_MISMATCH', 'malformed text')
    if (expected.minimumConfidence !== undefined && !((confidence[index] ?? 0) >= expected.minimumConfidence)) add(index, 'EXTRACTION_MISMATCH', 'OCR confidence')
    if (row.cells.some((cell) => cell !== cell.normalize('NFC') && cleanText(cell).length !== cell.trim().length)) add(index, 'EXTRACTION_MISMATCH', 'normalization changed the text')
    if (!row.locator) add(index, 'UNSUPPORTED_CLAIM', 'no locator')
  })
  if (table.rows.length !== expected.lastSerial - expected.firstSerial + 1) add(-1, 'ROW_ALIGNMENT', 'row count')
  return issues
}

/**
 * Compares with a second reading made another way (a person's transcription or a layout-aware
 * extraction). The same method run twice proves nothing.
 */
export function compareIndependent(primary: Extraction, reference: Extraction): RowIssue[] {
  if (primary.method === reference.method) return [{ row: -1, code: 'EXTRACTION_MISMATCH', check: 'reference is not independent' }]
  const issues: RowIssue[] = []
  if (primary.rows.length !== reference.rows.length) issues.push({ row: -1, code: 'ROW_ALIGNMENT', check: 'row count differs' })
  primary.rows.forEach((row, index) => {
    if (row.map(cleanText).join('\u0001') !== (reference.rows[index] ?? []).map(cleanText).join('\u0001')) issues.push({ row: index, code: 'EXTRACTION_MISMATCH', check: 'cells differ' })
  })
  return issues
}
