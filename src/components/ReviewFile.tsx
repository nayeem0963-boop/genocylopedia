import { useState, type ChangeEvent } from 'react'
import { emptyReview, parseReview } from '../lib/ownerReview'
import { useOwnerReview } from '../lib/useOwnerReview'

/** Saves the owner's decisions to a file, and loads them back. */
function ReviewFile() {
  const { review, update } = useOwnerReview()
  const [message, setMessage] = useState('')
  const save = () => {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([JSON.stringify(review, null, 2)], { type: 'application/json' }))
    link.download = 'owner-review.json'
    link.click()
    URL.revokeObjectURL(link.href)
  }
  const load = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const loaded = parseReview(await file.text())
      update((next) => Object.assign(next, emptyReview(), loaded))
      setMessage('Decisions loaded.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The file could not be read.')
    }
  }
  const total = Object.keys(review.checks).length + Object.keys(review.pairs).length + Object.keys(review.approvals).length
  return (
    <div className="review-actions">
      <span>{total} decisions saved in this browser. “Same person” and “Different people” change the merges only after the registry is rebuilt from the downloaded file.</span>
      <button type="button" className="btn btn-secondary btn-small" onClick={save}>Download decisions</button>
      <label>Load decisions <input type="file" accept="application/json" onChange={load} /></label>
      {message && <span role="status">{message}</span>}
    </div>
  )
}

export default ReviewFile
