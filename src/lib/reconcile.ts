import type { PilotDataset } from '../types/pilot.ts'

/** How source entries become individuals, computed from the dataset so the figures cannot drift. */
export function reconcile({ entries }: Pick<PilotDataset, 'entries'>) {
  const people = new Map<string, { gazette: number; app: number }>()
  for (const entry of entries) {
    const person = people.get(entry.identityId) ?? { gazette: 0, app: 0 }
    person[entry.dataset] += 1
    people.set(entry.identityId, person)
  }
  const all = [...people.values()]
  const count = (test: (person: { gazette: number; app: number }) => boolean) => all.filter(test).length
  const gazetteEntries = entries.filter((entry) => entry.dataset === 'gazette').length
  return {
    gazetteEntries,
    draftEntries: entries.length - gazetteEntries,
    individuals: all.length,
    inBoth: count((p) => p.gazette > 0 && p.app > 0),
    gazetteOnly: count((p) => p.app === 0),
    draftOnly: count((p) => p.gazette === 0),
    repeatedEntries: entries.length - all.length,
  }
}
