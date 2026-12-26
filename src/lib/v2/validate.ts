// Strict reading of files a person may have edited. A malformed file is refused whole; a well-formed
// row that is not supported is held by the policy instead. Messages give positions, never values.
import type { IdentityDecision } from '../../../scripts/historical-data/deduplication/index.ts'
import { isDay } from './policy.ts'
import { PUBLIC_FIELDS, REASON_CODES, type Calibration, type Candidate, type SamplingPolicy, type SourceQualification } from './types.ts'

export interface BatchInput {
  cohort: string
  today: string
  createdAt: string
  candidates: Candidate[]
  sources: SourceQualification[]
  calibrations: Calibration[]
  /** Identifiers already known to be held as duplicates. */
  duplicates: string[]
  /** The owner's and the automated same/different decisions. Only the owner's "distinct" releases a hold. */
  decisions?: IdentityDecision[]
  sampling?: SamplingPolicy
}

type Check = (value: unknown, at: string) => void
const fail = (at: string, need: string): never => { throw new Error(`Invalid batch input at ${at}: ${need}.`) }

export const isTimestamp = (value: unknown) => typeof value === 'string'
  && /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(value) && isDay(value.slice(0, 10))

const text: Check = (value, at) => { if (typeof value !== 'string') fail(at, 'text expected') }
const name: Check = (value, at) => { if (typeof value !== 'string' || !value.trim()) fail(at, 'non-empty text expected') }
const flag: Check = (value, at) => { if (typeof value !== 'boolean') fail(at, 'true or false expected') }
const day: Check = (value, at) => { if (typeof value !== 'string' || !isDay(value)) fail(at, 'a real date, YYYY-MM-DD, expected') }
const time: Check = (value, at) => { if (!isTimestamp(value)) fail(at, 'a timestamp with a time zone expected') }
const sha: Check = (value, at) => { if (typeof value !== 'string' || !/^[0-9a-f]{64}$/.test(value)) fail(at, 'a SHA-256 expected') }
const count: Check = (value, at) => { if (!Number.isInteger(value) || (value as number) < 0) fail(at, 'a whole number, zero or more, expected') }
const between = (low: number, high: number): Check => (value, at) => { if (typeof value !== 'number' || !(value > low && value <= high)) fail(at, `a number above ${low} and at most ${high} expected`) }
const oneOf = (...allowed: unknown[]): Check => (value, at) => { if (!allowed.includes(value)) fail(at, 'an allowed value expected') }
const blankOr = (check: Check): Check => (value, at) => { if (value !== '') check(value, at) }
const nullOr = (check: Check): Check => (value, at) => { if (value !== null) check(value, at) }
const list = (check: Check): Check => (value, at) => { if (!Array.isArray(value)) fail(at, 'a list expected'); else value.forEach((item, index) => check(item, `${at}[${index}]`)) }

/** Exactly these keys; a key ending in "?" may be absent. */
const object = (shape: Record<string, Check>): Check => (value, at) => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) fail(at, 'an object expected')
  const item = value as Record<string, unknown>
  const known = Object.keys(shape).map((key) => key.replace('?', ''))
  if (Object.keys(item).some((key) => !known.includes(key))) fail(at, 'no unknown fields expected')
  for (const [key, check] of Object.entries(shape)) {
    const field = key.replace('?', '')
    if (item[field] === undefined && key.endsWith('?')) continue
    check(item[field], `${at}.${field}`)
  }
}

const CATEGORIES = ['CIVILIAN_GENOCIDE_VICTIM', 'FREEDOM_FIGHTER', 'MARTYRED_INTELLECTUAL', 'OTHER_WARTIME', 'UNCERTAIN']
const field = oneOf(...PUBLIC_FIELDS)
const locator = object({ sourceId: name, documentSha256: sha, locator: name })
const claim = object({ field, value: nullOr(name), original: text, precision: oneOf('exact', 'partial', 'none'), role: oneOf('identity', 'inclusion', 'optional'), evidence: list(locator) })
const candidate = object({
  id: name, cohort: name, synthetic: flag, claims: list(claim), aliases: list(text), layout: name, parserVersion: name,
  extractionQA: oneOf('pending', 'passed', 'failed'), riskClass: oneOf('low', 'elevated', 'high', 'unknown'), flags: list(oneOf(...REASON_CODES)), edgeCase: flag,
  'checks?': object({ ran: list(name), failed: list(name), documentSha256: sha, claimsDigest: sha }), 'registryKey?': name,
})
// A draft qualification may leave answers blank, which blocks; what is filled in must be well formed.
const source = object({
  sourceId: name, qualificationVersion: count, documentSha256: blankOr(sha), issuer: text, documentDate: blankOr(day), title: text, url: text,
  sourceType: oneOf('ARCHIVE', 'GOVERNMENT', 'NEWS', 'ORAL_HISTORY', 'BOOK', 'ENCYCLOPEDIA', 'OTHER'),
  evidenceBasis: oneOf('official_documented', 'institutional_documented', 'independently_corroborated', 'reported', 'disputed', 'unknown'),
  locatorScheme: text, allowedFields: list(field), categories: list(oneOf(...CATEGORIES)), scopeStatement: text,
  permission: object({ status: oneOf('permitted', 'unverified', 'permission_required', 'prohibited', 'unknown'), basis: text, evidenceRef: text }),
  authenticity: oneOf('confirmed', 'unknown'), privacyRisk: oneOf('low', 'elevated', 'high', 'unknown'), privacyCleared: flag, limitations: list(text),
  originGroups: list(name), extractionVersion: text, reviewedBy: text, reviewedAt: blankOr(day), expiresAt: blankOr(day), revokedAt: nullOr(day),
})
const calibration = object({ sourceId: name, documentSha256: sha, layout: name, parserVersion: name, rows: count, criticalErrors: count, uncorrectedErrors: count, approvedBy: name, approvedAt: day })
const batch = object({
  cohort: name, today: day, createdAt: time, candidates: list(candidate), sources: list(source), calibrations: list(calibration), duplicates: list(name),
  'decisions?': list(object({ a: name, b: name, decision: oneOf('same', 'distinct'), by: oneOf('owner', 'automated') })),
  'sampling?': object({ version: name, targetRate: between(0, 0.1), alpha: between(0, 0.2) }),
})

export function parseBatchInput(value: unknown): BatchInput {
  batch(value, 'batch')
  const input = value as BatchInput
  const unique = (keys: string[], at: string) => { if (new Set(keys).size !== keys.length) fail(at, 'no repeated entries expected') }
  unique(input.candidates.map((item) => item.id), 'batch.candidates')
  unique(input.sources.map((item) => `${item.sourceId}|${item.documentSha256}`), 'batch.sources')
  unique(input.calibrations.map((item) => `${item.documentSha256}|${item.layout}|${item.parserVersion}`), 'batch.calibrations')
  input.candidates.forEach((item, index) => item.claims.forEach((entry, position) => {
    const at = `batch.candidates[${index}].claims[${position}]`
    if (entry.value === null && entry.precision !== 'none') fail(at, 'precision "none" for a missing value expected')
    if (entry.value !== null && entry.field === 'category' && !CATEGORIES.includes(entry.value)) fail(at, 'a known category expected')
    if (entry.value !== null && (entry.field === 'birthDate' || entry.field === 'deathDate') && entry.precision === 'exact' && !isDay(entry.value)) fail(at, 'a real date for an exact date claim expected')
  }))
  return input
}
