import { useState } from 'react'
import { Link } from 'react-router-dom'
import { reviewPairKey } from '../lib/ownerReview'
import { useOwnerReview } from '../lib/useOwnerReview'
import type { PilotEntry, RegistryCandidate } from '../types/pilot'

const tier = (pair: RegistryCandidate) => pair.class === 'confirmed' ? 'Merged by rule, not human-confirmed'
  : pair.class === 'owner_provisional' ? 'Merged on your provisional decision'
  : pair.class === 'distinct' ? 'Judged distinct'
  : pair.class === 'probable' ? (pair.confidence === 'high' ? 'High-confidence candidate' : 'Moderate-confidence candidate')
  : 'Weak similarity'

/** Two source entries side by side, why they were compared, and the owner's verdict. */
function PairReview({ pair, a, b }: { pair: RegistryCandidate; a: PilotEntry; b: PilotEntry }) {
  const [open, setOpen] = useState(false)
  const { review, update } = useOwnerReview()
  const key = reviewPairKey(pair.a, pair.b)
  const verdict = review.pairs[key]?.verdict
  return (
    <details className="pair-review" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary><span lang="bn">{a.nameBn}</span> ({a.label}) and <span lang="bn">{b.nameBn}</span> ({b.label}) · {tier(pair)}{verdict ? ` · your verdict: ${verdict}` : ''}</summary>
      {open && <>
        <p>Compared because: {pair.signal}. {pair.evidence} {pair.reasoning}</p>
        <div className="pair-columns">{[a, b].map((entry) => <div key={entry.key}>
          <Link className="text-link" to={`/historical/records/${entry.identityId}`}>{entry.label}{entry.page ? `, page ${entry.page}` : ''}</Link>
          <dl>{entry.cells.map((cell) => <div key={cell.heading}><dt lang="bn">{cell.heading}</dt><dd lang="bn">{cell.text || 'Unavailable'}</dd></div>)}</dl>
        </div>)}</div>
        <div className="review-actions" role="group" aria-label="Your verdict">
          {([['same', 'Same person'], ['distinct', 'Different people'], ['unsure', 'Not sure']] as const).map(([value, label]) => (
            <button key={value} type="button" className="btn btn-secondary btn-small" aria-pressed={verdict === value} onClick={() => update((next) => {
              if (verdict === value) delete next.pairs[key]
              else next.pairs[key] = { a: pair.a, b: pair.b, verdict: value, at: new Date().toISOString() }
            })}>{label}</button>
          ))}
        </div>
      </>}
    </details>
  )
}

export default PairReview
