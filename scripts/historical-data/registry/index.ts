// Builds one master registry of individuals from several source datasets.
// Nothing is deleted: every source entry is kept and linked to the individual it supports.
// Only reviewed decisions merge entries, so removing a decision and rebuilding reverses a merge.
import { createHash } from 'node:crypto'
import type { MartyrRecord } from '../../../src/types/archive.ts'
import type { PilotDataset, PilotEntry, RegistryCandidate, RegistryIdentity } from '../../../src/types/pilot.ts'
import { toAppRecords } from '../exporters/index.ts'
import type { HistoricalRecord } from '../lib/types.ts'
import { matchKey } from '../normalizers/bengali.ts'
import type { OwnerReview } from '../../../src/lib/ownerReview.ts'
import { toBengaliDistrict } from './districts.ts'

export type CandidateClass = 'confirmed' | 'owner_provisional' | 'probable' | 'possible' | 'distinct' | 'insufficient'
export interface RegistryDecision { a: string; b: string; class: CandidateClass; confidence: 'high' | 'medium' | 'low'; evidence: string; reasoning: string }

const MERGING = new Set<CandidateClass>(['confirmed', 'owner_provisional'])

/** One entry of one source, in the shape the comparison needs. */
export interface SourceItem {
  key: string
  dataset: 'gazette' | 'app'
  label: string
  gazette?: HistoricalRecord
  app?: MartyrRecord
}

export const gazetteNumber = (record: HistoricalRecord) => Number(record.evidence[0].locator.match(/(\d+)\D*$/)?.[1])

export function sourceItems(gazette: HistoricalRecord[], app: MartyrRecord[]): SourceItem[] {
  return [
    ...gazette.map((record) => ({ key: `gazette:${gazetteNumber(record)}`, dataset: 'gazette' as const, label: `Gazette entry ${gazetteNumber(record)}`, gazette: record })),
    // Demo samples are invented placeholders and never enter the registry.
    ...app.filter((record) => !record.id.startsWith('sample-')).map((record) => ({ key: `app:${record.id}`, dataset: 'app' as const, label: `Draft ${record.id}`, app: record })),
  ]
}

const nameOf = (item: SourceItem) => item.gazette?.nameBn ?? item.app?.nameBn ?? ''
const INITIALS = new Set('আ অ ন ম এ এন এম কে খ এইচ বি সি ডি জি আর এস পি টি এল জে ইউ ক'.split(' '))

/** Comparison key only: drops titles, gallantry awards, brackets and punctuation. */
export function nameKey(name: string): string {
  return matchKey(name.replace(/\([^)]*\)/g, ' ').replace(/\./g, ' '))
    .replace(/আবদু/g, 'আব্দু')
    .split(' ')
    .filter((word) => !['বির', 'বিরশ্রেষ্ঠ', 'প্রতিক', 'উত্তম', 'বিক্রম'].includes(word))
    .join(' ')
}

function distance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i]
    for (let j = 1; j <= b.length; j += 1) current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    previous = current
  }
  return previous[b.length]
}

const near = (a: string, b: string, shortest: number) => {
  const length = Math.min(a.length, b.length)
  return a === b || (length >= shortest && distance(a, b) <= (length >= 10 ? 2 : 1))
}

/** Why two names should be looked at together, or null. Matching names never merge on their own. */
export function nameSignal(a: string, b: string): string | null {
  const x = nameKey(a)
  const y = nameKey(b)
  if (!x || !y) return null
  if (x.replace(/ /g, '') === y.replace(/ /g, '')) return 'same name after normalization'
  if (near(x.replace(/ /g, ''), y.replace(/ /g, ''), 6)) return 'similar spelling'
  const [short, long] = [x.split(' '), y.split(' ')].sort((left, right) => left.length - right.length)
  if (short.length >= 2 && short.every((word) => long.includes(word))) return 'one name is contained in the other'
  const bare = (key: string) => key.split(' ').filter((word) => !INITIALS.has(word)).join('')
  if (bare(x).length >= 5 && bare(y).length >= 5 && near(bare(x), bare(y), 6)) return 'same name apart from initials'
  return null
}

const differs = (a?: string | null, b?: string | null) => Boolean(a && b && matchKey(a) !== matchKey(b))
const pairKey = (a: string, b: string) => [a, b].sort().join('|')

export function findCandidates(items: SourceItem[], decisions: RegistryDecision[]): RegistryCandidate[] {
  const byPair = new Map(decisions.map((decision) => [pairKey(decision.a, decision.b), decision]))
  const known = new Set(items.map((item) => item.key))
  for (const { a, b } of decisions) if (!known.has(a) || !known.has(b)) throw new Error(`A decision names an unknown source entry: ${a} / ${b}.`)
  const candidates: RegistryCandidate[] = []
  items.forEach((a, index) => {
    for (const b of items.slice(index + 1)) {
      const made = byPair.get(pairKey(a.key, b.key))
      const signal = nameSignal(nameOf(a), nameOf(b))
      if (!signal && !made) continue
      const [left, right] = [a.gazette, b.gazette]
      const fixed = made
        ?? (differs(left?.fatherName, right?.fatherName) && differs(left?.district, right?.district)
          ? { class: 'distinct' as const, confidence: 'high' as const, evidence: 'The source gives a different father and a different district for each.', reasoning: 'Two independent identity fields conflict.' }
          : { class: 'insufficient' as const, confidence: 'low' as const, evidence: 'Only the names have been compared.', reasoning: 'No reviewed decision yet, so both are kept.' })
      candidates.push({ a: a.key, b: b.key, signal: signal ?? 'reviewed pair', class: fixed.class, confidence: fixed.confidence, evidence: fixed.evidence, reasoning: fixed.reasoning })
    }
  })
  return candidates
}

export const identityId = (key: string) => `GNC-${createHash('sha256').update(key).digest('hex').slice(0, 10)}`

const unknownPlace = /^(not |unknown)/i
const known = (value?: string | null) => value && !unknownPlace.test(value) ? value : ''
const unique = (values: (string | null | undefined)[]) => [...new Set(values.filter((value): value is string => Boolean(value)))]

export interface Registry {
  identities: RegistryIdentity[]
  records: MartyrRecord[]
  entries: PilotEntry[]
  candidates: RegistryCandidate[]
}

/** Lays the owner's review over the recorded decisions and the source entries. */
export function applyOwnerReview(review: OwnerReview, items: { key: string }[], decisions: RegistryDecision[]) {
  const known = new Set(items.map((item) => item.key))
  const verdicts = Object.values(review.pairs).filter(({ a, b }) => known.has(a) && known.has(b))
  const replaced = new Set(verdicts.map(({ a, b }) => pairKey(a, b)))
  const own = verdicts.map(({ a, b, verdict }): RegistryDecision => {
    const earlier = decisions.find((decision) => pairKey(decision.a, decision.b) === pairKey(a, b))
    return {
      // The earlier order decides which entry's fields the individual keeps.
      a: earlier?.a ?? a, b: earlier?.b ?? b,
      class: verdict === 'same' ? 'owner_provisional' : verdict === 'distinct' ? 'distinct' : 'possible',
      confidence: verdict === 'unsure' ? 'low' : 'medium',
      evidence: earlier?.evidence ?? 'Compared by the archive owner.',
      reasoning: `The archive owner’s verdict: ${verdict}. No independent source is implied.`,
    }
  })
  const checked = new Set(Object.entries(review.checks).filter(([, check]) => check.status === 'matches').map(([key]) => key))
  return { decisions: [...decisions.filter((decision) => !replaced.has(pairKey(decision.a, decision.b))), ...own], checked }
}

export function buildRegistry(input: {
  checked?: Set<string>
  gazette: HistoricalRecord[]
  app: MartyrRecord[]
  decisions: RegistryDecision[]
  generatedAt: string
}): Registry {
  const items = sourceItems(input.gazette, input.app)
  if (new Set(items.map((item) => item.key)).size !== items.length) throw new Error('Two source entries share a key.')
  const candidates = findCandidates(items, input.decisions)

  const parent = new Map(items.map((item) => [item.key, item.key]))
  const root = (key: string): string => parent.get(key) === key ? key : root(parent.get(key)!)
  const merging = input.decisions.filter((decision) => MERGING.has(decision.class))
  // "a" is the entry whose fields the individual keeps, so it stays the root.
  for (const { a, b } of merging) if (root(a) !== root(b)) parent.set(root(b), root(a))
  for (const candidate of candidates) {
    if (!MERGING.has(candidate.class) && root(candidate.a) === root(candidate.b)) {
      throw new Error(`Decisions conflict: ${candidate.a} and ${candidate.b} are merged indirectly but recorded as ${candidate.class}.`)
    }
  }

  const groups = new Map<string, SourceItem[]>()
  for (const item of items) {
    const key = root(item.key)
    groups.set(key, key === item.key ? [item, ...groups.get(key) ?? []] : [...groups.get(key) ?? [], item])
  }

  const identities: RegistryIdentity[] = []
  const records: MartyrRecord[] = []
  const entries: PilotEntry[] = []
  for (const [primaryKey, group] of groups) {
    const primary = group.find((item) => item.key === primaryKey)!
    const members = [primary, ...group.filter((item) => item !== primary)]
    const id = identityId(primaryKey)
    const gazette = members.flatMap((item) => item.gazette ?? [])
    const app = members.flatMap((item) => item.app ?? [])
    const nameBn = nameOf(primary)
    const first = <T>(values: (T | null | undefined)[]) => values.find(Boolean) ?? undefined
    const fatherName = first([...gazette.map((r) => r.fatherName), ...app.map((r) => r.fatherName)])
    const motherName = first([...gazette.map((r) => r.motherName), ...app.map((r) => r.motherName)])
    // Only the gazette prints an address. The drafts name a place connected with the death.
    const address = gazette.length ? { village: first(gazette.map((r) => r.village)) ?? null, upazila: first(gazette.map((r) => r.upazila)) ?? null, district: first(gazette.map((r) => r.district)) ?? null } : null
    const reportedPlaces = app.map((r) => [known(r.village), known(r.upazila), known(r.district)].filter(Boolean).join(', ')).filter(Boolean)
    const categories = gazette.length ? [...new Set(gazette.flatMap((r) => r.categories))] : ['UNCERTAIN' as const]
    const alternativeSpellings = unique(members.map(nameOf)).filter((name) => name !== nameBn)
    const status = app.some((r) => r.verificationStatus === 'DISPUTED') ? 'DISPUTED' : 'PENDING'
    const history = input.decisions.filter((d) => MERGING.has(d.class) && root(d.a) === primaryKey)
    const open = candidates.filter((c) => !MERGING.has(c.class) && c.class !== 'distinct' && (root(c.a) === primaryKey || root(c.b) === primaryKey))
    const conflicts = (['fatherName', 'motherName', 'district', 'upazila', 'village'] as const).flatMap((field) => {
      const values = unique(gazette.map((r) => r[field]))
      return values.length > 1 ? [`${field}: ${values.join(' / ')}`] : []
    })
    const english = first(app.map((r) => r.nameEn)) ?? first(gazette.map((r) => r.nameEn)) ?? null

    identities.push({
      id, nameBn, searchNameBn: nameKey(nameBn), nameEn: english, alternativeSpellings,
      fatherName: fatherName ?? null, motherName: motherName ?? null, address, reportedPlaces, categories,
      sourceKeys: members.map((item) => item.key), verificationStatus: status, humanVerified: false,
      duplicateHistory: history, openCandidates: open.map((c) => ({ with: root(c.a) === primaryKey ? c.b : c.a, class: c.class })), conflicts,
    })

    const gazetteRecords = toAppRecords(gazette, input.generatedAt)
    const evidence = [
      ...gazetteRecords.flatMap((r) => r.evidenceSources),
      ...app.flatMap((r) => r.evidenceSources.map((source) => ({ ...source, sourceType: /banglapedia/i.test(source.sourceOrganization) ? 'ENCYCLOPEDIA' as const : source.sourceType, url: source.url ?? source.citationText.match(/https?:\/\/\S+/)?.[0] }))),
    ].map((source, index) => ({ ...source, id: `${id}-source-${index + 1}`, martyrId: id }))
    const district = address?.district ?? toBengaliDistrict(known(app[0]?.district))
    records.push({
      id, eventId: 'bangladesh-1971', nameEn: english ?? '', nameBn,
      altNames: alternativeSpellings,
      placeKind: address ? 'address' : 'reported',
      fatherName, motherName,
      occupation: first(gazette.map((r) => r.original['পেশা']?.replace(/\s+/g, ' '))),
      district: district ?? '',
      upazila: (address ? address.upazila : known(app[0]?.upazila)) ?? '',
      village: (address ? address.village : known(app[0]?.village)) || undefined,
      incidentDate: first(app.map((r) => r.incidentDate)),
      incidentDescription: app.map((r) => r.incidentDescription).join(' '),
      categories, verificationStatus: status, evidenceSources: evidence,
      auditLogs: [
        { id: `${id}-audit`, martyrId: id, action: 'Added to the master registry', actorLabel: 'Automated consolidation', detail: 'Not verified by a person.', createdAt: input.generatedAt },
        ...history.map((d, index) => ({ id: `${id}-merge-${index + 1}`, martyrId: id, action: d.class === 'owner_provisional' ? 'Merged on the owner’s provisional decision' : 'Merged by the consolidation rule', actorLabel: d.class === 'owner_provisional' ? 'Archive owner' : 'Automated consolidation', detail: `${d.a} + ${d.b}. ${d.reasoning} Not independently verified.`, createdAt: input.generatedAt })),
      ],
      createdAt: input.generatedAt,
    })

    for (const item of members) entries.push({ ...toEntry(item, id), ...input.checked?.has(item.key) && { humanChecked: true } })
  }
  return { identities, records, entries, candidates }
}

const ENCODED = ' (as encoded in the file)'

function toEntry(item: SourceItem, identity: string): PilotEntry {
  const gazette = item.gazette
  if (gazette) return {
    key: item.key, label: item.label, dataset: 'gazette', entryNumber: gazetteNumber(gazette), identityId: identity,
    page: gazette.evidence[0].page, nameBn: gazette.nameBn, fatherName: gazette.fatherName, motherName: gazette.motherName,
    village: gazette.village, upazila: gazette.upazila, district: gazette.district,
    cells: Object.entries(gazette.original).filter(([heading]) => !heading.endsWith(ENCODED)).map(([heading, text]) => ({ heading, text, encoded: gazette.original[heading + ENCODED] })),
    humanChecked: gazette.review.extractionChecked,
  }
  const record = item.app!
  const cells: [string, string | undefined][] = [
    ['Bengali name', record.nameBn], ['English name', record.nameEn], ['District', record.district], ['Upazila', record.upazila],
    ['Place', record.village], ['Incident date', record.incidentDate], ['Summary written by an earlier AI session', record.incidentDescription],
    ['Status in the draft', record.verificationStatus], ...record.evidenceSources.map((source, index): [string, string] => [`Citation ${index + 1}: ${source.sourceOrganization}`, source.citationText]),
  ]
  return {
    key: item.key, label: item.label, dataset: 'app', entryNumber: null, identityId: identity, page: null,
    nameBn: record.nameBn, fatherName: record.fatherName ?? null, motherName: record.motherName ?? null,
    village: record.village ?? null, upazila: record.upazila || null, district: record.district || null,
    cells: cells.map(([heading, text]) => ({ heading, text: text ?? '' })), humanChecked: false,
  }
}

/** Flags individuals already on the public site. Their verification lives in the published record, not here. */
export function markPublished(registry: Registry, published: MartyrRecord[]) {
  for (const { id } of published) {
    const identity = registry.identities.find((item) => item.id === id)
    if (!identity) throw new Error(`Published record ${id} has no individual in the registry. Its identifier must not change.`)
    identity.published = true
  }
}

export function counts(registry: Registry) {
  const of = (type: CandidateClass) => registry.candidates.filter((candidate) => candidate.class === type)
  const extra = (type: CandidateClass) => registry.identities.reduce((sum, identity) => sum + identity.duplicateHistory.filter((d) => d.class === type).length, 0)
  return {
    sourceEntries: registry.entries.length,
    identities: registry.identities.length,
    confirmedDuplicateEntries: extra('confirmed'),
    ownerProvisionalMerges: extra('owner_provisional'),
    probableCandidates: of('probable').length,
    unresolvedCandidates: of('probable').length + of('possible').length + of('insufficient').length,
    distinctPairs: of('distinct').length,
    humanVerified: registry.identities.filter((identity) => identity.humanVerified).length,
    awaitingVerification: registry.identities.filter((identity) => !identity.humanVerified).length,
  }
}

export function toDataset(registry: Registry, documents: PilotDataset['documents'], generatedAt: string, synthetic = false): PilotDataset {
  return { synthetic, reusePermitted: false, unregistered: { records: 0, matches: [] }, generatedAt, documents, records: registry.records, entries: registry.entries, candidates: registry.candidates, counts: counts(registry), limitations: LIMITATIONS }
}

const LIMITATIONS = [
  'Gazette text was converted automatically from a legacy Bengali font and no person has checked it against the source.',
  'Draft records come from pull request 2. Their citations and summaries were written by an AI session and have not been checked.',
  'A merge marked "confirmed" passed an automatic evidence rule. No person has verified it.',
  'The gazette gives a recorded address, sometimes a birthplace. It is not the place of death.',
  'For draft-only individuals the district and place are what the draft names, usually where the death happened, not a home address.',
  'These counts describe this archive’s entries. They are not the number of people killed in 1971.',
]

/** Compares drafts with extracted records left out of the registry. Nothing is added or merged. */
export function unregisteredMatches(drafts: MartyrRecord[], records: HistoricalRecord[]): PilotDataset['unregistered'] {
  const matches = drafts.flatMap((draft) => records.flatMap((record) => {
    const signal = nameSignal(draft.nameBn, record.nameBn ?? '')
    return signal ? [{ appKey: `app:${draft.id}`, label: `Gazette entry ${gazetteNumber(record)}`, nameBn: record.nameBn ?? '', signal }] : []
  }))
  return { records: records.length, matches }
}
