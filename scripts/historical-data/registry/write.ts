// Writes the registry files. Everything naming a person goes to the git-ignored review folder;
// only the count-based validation report goes to docs/.
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { PilotDataset, RegistryCandidate } from '../../../src/types/pilot.ts'
import { csvCell } from '../exporters/index.ts'
import type { Registry } from './index.ts'

const CSV = ['id', 'nameBn', 'searchNameBn', 'nameEn', 'alternativeSpellings', 'fatherName', 'motherName', 'village', 'upazila', 'district', 'reportedPlaces', 'categories', 'verificationStatus', 'humanVerified', 'sourceKeys', 'sourceCitations', 'duplicateHistory', 'openCandidates', 'conflicts'] as const

export function registryCsv(registry: Registry): string {
  const rows = registry.identities.map((identity, index) => {
    const row: Record<(typeof CSV)[number], string> = {
      id: identity.id, nameBn: identity.nameBn, searchNameBn: identity.searchNameBn, nameEn: identity.nameEn ?? '',
      alternativeSpellings: identity.alternativeSpellings.join('; '), fatherName: identity.fatherName ?? '', motherName: identity.motherName ?? '',
      village: identity.address?.village ?? '', upazila: identity.address?.upazila ?? '', district: identity.address?.district ?? '',
      reportedPlaces: identity.reportedPlaces.join('; '), categories: identity.categories.join('; '), verificationStatus: identity.verificationStatus,
      humanVerified: String(identity.humanVerified), sourceKeys: identity.sourceKeys.join('; '),
      sourceCitations: registry.records[index].evidenceSources.map((source) => source.citationText).join(' | '),
      duplicateHistory: identity.duplicateHistory.map((d) => `${d.class}: ${d.a} + ${d.b}`).join('; '),
      openCandidates: identity.openCandidates.map((c) => `${c.class}: ${c.with}`).join('; '), conflicts: identity.conflicts.join('; '),
    }
    return CSV.map((field) => row[field])
  })
  return `\ufeff${[[...CSV], ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`
}

/** Facts that must hold in any registry. Each is checked against the built result. */
export function validate(registry: Registry) {
  const keys = new Set(registry.entries.map((entry) => entry.key))
  const linked = registry.identities.flatMap((identity) => identity.sourceKeys)
  const flagged = (candidate: RegistryCandidate) => ['probable', 'possible', 'insufficient'].includes(candidate.class)
  const identityOf = new Map(registry.entries.map((entry) => [entry.key, entry.identityId]))
  return [
    ['Every source entry belongs to exactly one individual', linked.length === keys.size && new Set(linked).size === keys.size && linked.every((key) => keys.has(key))],
    ['No demo sample is in the registry', ![...keys].some((key) => key.startsWith('app:sample-'))],
    ['Identity IDs are unique', new Set(registry.identities.map((identity) => identity.id)).size === registry.identities.length],
    ['Every individual has at least one cited source', registry.records.every((record) => record.evidenceSources.length > 0 && record.evidenceSources.every((source) => source.citationText.trim()))],
    ['Merged pairs share one individual', registry.candidates.filter((c) => c.class === 'confirmed' || c.class === 'owner_provisional').every((c) => identityOf.get(c.a) === identityOf.get(c.b))],
    ['Unresolved pairs stay separate and are flagged on both', registry.candidates.filter(flagged).every((c) => identityOf.get(c.a) !== identityOf.get(c.b) && [c.a, c.b].every((key) => registry.identities.find((i) => i.id === identityOf.get(key))!.openCandidates.length > 0))],
    ['Nothing is marked human-verified', registry.identities.every((identity) => !identity.humanVerified) && registry.records.every((record) => record.verificationStatus !== 'VERIFIED')],
    ['Bengali names are valid NFC with no replacement characters', registry.identities.every((identity) => identity.nameBn.normalize('NFC') === identity.nameBn && !identity.nameBn.includes('\ufffd') && /[\u0980-\u09ff]/u.test(identity.nameBn))],
  ] as [string, boolean][]
}

const CLASS_LABEL: Record<RegistryCandidate['class'], string> = {
  confirmed: 'Confirmed duplicate (merged by rule)', owner_provisional: 'Owner’s provisional merge', probable: 'Probable duplicate (kept separate)',
  possible: 'Possible duplicate (kept separate)', insufficient: 'Insufficient evidence (kept separate)', distinct: 'Distinct individuals',
}

export async function writeRegistry({ built, dataset, review, docs }: { built: Registry; dataset: PilotDataset; review: string; docs: string }) {
  const checks = validate(built)
  const failed = checks.filter(([, ok]) => !ok)
  if (failed.length) throw new Error(`Registry validation failed:\n${failed.map(([name]) => name).join('\n')}`)
  const { counts, generatedAt } = dataset
  const entry = new Map(built.entries.map((item) => [item.key, item]))
  const name = (key: string) => { const item = entry.get(key)!; return `${item.label}: ${item.nameBn}${item.fatherName ? ` (পিতা ${item.fatherName})` : ''}` }
  const block = (c: RegistryCandidate) => `### ${name(c.a)}\n### ${name(c.b)}\n\n- Result: **${CLASS_LABEL[c.class]}**, confidence ${c.confidence}\n- Name signal: ${c.signal}\n- Evidence: ${c.evidence}\n- Reasoning: ${c.reasoning}\n- Identity: ${entry.get(c.a)!.identityId}${entry.get(c.a)!.identityId === entry.get(c.b)!.identityId ? '' : ` and ${entry.get(c.b)!.identityId}`}\n`
  const section = (type: RegistryCandidate['class']) => { const list = built.candidates.filter((c) => c.class === type); return `\n## ${CLASS_LABEL[type]} (${list.length})\n\n${list.map(block).join('\n') || 'None.\n'}` }
  const table = Object.entries(counts).map(([key, value]) => `| ${key} | ${value} |`).join('\n')

  await mkdir(review, { recursive: true })
  await mkdir(docs, { recursive: true })
  await writeFile(join(review, 'master-dataset.json'), JSON.stringify(dataset))
  await writeFile(join(review, 'MASTER_VICTIM_REGISTRY.json'), JSON.stringify({ generatedAt, counts, note: 'Private. Not verified. Counts are not casualty totals.', identities: built.identities, sourceEntries: built.entries, candidates: built.candidates }, null, 2))
  await writeFile(join(review, 'MASTER_VICTIM_REGISTRY.csv'), registryCsv(built))
  await writeFile(join(review, 'DUPLICATE_RESOLUTION_REPORT.md'), `# Duplicate resolution report

Private: names real people. Generated ${generatedAt}.

No decision here was verified by a person. To undo a merge, change or remove it in \`data/historical/review/registry-decisions.json\` and run \`npm run historical -- registry\` again. Source entries are never altered.

"Confirmed" means the rule was met: the full name matches after spelling normalization, the sources agree on a specific institution, post, role or place, and nothing about the person's identity conflicts. A generic occupation such as "physician" or "journalist" is not enough.
${(['confirmed', 'owner_provisional', 'probable', 'possible', 'insufficient', 'distinct'] as const).map(section).join('')}`)

  const review_ = built.candidates.filter((c) => ['owner_provisional', 'probable', 'possible', 'insufficient'].includes(c.class))
  const disputed = built.identities.filter((identity) => identity.verificationStatus === 'DISPUTED')
  await writeFile(join(review, 'HUMAN_REVIEW_REQUIRED.md'), `# Human review required

Private: names real people. Generated ${generatedAt}.

## 1. Duplicate decisions to make (${review_.length})
${review_.map((c) => `- [ ] ${name(c.a)} / ${name(c.b)}: ${CLASS_LABEL[c.class]}. ${c.reasoning}`).join('\n')}

## 2. Merges to spot-check (${counts.confirmedDuplicateEntries})
${built.candidates.filter((c) => c.class === 'confirmed').map((c) => `- [ ] ${name(c.a)} + ${name(c.b)}. ${c.evidence}`).join('\n')}

## 3. Records the draft marked disputed (${disputed.length})
${disputed.map((identity) => `- [ ] ${identity.id} ${identity.nameBn}`).join('\n')}

## 4. All source entries
- [ ] ${built.entries.filter((e) => e.dataset === 'gazette').length} gazette entries: compare with the gazette pages (\`docs/historical-data/HUMAN_REVIEW_CHECKLIST.md\`).
- [ ] ${built.entries.filter((e) => e.dataset === 'app').length} draft records: open each citation and confirm that it supports the record.
`)

  await writeFile(join(docs, 'MASTER_REGISTRY_VALIDATION_REPORT.md'), `# Master registry validation report

Generated ${generatedAt} by \`npm run historical -- registry\`. Counts only; no names. These are archive entries, not casualty totals.

| Count | Value |
| --- | --- |
${table}

| Check | Result |
| --- | --- |
${checks.map(([label, ok]) => `| ${label} | ${ok ? 'Pass' : 'FAIL'} |`).join('\n')}
`)
}
