// The record of samples drawn and audits failed. Lines are only ever added, and each names the one
// before it, so an edit or a removal from the middle shows. Deleting the whole file cannot be detected.
import { canonical, digest } from './digest.ts'
import type { HistoryEvent, Manifest } from './types.ts'

const KEYS = ['at', 'documents', 'failedRows', 'hash', 'manifestDigest', 'previous', 'seed', 'substance', 'type']

export const substanceOf = (manifest: Manifest) => digest(manifest.candidates.map((item) => item.content).sort())

export async function newEvent(chain: HistoryEvent[], manifest: Manifest, type: HistoryEvent['type'], seed: string, failedIds: string[], at: string): Promise<HistoryEvent> {
  const body = {
    type, at, seed, manifestDigest: await digest(manifest), substance: await substanceOf(manifest),
    documents: [...new Map(manifest.candidates.map((item) => [`${item.documentSha256}|${item.parserVersion}`, { documentSha256: item.documentSha256, parserVersion: item.parserVersion }])).values()],
    failedRows: manifest.candidates.filter((item) => failedIds.includes(item.id)).map((item) => item.content).sort(),
    previous: chain.at(-1)?.hash ?? '',
  }
  return { ...body, hash: await digest(body) }
}

export async function chainIsIntact(chain: HistoryEvent[]): Promise<boolean> {
  let previous = ''
  for (const event of chain) {
    if (!event || typeof event !== 'object' || canonical(Object.keys(event).sort()) !== canonical(KEYS)) return false
    const { hash, ...body } = event
    if (body.previous !== previous || hash !== await digest(body)) return false
    previous = hash
  }
  return true
}

/** The same failure, recorded once. */
export const alreadyRecorded = (chain: HistoryEvent[], event: HistoryEvent) => chain.some((item) =>
  item.type === event.type && item.substance === event.substance && item.seed === event.seed && canonical(item.failedRows) === canonical(event.failedRows))

/**
 * A failed audit retires the document and extraction version it was found in, and the failed rows as
 * they read then. A new seed, name, date or threshold changes neither; only reprocessing does.
 */
export async function historyBlockers(manifest: Manifest, chains: HistoryEvent[][], seed?: string): Promise<string[]> {
  for (const chain of chains) if (!await chainIsIntact(chain)) return ['HISTORY_INVALID']
  const events = chains.flat()
  const failed = events.filter((event) => event.type === 'failed')
  if (failed.some((event) => event.documents.some((old) => manifest.candidates.some((item) => item.documentSha256 === old.documentSha256 && item.parserVersion === old.parserVersion))
    || event.failedRows.some((row) => manifest.candidates.some((item) => item.content === row)))) return ['FAILED_AUDIT_ON_RECORD']
  const substance = await substanceOf(manifest)
  return seed && events.some((event) => event.type === 'drawn' && event.substance === substance && event.seed !== seed) ? ['SAMPLE_REDRAWN'] : []
}
