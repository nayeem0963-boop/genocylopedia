// Turns extracted rows into batch candidates. It copies what the source says and nothing else.
// Everything it cannot know (extraction checked, privacy risk) starts as not cleared.
import type { Candidate, Claim, PublicField } from '../../../src/lib/v2/types.ts'
import type { HistoricalRecord } from '../lib/types.ts'

export function toCandidates(records: HistoricalRecord[], options: { cohort: string; layout: string; parserVersion: string; synthetic: boolean }): Candidate[] {
  return records.map((record) => {
    const evidence = record.evidence.map((item) => ({ sourceId: item.sourceId, documentSha256: item.documentSha256, locator: item.locator }))
    const source = Object.entries(record.original).map(([heading, text]) => `${heading}: ${text}`).join(' | ')
    const claim = (field: PublicField, value: string | null, role: Claim['role']): Claim[] => value ? [{ field, value, original: source, precision: 'exact', role, evidence }] : []
    return {
      id: record.sourceRecordId, cohort: options.cohort, synthetic: options.synthetic,
      claims: [
        ...claim('nameBn', record.nameBn, 'identity'), ...claim('nameEn', record.nameEn, 'identity'),
        // A category is copied only when the extraction recorded why the source supports it.
        ...claim('category', record.categoryBasis && record.categories.length === 1 ? record.categories[0] : null, 'inclusion'),
        ...claim('district', record.district, 'optional'),
        ...claim('birthDate', record.birthDate, 'optional'), ...claim('deathDate', record.deathDate, 'optional'),
      ],
      aliases: [], layout: options.layout, parserVersion: options.parserVersion, extractionQA: 'pending', riskClass: 'unknown',
      flags: record.extractionProblems?.length ? ['EXTRACTION_MISMATCH'] : [], edgeCase: false,
    }
  })
}
