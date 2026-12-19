import type { VerificationStatus } from '../types/archive'

const labels: Record<VerificationStatus, string> = {
  VERIFIED: 'Verified',
  IN_REVIEW: 'In review',
  PENDING: 'Pending',
  DISPUTED: 'Disputed',
  REJECTED: 'Rejected',
}

function StatusBadge({ status }: { status: VerificationStatus }) {
  return <span className={`status-badge status-${status.toLowerCase()}`}>{labels[status]}</span>
}

export default StatusBadge
