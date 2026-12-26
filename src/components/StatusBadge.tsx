import { basisLabel } from '../lib/v2/policy'
import type { EvidenceBasis } from '../lib/v2/types'
import type { VerificationStatus } from '../types/archive'

const labels: Record<VerificationStatus, string> = {
  VERIFIED: 'Verified',
  IN_REVIEW: 'In review',
  PENDING: 'Pending',
  DISPUTED: 'Disputed',
  REJECTED: 'Rejected',
  DOCUMENTED: 'Documented',
}

/** A batch-pathway record says what kind of source documents it, never "Verified". */
function StatusBadge({ status, basis }: { status: VerificationStatus; basis?: EvidenceBasis }) {
  return <span className={`status-badge status-${status.toLowerCase()}`}>{status === 'DOCUMENTED' && basis ? basisLabel(basis) : labels[status]}</span>
}

export default StatusBadge
