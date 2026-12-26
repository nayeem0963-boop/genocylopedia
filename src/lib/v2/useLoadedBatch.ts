import { useEffect, useState } from 'react'
import { digest } from './digest.ts'
import { loadBatch, type LoadedBatch } from './load.ts'
import { prepareBatch } from './population.ts'
import type { Context } from './policy.ts'
import type { Manifest } from './types.ts'

export interface Frozen extends LoadedBatch { manifest: Manifest; digest: string; context: Context }

/** undefined while loading; a string when nothing can be shown. */
export function useLoadedBatch(): Frozen | string | undefined {
  const [state, setState] = useState<Frozen | string | undefined>(undefined)
  useEffect(() => {
    let active = true
    loadBatch().then(async (batch) => {
      if (!batch) return 'No batch is prepared on this computer.'
      const { manifest, context } = await prepareBatch(batch.input, batch.datasets, batch.input.today)
      return { ...batch, manifest, context, digest: await digest(manifest) }
    }).catch((error: unknown) => {
      console.error('Unable to prepare the batch.', error)
      return error instanceof Error && error.message.startsWith('Invalid batch input') ? error.message : 'The batch could not be prepared. See the console.'
    }).then((next) => { if (active) setState(next) })
    return () => { active = false }
  }, [])
  return state
}
