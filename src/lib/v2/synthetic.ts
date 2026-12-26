// Invented data only: it demonstrates the batch pathway and is never a source for anything.
import type { SourceEntry } from '../../../scripts/historical-data/lib/types.ts'
import { claimsDigest, POLICY_VERSION } from './policy.ts'
import { REQUIRED_CHECKS } from './types.ts'
import type { BatchInput } from './validate.ts'
import type { Calibration, Candidate, PublicField, SourceQualification } from './types.ts'

const hex = (digit: string) => digit.repeat(64)
export const SYNTHETIC_TODAY = '2030-01-15'

export function syntheticSources(): SourceQualification[] {
  const base: SourceQualification = {
    sourceId: 'SYN-OFFICIAL', qualificationVersion: 1, documentSha256: hex('a'), issuer: 'কৃত্রিম Office (invented)', documentDate: '2029-01-01',
    title: 'কৃত্রিম list (invented document)', url: 'https://example.invalid/synthetic-list', sourceType: 'GOVERNMENT', evidenceBasis: 'official_documented',
    locatorScheme: 'serial and page', allowedFields: ['nameBn', 'nameEn', 'category', 'district'], categories: ['MARTYRED_INTELLECTUAL'],
    scopeStatement: 'This invented list exists only to show how a source is described.',
    permission: { status: 'permitted', basis: 'Invented permission', evidenceRef: 'synthetic' }, authenticity: 'confirmed', privacyRisk: 'low', privacyCleared: true,
    limitations: ['Entirely invented.'], originGroups: ['syn-a'], extractionVersion: `synthetic-${POLICY_VERSION}`, reviewedBy: 'synthetic owner',
    reviewedAt: '2030-01-01', expiresAt: '2031-01-01', revokedAt: null,
  }
  return [base, { ...base, sourceId: 'SYN-BLOCKED', documentSha256: hex('b'), permission: { status: 'unknown', basis: '', evidenceRef: '' }, originGroups: ['syn-b'] }]
}

export async function syntheticCandidates(count = 180): Promise<Candidate[]> {
  const [good, blocked] = syntheticSources()
  return Promise.all(Array.from({ length: count }, async (_, index) => {
    const number = String(index + 1).padStart(4, '0')
    const source = index % 45 === 7 ? blocked : good
    const claim = (field: PublicField, value: string, role: 'identity' | 'inclusion' | 'optional') => ({
      field, value, original: value, precision: 'exact' as const, role,
      evidence: [{ sourceId: source.sourceId, documentSha256: source.documentSha256, locator: `serial ${index + 1}, page ${1 + Math.floor(index / 10)}` }],
    })
    // Letters rather than digits keep invented names far enough apart not to look like one person.
    const tag = [...number].map((digit) => 'কখগঘচছজঝটঠ'[Number(digit)].repeat(2)).join('')
    const claims = [claim('nameBn', `কৃত্রিম ${tag}`, 'identity'), claim('nameEn', `Synthetic Person ${[...number].map((digit) => 'abcdefghij'[Number(digit)].repeat(2)).join('')}`, 'identity'), claim('category', 'MARTYRED_INTELLECTUAL', 'inclusion'), claim('district', 'কৃত্রিম জেলা', 'optional')]
    const failed = index % 60 === 11 ? ['serial gap or repeat'] : []
    return {
      id: `syn-${number}`, cohort: 'synthetic-demo', synthetic: true, claims,
      checks: { ran: [...REQUIRED_CHECKS], failed, documentSha256: source.documentSha256, claimsDigest: await claimsDigest(claims) },
      aliases: [], layout: 'synthetic-table', parserVersion: good.extractionVersion, extractionQA: index % 60 === 11 ? 'failed' as const : 'passed' as const,
      riskClass: index % 50 === 13 ? 'elevated' as const : 'low' as const, flags: [], edgeCase: index % 40 === 0,
    }
  }))
}

export const syntheticCalibrations = (): Calibration[] => syntheticSources().map((source) => ({
  sourceId: source.sourceId, documentSha256: source.documentSha256, layout: 'synthetic-table', parserVersion: source.extractionVersion,
  rows: 100, criticalErrors: 0, uncorrectedErrors: 0, approvedBy: 'synthetic owner', approvedAt: '2030-01-02',
}))

export const syntheticBatch = async (): Promise<BatchInput> => ({
  cohort: 'synthetic-demo', today: SYNTHETIC_TODAY, createdAt: `${SYNTHETIC_TODAY}T00:00:00Z`, candidates: await syntheticCandidates(),
  sources: syntheticSources(), calibrations: syntheticCalibrations(), duplicates: [],
})

export const syntheticRegistry = (): SourceEntry[] => syntheticSources().map((source) => ({
  id: source.sourceId, publisher: source.issuer, title: source.title, url: source.url, publicationDate: source.documentDate, accessDate: null,
  accessStatus: 'not_online', geographicCoverage: 'Invented', victimCategories: source.categories, format: 'invented', reportedRecordCount: null,
  reportedCountBasis: null, actualRecordCount: null, reliability: 'Invented.', reuse: { status: source.permission.status === 'permitted' ? 'permitted' : 'unverified', conditions: 'Invented.' },
  extractionFeasibility: 'Invented.', evidenceType: source.sourceType, allowedHosts: [],
}))
