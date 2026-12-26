import { publicationBlockers } from '../lib/publication'
import { useOwnerReview } from '../lib/useOwnerReview'
import { approvalCovers, reviewPairKey, verdictPending } from '../lib/ownerReview'
import type { PilotDataset } from '../types/pilot'

function PublicationStatus({ dataset, identityId }: { dataset: PilotDataset; identityId: string }) {
  const { review, update } = useOwnerReview()
  const entries = dataset.entries.filter((entry) => entry.identityId === identityId)
  const keys = new Set(entries.map((entry) => entry.key))
  const approved = approvalCovers(review.approvals[identityId], [...keys])
  const blockers = publicationBlockers({
    entries: entries.length,
    entriesChecked: entries.filter((entry) => entry.humanChecked || review.checks[entry.key]?.status === 'matches').length,
    openDuplicates: dataset.candidates.filter((pair) => {
      if (!keys.has(pair.a) && !keys.has(pair.b)) return false
      const verdict = review.pairs[reviewPairKey(pair.a, pair.b)]?.verdict
      // Undecided in the registry, or decided differently by you and not yet rebuilt.
      return verdictPending(keys.has(pair.a) && keys.has(pair.b), verdict) || (verdict === undefined && ['probable', 'possible', 'insufficient'].includes(pair.class))
    }).length,
    disputed: dataset.records.find((record) => record.id === identityId)?.verificationStatus === 'DISPUTED',
    reusePermitted: dataset.reusePermitted,
    approved,
  })
  // Approval is offered only once the record itself is ready.
  const ready = blockers.every((blocker) => blocker.startsWith('permission') || blocker.startsWith('not approved'))
  return (
    <section className="detail-section">
      <span className="eyebrow">Publication</span>
      <h2>Not published</h2>
      <ul>{blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}</ul>
      <label><input type="checkbox" checked={approved} disabled={!ready && !approved} onChange={() => update((next) => {
        if (approved) delete next.approvals[identityId]
        else next.approvals[identityId] = { at: new Date().toISOString(), sourceKeys: [...keys] }
      })} /> Approve for publication (records your decision; publishes nothing)</label>
    </section>
  )
}

export default PublicationStatus
