import { useOwnerReview } from '../lib/useOwnerReview'

/** "Does the extracted text match the source?" A transcription check, not historical verification. */
function EntryCheck({ entryKey, matchLabel = 'Matches the source' }: { entryKey: string; matchLabel?: string }) {
  const { review, update } = useOwnerReview()
  const status = review.checks[entryKey]?.status
  return (
    <div className="review-actions" role="group" aria-label={`Source check for ${entryKey}`}>
      {([['matches', matchLabel], ['needs_correction', 'Needs correction']] as const).map(([value, label]) => (
        <button key={value} type="button" className="btn btn-secondary btn-small" aria-pressed={status === value} onClick={() => update((next) => {
          if (status === value) delete next.checks[entryKey]
          else next.checks[entryKey] = { status: value, at: new Date().toISOString() }
        })}>{label}</button>
      ))}
    </div>
  )
}

export default EntryCheck
