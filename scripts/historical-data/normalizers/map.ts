import type { HistoricalRecord, MappedField, Mapping, SourceEntry, Table } from '../lib/types.ts'
import { cleanText, parseDate, toAsciiDigits, valueOrNull } from './bengali.ts'

/** Splits "পিতা- X  মাতা- Y". Unlabelled text in a father's-name column is the father. */
export function splitParents(text: string | null): { father: string | null; mother: string | null } {
  if (!text) return { father: null, mother: null }
  const value = cleanText(text)
  const labels = [...value.matchAll(/(পিতা|পিত|মাতা|স্বামী)\s*(?:ঃ|[-:–—])\s*/gu)]
  if (!labels.length) return { father: valueOrNull(value), mother: null }
  const part = (names: string[]) => {
    const at = labels.findIndex((label) => names.includes(label[1]))
    if (at < 0) return null
    return valueOrNull(value.slice(labels[at].index + labels[at][0].length, labels[at + 1]?.index).replace(/[,;]\s*$/, ''))
  }
  return { father: part(['পিতা', 'পিত']), mother: part(['মাতা']) }
}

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
    row.cells.forEach((value, index) => {
      const heading = table.header[index] || mapping.headings?.[index] || `column ${index + 1}`
      original[heading] = value
      if (row.raw?.[index]) original[`${heading} (as encoded in the file)`] = row.raw[index]
    })
    const parents = splitParents(cell('parents'))

    return [{
      sourceRecordId: `${source.id}:${meta.sha256.slice(0, 12)}:${locator.replace(/\s+/g, '-')}`,
      nameBn,
      nameEn,
      fatherName: cell('fatherName') ?? parents.father,
      motherName: cell('motherName') ?? parents.mother,
      district: cell('district'),
      upazila: cell('upazila'),
      village: cell('village'),
      birthDate: parseDate(cell('birthDate'), mapping.dateOrder),
      deathDate: parseDate(cell('deathDate'), mapping.dateOrder),
      incidentDate: parseDate(cell('incidentDate'), mapping.dateOrder),
      circumstances: cell('circumstances'),
      categories: mapping.categories?.length ? [...mapping.categories] : ['UNCERTAIN' as const],
      categoryBasis: mapping.categoryBasis?.trim() || null,
      ...(row.problems?.length ? { extractionProblems: row.problems } : {}),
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
