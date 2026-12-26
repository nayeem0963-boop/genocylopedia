// The one path from a genuine source entry to the public archive. The review app and the
// `publish` command both use it, so what is previewed is what would be published.
import type { MartyrRecord } from '../types/archive.ts'
import type { PilotDataset } from '../types/pilot.ts'
import { approvalCovers, reviewPairKey, verdictPending, type OwnerReview } from './ownerReview.ts'

/** What would be shown publicly about one individual. Only facts found in the cited sources. */
export interface Presentation {
  identityId: string
  /** Every source entry behind the individual, and those whose text must be checked first. */
  sourceKeys: string[]
  checkKeys: string[]
  nameBn: string
  nameEn: string
  occupation: string
  /** Spellings used by other cited entries, so a search finds them. */
  altNames?: string[]
  fatherName?: string
  motherName?: string
  village?: string
  upazila?: string
  district: string
  birthDate?: string
  deathDate?: string
  account: string
  /** Where a source says the person was born; not the gazette's recorded address. */
  birthPlace?: string
  /** Only a calendar date a cited source states, with what happened on it. */
  incidentDate?: string
  incidentDateLabel?: string
  citations: { title: string; organization: string; type: 'GOVERNMENT' | 'ENCYCLOPEDIA' | 'OTHER'; url: string; text: string; accessedOn: string; page?: string }[]
  /** Points where the sources differ or are silent. */
  differences: string[]
  duplicateAssessment: string
  /** Field-by-field comparison with the sources, shown to the reviewer only. */
  sheet?: { field: string; proposed: string; original: string; source: string; result: string; judgment?: string }[]
  /** Assessments by an AI tool. Informational only: they never count as verification or approval. */
  aiReviews?: { reviewer: string; date: string; result: 'Pass' | 'Conditional pass'; note: string; reviewedVersion: string }[]
  /** Image of the gazette page, shown to the reviewer only. */
  pageImage?: string
}

export const CHECKLIST = [
  ['name', 'The Bengali name is spelled as the gazette prints it'],
  ['gazette', 'Parents, address and profession are the same as on the gazette page'],
  ['account', 'The article says everything the account and dates say'],
  ['differences', 'I have read the points marked “your judgment” and accept them'],
  ['duplicates', 'I agree these source entries are one person'],
] as const

/** Changes whenever anything that would be published changes. */
export function fingerprint({ pageImage: _image, sheet: _sheet, aiReviews: _ai, ...presentation }: Presentation): string {
  let hash = 0x811c9dc5
  for (const char of JSON.stringify(presentation)) hash = Math.imul(hash ^ char.codePointAt(0)!, 0x01000193) >>> 0
  return hash.toString(16)
}

export function blockers(dataset: PilotDataset, review: OwnerReview, identityId: string, presentation?: Presentation): string[] {
  const entries = dataset.entries.filter((entry) => entry.identityId === identityId)
  const keys = entries.map((entry) => entry.key)
  if (!presentation) return ['No public version of this record has been prepared yet']
  if (!approvalCovers({ at: '', sourceKeys: presentation.sourceKeys }, keys)) return ['The source entries changed after this version was prepared']
  const print = fingerprint(presentation)
  const unchecked = presentation.checkKeys.filter((key) => !entries.find((entry) => entry.key === key)?.humanChecked && review.checks[key]?.status !== 'matches').length
  const undecided = dataset.candidates.filter((pair) => {
    const [a, b] = [keys.includes(pair.a), keys.includes(pair.b)]
    if (!a && !b) return false
    const verdict = review.pairs[reviewPairKey(pair.a, pair.b)]?.verdict
    // Undecided in the registry, or decided differently by the owner and not yet rebuilt.
    return verdictPending(a && b, verdict) || (verdict === undefined && ['probable', 'possible', 'insufficient'].includes(pair.class))
  }).length
  const verification = review.verifications[identityId]
  const approval = review.approvals[identityId]
  return [
    unchecked > 0 && `Press “The gazette row matches” (${unchecked} gazette entr${unchecked === 1 ? 'y' : 'ies'} left)`,
    undecided > 0 && `${undecided} possible duplicate(s) still to decide`,
    dataset.records.find((record) => record.id === identityId)?.verificationStatus === 'DISPUTED' && 'A source disputes this record',
    !(verification?.verifiedAt && verification.fingerprint === print) && 'Tick every box, then press “Mark as verified”',
    !(dataset.reusePermitted || review.reuse) && 'Confirm at the top of this page that you may publish from these sources',
    !(approvalCovers(approval, keys) && approval?.fingerprint === print) && 'Press “Approve for publication”',
  ].filter((blocker): blocker is string => Boolean(blocker))
}

/** The record as the public pages would show it. */
export function toPublicRecord(presentation: Presentation, decided?: { verifiedAt: string; approvedAt: string }): MartyrRecord {
  const { identityId: id } = presentation
  return {
    id, eventId: 'bangladesh-1971',
    nameEn: presentation.nameEn, nameBn: presentation.nameBn, altNames: presentation.altNames,
    fatherName: presentation.fatherName, motherName: presentation.motherName,
    village: presentation.village, upazila: presentation.upazila ?? '', district: presentation.district, placeKind: 'address',
    birthDate: presentation.birthDate, birthPlace: presentation.birthPlace, deathDate: presentation.deathDate,
    occupation: presentation.occupation, incidentDate: presentation.incidentDate, incidentDateLabel: presentation.incidentDateLabel,
    categories: ['MARTYRED_INTELLECTUAL'],
    incidentDescription: presentation.account,
    verificationStatus: decided ? 'VERIFIED' : 'PENDING',
    verificationNote: decided
      ? `Checked against the cited sources by the archive owner on ${decided.verifiedAt.slice(0, 10)}. No independent community review.`
      : 'Proposed presentation. Not yet verified or published.',
    evidenceSources: presentation.citations.map((source, index) => ({
      id: `${id}-s${index + 1}`, martyrId: id, title: source.title, sourceOrganization: source.organization, sourceType: source.type,
      url: source.url, citationText: source.text, pageNumber: source.page, accessedOn: source.accessedOn,
    })),
    auditLogs: decided ? [
      { id: `${id}-v`, martyrId: id, action: 'Verified', actorLabel: 'Archive owner', detail: 'Compared with the cited sources.', createdAt: decided.verifiedAt },
      { id: `${id}-a`, martyrId: id, action: 'Approved for publication', actorLabel: 'Archive owner', detail: 'Approved this presentation.', createdAt: decided.approvedAt },
    ] : [],
    createdAt: decided?.approvedAt ?? '2026-12-26T00:00:00.000Z',
  }
}

/** Only individuals with nothing outstanding. */
export function publicRecords(dataset: PilotDataset, review: OwnerReview, presentations: Presentation[]): MartyrRecord[] {
  return presentations.filter((item) => blockers(dataset, review, item.identityId, item).length === 0)
    .map((item) => toPublicRecord(item, { verifiedAt: review.verifications[item.identityId].verifiedAt!, approvedAt: review.approvals[item.identityId].at }))
}

/** Publishing only ever adds: a record that is already public stays exactly as it was published. */
export function addToPublished(published: MartyrRecord[], approved: MartyrRecord[]): MartyrRecord[] {
  const ids = new Set(published.map((record) => record.id))
  return [...published, ...approved.filter((record) => !ids.has(record.id))]
}

const gazetteSerials = (record: MartyrRecord) => (record.evidenceSources ?? []).filter((source) => source.sourceType === 'GOVERNMENT').map((source) => `${source.url} ${source.title}`)
const samePerson = (a: MartyrRecord, b: MartyrRecord) =>
  gazetteSerials(a).some((serial) => gazetteSerials(b).includes(serial)) ||
  (a.nameBn === b.nameBn && (a.fatherName ?? '') === (b.fatherName ?? ''))

/**
 * Adds one review cycle's approved records to the staged ones. Published and staged records are
 * never changed; a new identifier for someone already there is held back for the owner.
 */
export function stageRecords(published: MartyrRecord[], staged: MartyrRecord[], approved: MartyrRecord[]) {
  const next = [...staged]
  const added: string[] = []
  const present: string[] = []
  const duplicates: { id: string; matches: string }[] = []
  for (const record of approved) {
    const known = [...published, ...next]
    if (known.some((item) => item.id === record.id)) { present.push(record.id); continue }
    const match = known.find((item) => samePerson(item, record))
    if (match) { duplicates.push({ id: record.id, matches: match.id }); continue }
    next.push(record)
    added.push(record.id)
  }
  return { staged: next, added, present, duplicates }
}

// The batch pathway's rules live in one place and are reached through this file, like the legacy ones.
export { batchStatus, buildManifest, releasePlan } from './v2/policy.ts'
