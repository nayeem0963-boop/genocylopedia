import { useEffect, useState } from 'react'
import { loadPresentations } from './historicalPreview'
import type { Presentation } from './publication'

export function usePresentations() {
  const [presentations, setPresentations] = useState<Presentation[]>([])
  useEffect(() => {
    let active = true
    loadPresentations().then((items) => { if (active) setPresentations(items) }).catch((error: unknown) => console.error('Unable to load the proposed presentations.', error))
    return () => { active = false }
  }, [])
  return presentations
}
