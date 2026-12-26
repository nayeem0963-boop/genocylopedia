import { blockers, CHECKLIST, fingerprint, type Presentation } from '../lib/publication'
import { approvalCovers } from '../lib/ownerReview'
import { useOwnerReview } from '../lib/useOwnerReview'
import type { PilotDataset } from '../types/pilot'

/** Source check, then verification, then approval. Each is a separate act by the owner. */
function VerificationPanel({ dataset, identityId, presentation }: { dataset: PilotDataset; identityId: string; presentation?: Presentation }) {
  const { review, update } = useOwnerReview()
  const missing = blockers(dataset, review, identityId, presentation)
  const print = presentation ? fingerprint(presentation) : ''
  const saved = review.verifications[identityId]
  const current = saved?.fingerprint === print ? saved : undefined
  const ticked = current?.ticked ?? []
  const verified = Boolean(current?.verifiedAt)
  const keys = dataset.entries.filter((entry) => entry.identityId === identityId).map((entry) => entry.key)
  const approval = review.approvals[identityId]
  const approved = approvalCovers(approval, keys) && approval?.fingerprint === print
  const canVerify = ticked.length === CHECKLIST.length && !missing.some((item) => item.includes('gazette entr') || item.includes('duplicate') || item.includes('disputes'))
  const canApprove = verified && missing.every((item) => item.startsWith('Press “Approve'))

  return (
    <section className="detail-section">
      <span className="eyebrow">Verification and publication</span>
      <h2>{missing.length === 0 ? 'Ready: approved by you' : 'Still to do before this can be published'}</h2>
      {missing.length > 0 && <ul>{missing.map((item) => <li key={item}>{item}</li>)}</ul>}
      {presentation && <>
        <fieldset className="checklist"><legend>Verification checklist</legend>
          {CHECKLIST.map(([id, label]) => <label key={id}><input type="checkbox" checked={ticked.includes(id)} onChange={() => update((next) => {
            const now = ticked.includes(id) ? ticked.filter((item) => item !== id) : [...ticked, id]
            next.verifications[identityId] = { ticked: now, fingerprint: print }
            delete next.approvals[identityId]
          })} /> {label}</label>)}
        </fieldset>
        <div className="review-actions">
          <button type="button" className="btn btn-secondary btn-small" aria-pressed={verified} disabled={!verified && !canVerify} onClick={() => update((next) => {
            next.verifications[identityId] = { ticked, fingerprint: print, verifiedAt: verified ? undefined : new Date().toISOString() }
            delete next.approvals[identityId]
          })}>{verified ? 'Verified by you' : 'Mark as verified'}</button>
          <button type="button" className="btn btn-secondary btn-small" aria-pressed={approved} disabled={!approved && !canApprove} onClick={() => update((next) => {
            if (approved) delete next.approvals[identityId]
            else next.approvals[identityId] = { at: new Date().toISOString(), sourceKeys: keys, fingerprint: print }
          })}>{approved ? 'Approved by you' : 'Approve for publication'}</button>
        </div>
      </>}
    </section>
  )
}

export default VerificationPanel
