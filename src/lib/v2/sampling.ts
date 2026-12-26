// Acceptance sampling on the exact finite population. A passed sample lowers the chance that
// many records are wrong; it never shows that every record is right.
import { sha256Hex } from './digest.ts'

/** Chance that a random sample of n from N, holding D defective records, contains none of them. */
export function missProbability(N: number, D: number, n: number): number {
  if (D <= 0) return 1
  if (n > N - D) return 0
  let log = 0
  for (let i = 0; i < D; i += 1) log += Math.log((N - n - i) / (N - i))
  return Math.exp(log)
}

export const defectCount = (N: number, targetRate: number) => Math.min(N, Math.ceil(targetRate * N - 1e-9))

/** Smallest n that would show at least one defect with probability 1 - alpha, if there were D. */
export function sampleSize(N: number, targetRate: number, alpha: number): number {
  if (!Number.isInteger(N) || N < 0 || !(targetRate > 0 && targetRate <= 1) || !(alpha > 0 && alpha < 1)) throw new Error('Invalid sampling parameters.')
  if (N === 0) return 0
  const D = Math.max(1, defectCount(N, targetRate))
  let low = 0
  let high = N - D + 1
  while (low < high) {
    const middle = (low + high) >> 1
    if (missProbability(N, D, middle) <= alpha) high = middle
    else low = middle + 1
  }
  return low
}

/** Without replacement and reproducible: the n identifiers that rank lowest under the seed. */
export async function drawSample(ids: string[], n: number, seed: string, rosterDigest: string): Promise<string[]> {
  if (new Set(ids).size !== ids.length) throw new Error('The roster repeats an identifier.')
  if (!seed.trim()) throw new Error('A seed chosen by the reviewer is required.')
  const ranked = await Promise.all(ids.map(async (id) => ({ id, rank: await sha256Hex(`${seed}|${rosterDigest}|${id}`) })))
  return ranked.sort((a, b) => a.rank < b.rank ? -1 : 1).slice(0, n).map((item) => item.id).sort()
}
