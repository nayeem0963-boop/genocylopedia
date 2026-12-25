import type { HistoricalRecord, MappedField, Mapping, SourceEntry, Table } from '../lib/types.ts'
import { cleanText, parseDate, toAsciiDigits, valueOrNull } from './bengali.ts'

const headingKey = (text: string) => cleanText(text).toLowerCase().replace(/\s/g, '')

export interface DocumentMeta { sha256: string; accessedOn: string; url: string | null }

export function mapTable(table: Table, mapping: Mapping, source: SourceEntry, meta: DocumentMeta): HistoricalRecord[] {
  if (mapping.categories?.length && !mapping.categoryBasis?.trim()) {
    throw new Error(`${mapping.sourceId}: categories need a categoryBasis taken from the source.`)
  }
  const columns = Object.entries(mapping.columns).map(([field, column]) => {
    const index = typeof column === 'number' ? column : table.header.findIndex((heading) => headingKey(heading) === headingKey(column))
    if (index < 0) throw new Error(`${mapping.sourceId}: column "${column}" not found. Headings: ${table.header.join(' | ')}`)
    return [field as MappedField, index] as const
  })
  const indexOf = new Map(columns)

  return table.rows.flatMap((row) => {
    const cell = (field: MappedField) => {
      const index = indexOf.get(field)
      return index === undefined ? null : valueOrNull(row.cells[index])
    }
    const nameBn = cell('nameBn')
    const nameEn = cell('nameEn')
    if (!nameBn && !nameEn) return []

    // The serial number printed in the source is a steadier identifier than our row position.
    const entryNumber = cell('sourceEntryNumber')
    const locator = entryNumber ? `entry ${toAsciiDigits(entryNumber)}` : row.locator
    const original: Record<string, string> = {}
    row.cells.forEach((value, index) => { original[table.header[index] || `column ${index + 1}`] = value })

    return [{
      sourceRecordId: `${source.id}:${meta.sha256.slice(0, 12)}:${locator.replace(/\s+/g, '-')}`,
      nameBn,
      nameEn,
      fatherName: cell('fatherName'),
      motherName: cell('motherName'),
      district: cell('district'),
      upazila: cell('upazila'),
      village: cell('village'),
      birthDate: parseDate(cell('birthDate'), mapping.dateOrder),
      deathDate: parseDate(cell('deathDate'), mapping.dateOrder),
      incidentDate: parseDate(cell('incidentDate'), mapping.dateOrder),
      circumstances: cell('circumstances'),
      categories: mapping.categories?.length ? [...mapping.categories] : ['UNCERTAIN' as const],
      categoryBasis: mapping.categoryBasis?.trim() || null,
      original,
      evidence: [{
        sourceId: source.id,
        title: source.title,
        publisher: source.publisher,
        sourceType: source.evidenceType,
        url: meta.url,
        accessedOn: meta.accessedOn,
        page: row.page,
        gazetteReference: mapping.gazetteReference ?? null,
        locator,
        extractionMethod: mapping.format,
        documentSha256: meta.sha256,
      }],
      review: { extractionChecked: false, historicallyVerified: false, communityApproved: false },
    } satisfies HistoricalRecord]
  })
}
