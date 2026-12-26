// What has to be true before one individual could be published. Nothing publishes anything:
// this only reports what is still missing.
export interface PublicationFacts {
  entries: number
  entriesChecked: number
  openDuplicates: number
  disputed: boolean
  reusePermitted: boolean
  approved: boolean
}

export function publicationBlockers(facts: PublicationFacts): string[] {
  return [
    facts.entriesChecked < facts.entries && `${facts.entries - facts.entriesChecked} of ${facts.entries} source entries not checked against the source`,
    facts.openDuplicates > 0 && `${facts.openDuplicates} possible duplicate(s) undecided`,
    facts.disputed && 'a source disputes this record',
    !facts.reusePermitted && 'permission to republish the source material is not confirmed',
    !facts.approved && 'not approved by the archive owner',
  ].filter((blocker): blocker is string => Boolean(blocker))
}
