// Turns extracted rows into batch candidates. It copies what the source says and nothing else.
// Extraction passes only on the report of checks that ran; privacy risk always starts unknown.
import { claimsDigest } from '../../../src/lib/v2/policy.ts'
import { REQUIRED_CHECKS, type Candidate, type Claim, type PublicField } from '../../../src/lib/v2/types.ts'
import type { HistoricalRecord } from '../lib/types.ts'
import { checkedRecord, type ExtractionReport } from '../validators/qa.ts'

export async function toCandidates(records: HistoricalRecord[], options: { cohort: string; report: ExtractionReport | null; synthetic: boolean; gazette?: boolean }): Promise<Candidate[]> {
  return Promise.all(records.map(async (record) => {
    const evidence = record.evidence.map((item) => ({ sourceId: item.sourceId, documentSha256: item.documentSha256, locator: item.locator }))
    const source = Object.entries(record.original).map(([heading, text]) => `${heading}: ${text}`).join(' | ')
    const claim = (field: PublicField, value: string | null, role: Claim['role']): Claim[] => value ? [{ field, value, original: source, precision: 'exact', role, evidence }] : []
    const claims = [
      ...claim('nameBn', record.nameBn, 'identity'), ...claim('nameEn', record.nameEn, 'identity'),
      // A category is copied only when the extraction recorded why the source supports it.
      ...claim('category', record.categoryBasis && record.categories.length === 1 ? record.categories[0] : null, 'inclusion'),
      ...claim('district', record.district, 'optional'),
      ...claim('birthDate', record.birthDate, 'optional'), ...claim('deathDate', record.deathDate, 'optional'),
    ]
    const checked = options.report && evidence.every((item) => item.documentSha256 === options.report!.documentSha256) ? await checkedRecord(options.report, record) : null
    const failed = [...checked?.failed ?? [], ...record.extractionProblems?.length ? ['unmapped characters'] : []]
    const complete = Boolean(checked) && REQUIRED_CHECKS.every((name) => checked!.ran.includes(name))
    const entry = /^entry (\d+)$/.exec(evidence[0]?.locator ?? '')?.[1]
    return {
      id: record.sourceRecordId, cohort: options.cohort, synthetic: options.synthetic, claims, aliases: [],
      layout: options.report?.layout ?? 'unchecked', parserVersion: options.report?.parserVersion ?? 'unchecked',
      extractionQA: failed.length ? 'failed' : complete ? 'passed' : 'pending', riskClass: 'unknown', flags: [], edgeCase: false,
      ...checked && { checks: { ran: checked.ran, failed, documentSha256: options.report!.documentSha256, claimsDigest: await claimsDigest(claims) } },
      ...options.gazette && entry && { registryKey: `gazette:${entry}` },
    } satisfies Candidate
  }))
}
