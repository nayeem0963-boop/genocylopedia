import { useEffect, useState } from 'react'
import type { PilotDataset } from '../types/pilot'
import { loadPilotDataset } from './historicalPreview'

export function usePilotDataset(enabled = true) {
  const [dataset, setDataset] = useState<PilotDataset | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!enabled) return
    let active = true
    loadPilotDataset()
      .then((loaded) => { if (active) setDataset(loaded) })
      .catch((cause: unknown) => {
        console.error('Unable to load the pilot dataset.', cause)
        if (active) setError('The pilot dataset could not be loaded. Run "npm run historical -- registry" and reload.')
      })
    return () => { active = false }
  }, [enabled])

  return { dataset, error }
}
