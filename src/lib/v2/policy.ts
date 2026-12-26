// The one set of rules for the batch pathway. The review page and the command line both use it.
// Every unknown is a blocker; nothing here can approve or release anything by itself.
import type { MartyrRecord } from '../../types/archive.ts'
import { holdDuplicates, type Identity, type IdentityDecision } from '../../../scripts/historical-data/deduplication/index.ts'
import { matchKey } from '../../../scripts/historical-data/normalizers/bengali.ts'
import { canonical, digest } from './digest.ts'
import { drawSample, sampleSize } from './sampling.ts'
import {
  REASON_CODES, type BatchDecision, type Calibration, type Candidate, type Claim, type EvidenceBasis, type Manifest, type PublicField,
  REQUIRED_CHECKS, type HistoryEvent, type PopulationCohort, type ReasonCode, type ReleaseAuthorization, type ReviewMethod, type SamplingPolicy,
  type SourceQualification, type Stratum,
} from './types.ts'
import { historyBlockers } from './history.ts'

export const POLICY_VERSION = '2.1.0'
/** Proposed, not approved: the owner decides these. */
export const SAMPLING_DEFAULTS: SamplingPolicy = { version: 'sampling-proposal-1', targetRate: 0.02, alpha: 0.05 }
export const CALIBRATION_ROWS = 100
/** Releasing real records is switched off until the owner decides otherwise in a later change. */
export const RELEASE_ENABLED = false

const PUBLISHABLE_BASIS: EvidenceBasis[] = ['official_documented', 'institutional_documented', 'independently_corroborated']
const filled = (value: unknown) => typeof value === 'string' && value.trim() !== ''
/** A real calendar day: 2030-02-31 is refused rather than rolled over. */
export const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(Date.parse(value)).toISOString().startsWith(value)

/** Why this qualification cannot be relied on today. Empty means it can. */
export function qualificationProblems(source: SourceQualification | undefined, today: string): ReasonCode[] {
  if (!source) return ['SOURCE_UNQUALIFIED']
  const codes = new Set<ReasonCode>()
  if (![source.issuer, source.title, source.locatorScheme, source.scopeStatement, source.extractionVersion, source.reviewedBy].every(filled)
    || !/^[0-9a-f]{64}$/.test(source.documentSha256) || !/^https:\/\/[^\s"<>]+$/.test(source.url)
    || !isDay(source.documentDate) || !isDay(source.reviewedAt?.slice(0, 10) ?? '') || !isDay(source.expiresAt)
    || source.expiresAt < today || source.authenticity !== 'confirmed' || !source.categories?.length || !source.allowedFields?.length
    || !source.originGroups?.length || !PUBLISHABLE_BASIS.includes(source.evidenceBasis)) codes.add('SOURCE_UNQUALIFIED')
  if (source.permission?.status !== 'permitted' || !filled(source.permission.basis) || !filled(source.permission.evidenceRef)) codes.add('RIGHTS_UNKNOWN')
  if (source.privacyRisk !== 'low' || source.privacyCleared !== true) codes.add('PRIVACY_RISK')
  if (source.revokedAt !== null) codes.add('SOURCE_REVOKED')
  return [...codes]
}

/** Two sources corroborate each other only when neither draws on the other's origin. */
export function independent(a: SourceQualification, b: SourceQualification): boolean {
  if (a.sourceId === b.sourceId || a.documentSha256 === b.documentSha256) return false
  return !a.originGroups.some((group) => b.originGroups.includes(group))
}

export const claimOf = (candidate: Candidate, field: PublicField) => candidate.claims.find((claim) => claim.field === field && claim.value !== null)

export interface Context {
  sources: SourceQualification[]
  today: string
  /** Candidates already known to be held as duplicates. */
  duplicates: Set<string>
  /** Everyone else to compare with: published, staged and historical cohorts. */
  known?: Identity[]
  decisions?: IdentityDecision[]
}

export const identitiesOf = (records: { id: string; nameBn?: string | null; nameEn?: string | null; altNames?: string[] }[], cohort: string): Identity[] =>
  records.map((record) => ({ id: record.id, cohort, names: [record.nameBn, record.nameEn, ...record.altNames ?? []].filter((name): name is string => Boolean(name)) }))

/** Adds the holds found by comparing the proposed candidates with each other and with everyone known. */
function withDuplicates(candidates: Candidate[], context: Context): Context {
  const proposed = candidates.map((item) => {
    const row = claimOf(item, 'category')?.evidence[0]
    return { id: item.id, cohort: item.cohort, names: nameKeys(item), selfKey: item.registryKey, locator: row && `${row.documentSha256}|${row.locator}`, content: canonical(item.claims.map((claim) => [claim.field, claim.value])) }
  }).sort((a, b) => a.id < b.id ? -1 : 1)
  const { held, repeated } = holdDuplicates(proposed, context.known ?? [], context.decisions ?? [])
  // A row imported twice keeps its first copy (by identifier) and holds every later one.
  return { ...context, duplicates: new Set([...context.duplicates, ...held, ...repeated]) }
}

function sourcesFor(claim: Claim, context: Context) {
  return claim.evidence.map((locator) => ({ locator, source: context.sources.find((item) => item.sourceId === locator.sourceId && item.documentSha256 === locator.documentSha256) }))
}

const plain = (value: string) => value.normalize('NFC').replace(/[\s\u200c\u200d]+/g, ' ').trim()
const rowsOf = (claim: Claim | undefined) => new Set(claim?.evidence.map((item) => `${item.documentSha256}|${item.locator}`))

const BASIS_RANK: EvidenceBasis[] = ['institutional_documented', 'official_documented', 'independently_corroborated']

/** What supports one claim, judged from every source cited for it. */
function claimBasis(claim: Claim, context: Context): EvidenceBasis | null {
  const found = sourcesFor(claim, context).flatMap((item) => item.source ? [item.source] : [])
  const paired = found.some((a) => found.some((b) => independent(a, b)))
  if (paired && found.every((source) => source.evidenceBasis === 'independently_corroborated')) return 'independently_corroborated'
  if (found.some((source) => source.evidenceBasis === 'official_documented')) return 'official_documented'
  if (found.some((source) => source.evidenceBasis === 'institutional_documented')) return 'institutional_documented'
  return paired ? 'independently_corroborated' : null
}

/** The record's label is the weakest of what supports the name and what supports inclusion. */
export function recordBasis(candidate: Candidate, context: Context): EvidenceBasis | null {
  const claims = (['nameBn', 'nameEn', 'category'] as const).flatMap((field) => claimOf(candidate, field) ?? [])
  const found = claims.map((claim) => claimBasis(claim, context))
  if (!found.length || found.some((basis) => !basis)) return null
  return BASIS_RANK[Math.min(...found.map((basis) => BASIS_RANK.indexOf(basis!)))]
}

export function candidateCodes(candidate: Candidate, context: Context): ReasonCode[] {
  const codes = new Set<ReasonCode>(candidate.flags.filter((flag) => REASON_CODES.includes(flag)))
  // A code nobody recognises still holds the candidate.
  if (candidate.flags.some((flag) => !REASON_CODES.includes(flag))) codes.add('EXTRACTION_MISMATCH')
  const checks = candidate.checks
  if (candidate.extractionQA !== 'passed' || !checks || checks.failed.length || !REQUIRED_CHECKS.every((name) => checks.ran.includes(name))) codes.add('EXTRACTION_MISMATCH')
  if (candidate.riskClass !== 'low') codes.add('PRIVACY_RISK')
  if (context.duplicates.has(candidate.id)) codes.add('DUPLICATE_CANDIDATE')
  const names = (['nameBn', 'nameEn'] as const).flatMap((field) => claimOf(candidate, field) ?? [])
  const inclusion = claimOf(candidate, 'category')
  if (!names.length || !inclusion) codes.add('CORE_CLAIM_MISSING')
  if (new Set(candidate.claims.map((claim) => claim.field)).size !== candidate.claims.length) codes.add('FIELD_CONFLICT')
  // The name and the reason for inclusion must come from the same row, or nothing links them.
  if (inclusion && names.some((name) => ![...rowsOf(name)].some((row) => rowsOf(inclusion).has(row)))) codes.add('UNSUPPORTED_CLAIM')
  if (names.length && inclusion && !recordBasis(candidate, context)) codes.add('UNSUPPORTED_CLAIM')

  for (const claim of candidate.claims) {
    if (claim.value === null) continue
    if (!claim.evidence.length || !filled(claim.original)) { codes.add('UNSUPPORTED_CLAIM'); continue }
    if ((claim.field === 'nameBn' || claim.field === 'nameEn' || claim.field === 'district') && !plain(claim.original).includes(plain(claim.value))) codes.add('UNSUPPORTED_CLAIM')
    const found = sourcesFor(claim, context)
    for (const { locator, source } of found) {
      for (const code of qualificationProblems(source, context.today)) codes.add(code)
      if (!filled(locator.locator)) codes.add('UNSUPPORTED_CLAIM')
      if (source && source.extractionVersion !== candidate.parserVersion) codes.add('SOURCE_UNQUALIFIED')
      if (source && !source.allowedFields.includes(claim.field)) codes.add('OUT_OF_SCOPE')
      if (source && claim.field === 'category' && !source.categories.includes(claim.value as never)) codes.add('OUT_OF_SCOPE')
    }
    const corroborated = found.filter((item) => item.source?.evidenceBasis === 'independently_corroborated')
    if (corroborated.length && !found.some((a) => found.some((b) => a.source && b.source && independent(a.source, b.source)))) codes.add('UNSUPPORTED_CLAIM')
    if ((claim.field === 'birthDate' || claim.field === 'deathDate') && (claim.precision !== 'exact' || !isDay(claim.value))) codes.add('UNSUPPORTED_CLAIM')
  }
  return [...codes].sort()
}

/** Text from a source is data: control and direction characters and angle brackets never pass. Bengali joiners stay. */
export const clean = (value: string) => value.normalize('NFC').replace(/[\p{Cc}\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069<>]/gu, ' ').replace(/\s+/g, ' ').trim()

const BASIS_WORDS: Partial<Record<EvidenceBasis, string>> = {
  official_documented: 'Officially documented', institutional_documented: 'Institutionally documented', independently_corroborated: 'Corroborated by independent sources',
}
export const basisLabel = (basis: EvidenceBasis | undefined) => (basis && BASIS_WORDS[basis]) ?? 'Documented'

export const reviewStatement = (method: ReviewMethod) => `${method === 'human_batch_sample'
  ? 'This record was one of a sample from its batch that a person compared with the source.'
  : 'This record was checked automatically and was not individually compared with the source by a person; a sample of its batch was.'} It has not been independently verified.`

export const newId = async (candidate: Candidate) => `GNC2-${(await digest({ cohort: candidate.cohort, id: candidate.id })).slice(0, 12)}`

/** Allowlist projection: only supported core fields, the citation, and plain labels. */
export async function projectPublic(candidate: Candidate, context: Context, method: 'human_batch_sample' | 'unsampled_batch_member'): Promise<MartyrRecord> {
  const codes = candidateCodes(candidate, context)
  if (codes.length) throw new Error(`A held candidate cannot be projected: ${codes.join(', ')}`)
  const value = (field: PublicField) => clean(claimOf(candidate, field)?.value ?? '')
  const id = await newId(candidate)
  // The source for inclusion is cited first and named in the description.
  const used = [...candidate.claims].sort((a) => a.field === 'category' ? -1 : 1).flatMap((claim) => claim.value === null ? [] : sourcesFor(claim, context))
  const cited = [...new Map(used.map((item) => [`${item.locator.sourceId}|${item.locator.locator}`, item])).values()]
  const basis = recordBasis(candidate, context)!
  const category = value('category') as MartyrRecord['categories'] extends (infer C)[] | undefined ? C : never
  return {
    id, eventId: 'bangladesh-1971', nameEn: value('nameEn'), nameBn: value('nameBn'), district: value('district'), upazila: '',
    birthDate: value('birthDate') || undefined, deathDate: value('deathDate') || undefined, categories: [category],
    incidentDescription: `Listed in ${clean(cited[0].source!.title)}, in connection with the Bangladesh Liberation War of 1971. ${clean(cited[0].source!.scopeStatement)}`,
    verificationStatus: 'DOCUMENTED', evidenceBasis: basis, reviewMethod: method, verificationNote: reviewStatement(method),
    evidenceSources: cited.map(({ source, locator }, index) => ({
      id: `${id}-s${index + 1}`, martyrId: id, title: clean(source!.title), sourceOrganization: clean(source!.issuer), sourceType: source!.sourceType,
      url: source!.url, citationText: clean(locator.locator), accessedOn: source!.reviewedAt.slice(0, 10),
    })),
    auditLogs: [], createdAt: '',
  }
}

export const claimsDigest = (claims: Claim[]) => digest(claims)

const contentDigest = (candidate: Candidate) => digest(candidate.claims.filter((claim) => claim.value !== null)
  .map((claim) => [claim.field, claim.value, claim.evidence.map((item) => [item.documentSha256, item.locator])]).sort())

const stratumKey = (item: { documentSha256: string; layout: string; parserVersion: string }) => `${item.documentSha256}|${item.layout}|${item.parserVersion}`

/** Candidates whose claims changed after the extraction checks ran are no longer checked. */
async function voidStaleChecks(candidates: Candidate[]): Promise<Candidate[]> {
  return Promise.all(candidates.map(async (item) => item.checks && item.checks.claimsDigest !== await claimsDigest(item.claims) ? { ...item, checks: undefined } : item))
}

/** Freezes the roster before anyone chooses a seed. Candidates with any code are listed, not included. */
export async function buildManifest(input: {
  cohort: string; candidates: Candidate[]; context: Context; calibrations: Calibration[]; createdAt: string; sampling?: SamplingPolicy; population?: PopulationCohort[]
}): Promise<Manifest> {
  const { calibrations } = input
  const candidates = await voidStaleChecks(input.candidates)
  const context = withDuplicates(candidates, input.context)
  if (new Set(candidates.map((item) => item.id)).size !== candidates.length) throw new Error('The cohort repeats a candidate identifier.')
  const synthetic = candidates.some((item) => item.synthetic)
  if (candidates.some((item) => item.synthetic !== synthetic)) throw new Error('Synthetic and genuine candidates cannot share a cohort.')
  const ordered = [...candidates].sort((a, b) => a.id < b.id ? -1 : 1)
  const held = ordered.map((item) => ({ id: item.id, codes: candidateCodes(item, context) })).filter((item) => item.codes.length)
  const eligible = ordered.filter((item) => !held.some((entry) => entry.id === item.id))
  const entries = await Promise.all(eligible.map(async (item) => ({
    id: item.id, layout: item.layout, parserVersion: item.parserVersion, documentSha256: claimOf(item, 'category')!.evidence[0].documentSha256,
    edgeCase: item.edgeCase, content: await contentDigest(item), digest: await digest(item),
    projectionDigest: await digest(await projectPublic(item, context, 'unsampled_batch_member')),
  })))
  const policy = input.sampling ?? SAMPLING_DEFAULTS
  const keys = [...new Set(entries.map(stratumKey))].sort()
  // Alpha is shared between strata, so the stated confidence covers all of them together.
  const strata: Stratum[] = keys.map((key) => {
    const population = entries.filter((item) => stratumKey(item) === key).length
    const share = policy.alpha / keys.length
    return { key, population, defectTarget: policy.targetRate, alpha: share, size: sampleSize(population, policy.targetRate, share) }
  })
  return {
    schema: 'genocyclopedia.v2-manifest', version: 1, policyVersion: POLICY_VERSION, cohort: input.cohort, synthetic, createdAt: input.createdAt,
    sources: await Promise.all(context.sources.map(async (source) => ({ sourceId: source.sourceId, documentSha256: source.documentSha256, digest: await digest(source) }))),
    candidates: entries, population: input.population ?? [], exceptions: held, calibrations,
    sampling: { algorithm: 'sha256-rank-v1', policyVersion: policy.version, ownerApproved: false, targetRate: policy.targetRate, alpha: policy.alpha, strata },
  }
}

/** Edge cases are all reviewed, and separately a random sample is drawn from the whole roster. */
export async function requiredReview(manifest: Manifest, seed: string) {
  const manifestDigest = await digest(manifest)
  const random: string[] = []
  for (const stratum of manifest.sampling.strata) {
    random.push(...await drawSample(manifest.candidates.filter((item) => stratumKey(item) === stratum.key).map((item) => item.id), stratum.size, seed, manifestDigest))
  }
  return { random: random.sort(), targeted: manifest.candidates.filter((item) => item.edgeCase).map((item) => item.id) }
}

export type BatchState = 'held' | 'sample_pending' | 'sample_failed' | 'eligible_for_batch_approval' | 'approved_pending_release'

/** Compares a decision with the manifest rebuilt from today's inputs, so any change voids it. */
export async function batchStatus(manifest: Manifest, current: Manifest, decision: BatchDecision | null, today: string, history: HistoryEvent[][] = []): Promise<{ state: BatchState; blockers: string[] }> {
  const blockers: string[] = []
  const manifestDigest = await digest(manifest)
  const same = (a: Manifest, b: Manifest) => canonical({ ...a, createdAt: '' }) === canonical({ ...b, createdAt: '' })
  if (!same(manifest, current) || manifest.policyVersion !== POLICY_VERSION) blockers.push('MANIFEST_STALE')
  if (!manifest.candidates.length) blockers.push('NO_ELIGIBLE_CANDIDATES')
  // A genuine batch cannot proceed unless it was compared with everyone who could be compared.
  if (!manifest.synthetic && (['published', 'staged', 'registry'] as const).some((cohort) => !manifest.population.some((item) => item.cohort === cohort && item.status === 'included'))) blockers.push('POPULATION_INCOMPLETE')
  for (const stratum of manifest.sampling.strata) {
    const calibrated = manifest.calibrations.some((item) => stratumKey(item) === stratum.key
      && item.rows >= CALIBRATION_ROWS && item.criticalErrors === 0 && item.uncorrectedErrors === 0 && filled(item.approvedBy) && filled(item.approvedAt))
    if (!calibrated) blockers.push('CALIBRATION_MISSING')
    if (stratum.size !== sampleSize(stratum.population, stratum.defectTarget, stratum.alpha)) blockers.push('SAMPLE_INSUFFICIENT')
  }
  if (blockers.length) return { state: 'held', blockers: [...new Set(blockers)] }
  const recorded = await historyBlockers(manifest, history, decision?.seeds[0])
  if (recorded.length) return { state: recorded.includes('FAILED_AUDIT_ON_RECORD') ? 'sample_failed' : 'held', blockers: recorded }
  if (!decision) return { state: 'sample_pending', blockers: ['SAMPLE_PENDING'] }
  if (decision.manifestDigest !== manifestDigest) return { state: 'held', blockers: ['DECISION_FOR_ANOTHER_MANIFEST'] }
  if (new Set(decision.seeds).size !== 1) return { state: 'held', blockers: ['SAMPLE_REDRAWN'] }
  const required = await requiredReview(manifest, decision.seeds[0])
  if (canonical([...decision.sampleIds].sort()) !== canonical(required.random)) return { state: 'held', blockers: ['SAMPLE_SUBSTITUTED'] }
  // One failure of any size stops the whole cohort until it is fixed and audited again.
  if (decision.audit.some((item) => item.result !== 'pass')) return { state: 'sample_failed', blockers: ['AUDIT_FAILED'] }
  const passed = new Set(decision.audit.map((item) => item.id))
  if ([...required.random, ...required.targeted].some((id) => !passed.has(id))) return { state: 'sample_pending', blockers: ['SAMPLE_PENDING'] }
  const approval = decision.approval
  if (!approval) return { state: 'eligible_for_batch_approval', blockers: ['APPROVAL_MISSING'] }
  if (approval.authority !== 'owner' || !filled(approval.by) || !filled(approval.at) || !isDay(approval.expiresAt) || approval.expiresAt < today) return { state: 'eligible_for_batch_approval', blockers: ['APPROVAL_EXPIRED_OR_INVALID'] }
  return { state: 'approved_pending_release', blockers: ['RELEASE_NOT_AUTHORIZED'] }
}

/** The records a release would add. Throws unless every condition holds; it writes nothing. */
export async function releasePlan(input: {
  manifest: Manifest; candidates: Candidate[]; context: Context; calibrations: Calibration[]; decision: BatchDecision; authorization: ReleaseAuthorization | null; published: MartyrRecord[]
  history: HistoryEvent[][]
}): Promise<MartyrRecord[]> {
  const { manifest, decision, authorization, published } = input
  // An identifier that is already public is refused outright, never overwritten or skipped.
  const taken = new Set(published.map((record) => record.id))
  for (const entry of manifest.candidates) {
    const candidate = input.candidates.find((item) => item.id === entry.id)
    if (candidate && taken.has(await newId(candidate))) throw new Error('Not releasable: DUPLICATE_CANDIDATE (identifier already used)')
  }
  // What is public now is always compared, whatever the caller supplied.
  const context = withDuplicates(input.candidates, { ...input.context, known: [...input.context.known ?? [], ...identitiesOf(published, 'published')] })
  const current = await buildManifest({ cohort: manifest.cohort, candidates: input.candidates, context: { ...input.context, known: context.known }, calibrations: input.calibrations, createdAt: manifest.createdAt, population: manifest.population, sampling: { version: manifest.sampling.policyVersion, targetRate: manifest.sampling.targetRate, alpha: manifest.sampling.alpha } })
  const status = await batchStatus(manifest, current, decision, context.today, input.history)
  if (status.state !== 'approved_pending_release') throw new Error(`Not releasable: ${status.blockers.join(', ')}`)
  if (!authorization || authorization.authority !== 'owner' || !filled(authorization.by) || !filled(authorization.authorizedAt)
    || authorization.manifestDigest !== await digest(manifest) || authorization.decisionDigest !== await digest(decision)) throw new Error('Not releasable: RELEASE_NOT_AUTHORIZED')
  if (!manifest.synthetic && !RELEASE_ENABLED) throw new Error('Not releasable: release of genuine records is disabled.')
  const sampled = new Set(decision.audit.map((item) => item.id))
  const records = await Promise.all(manifest.candidates.map((entry) => projectPublic(input.candidates.find((item) => item.id === entry.id)!, context, sampled.has(entry.id) ? 'human_batch_sample' : 'unsampled_batch_member')))
  if (new Set(records.map((record) => record.id)).size !== records.length) throw new Error('Not releasable: DUPLICATE_CANDIDATE (identifier repeated)')
  return records.map((record) => ({ ...record, createdAt: authorization.authorizedAt }))
}

/** Published records whose citation points at a revoked source. Lists them for review; deletes nothing. */
export const affectedByRevocation = (published: MartyrRecord[], source: SourceQualification) =>
  published.filter((record) => record.evidenceSources.some((item) => item.url === source.url)).map((record) => record.id)

/** A blank form for the owner. Every answer starts as unknown, so it blocks. */
export const blankQualification = (sourceId: string): SourceQualification => ({
  sourceId, qualificationVersion: 1, documentSha256: '', issuer: '', documentDate: '', title: '', url: '', sourceType: 'OTHER', evidenceBasis: 'unknown',
  locatorScheme: '', allowedFields: [], categories: [], scopeStatement: '', permission: { status: 'unknown', basis: '', evidenceRef: '' }, authenticity: 'unknown',
  privacyRisk: 'unknown', privacyCleared: false, limitations: [], originGroups: [], extractionVersion: '', reviewedBy: '', reviewedAt: '', expiresAt: '', revokedAt: null,
})

export const nameKeys = (candidate: Candidate) => [claimOf(candidate, 'nameBn')?.value, claimOf(candidate, 'nameEn')?.value, ...candidate.aliases]
  .map((name) => matchKey(name ?? null).replace(/ /g, '')).filter(Boolean)

/** What the owner would have to decide to suspend or withdraw a record. A plan only: nothing is changed. */
export function correctionPlan(published: MartyrRecord[], id: string, action: 'suspended' | 'withdrawn', reason: ReasonCode) {
  if (!published.some((record) => record.id === id)) throw new Error('No published record has this identifier.')
  return {
    simulated: true as const, id, action, reason, requires: 'a separate written instruction from the owner',
    cannotUndo: 'copies already made elsewhere, and public Git history',
  }
}
