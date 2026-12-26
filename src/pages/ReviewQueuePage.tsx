import { AlertCircle, ArrowRight, CheckCircle2, MessageSquareText, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import StatusBadge from '../components/StatusBadge'
import { useArchiveRecords } from '../lib/archive'
import type { VerificationVote } from '../types/archive'
import { displayName, placeText } from '../lib/display'
import { isHistoricalPreview } from '../lib/historicalPreview'

const pageSize = 10
const decisions: { value: VerificationVote['decision']; label: string }[] = [
  { value: 'CORROBORATE', label: 'Corroborate' },
  { value: 'NEEDS_INFO', label: 'Needs more info' },
  { value: 'FLAG', label: 'Flag duplicate / invalid' },
]

function ReviewQueuePage() {
  const { records: allRecords, loading, error } = useArchiveRecords()
  const records = allRecords.filter((record) => ['PENDING', 'IN_REVIEW'].includes(record.verificationStatus))
  const [comments, setComments] = useState<Record<string, string>>({})
  const [submitted, setSubmitted] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})

  const [page, setPage] = useState(0)
  const pageCount = Math.max(1, Math.ceil(records.length / pageSize))

  const castVote = (recordId: string, decision: VerificationVote['decision']) => {
    const comment = comments[recordId]?.trim() ?? ''
    if (!comment) {
      setErrors((current) => ({ ...current, [recordId]: 'Add a short rationale before recording a review.' }))
      return
    }
    setSubmitted((current) => ({ ...current, [recordId]: decision }))
    setErrors((current) => ({ ...current, [recordId]: '' }))
  }

  return (
    <div className="container review-page">
      <div className="breadcrumb"><Link to="/">Archive</Link><span>/</span><span>Verify queue</span></div>
      <div className="review-heading"><div><span className="eyebrow">Review · community review is not yet open</span><h1 className="page-title">Verify queue</h1><p className="lead">Assess the evidence, not just the entry. Every decision needs a written rationale and becomes part of the record history.</p></div><div className="review-queue-count"><strong>{loading ? '—' : records.length}</strong><span>awaiting review</span></div></div>
      <div className="review-guidance"><ShieldCheck size={18} /><p><strong>Review with care.</strong> Check the citation, identity details, and possible duplicate records. Choose “Needs more info” when evidence is insufficient; do not infer missing facts.</p><Link to="/methodology">Review standards <ArrowRight size={14} /></Link></div>
      {error && <div className="data-error" role="alert">{error}</div>}
      <div className="queue-list">
        {records.slice(page * pageSize, (page + 1) * pageSize).map((record) => (
          <article className="queue-card panel" key={record.id}>
            <div className="queue-card-main">
              <div className="queue-record-heading"><StatusBadge status={record.verificationStatus} /><span className="record-id">SUBMITTED {new Date(record.createdAt).toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' })}</span></div>
              <h2><Link to={`/records/${record.id}`}>{displayName(record)}</Link></h2>{record.nameEn && <p className="queue-bengali" lang="bn">{record.nameBn}</p>}
              <p className="queue-location">{placeText(record.upazila, record.district)}{record.incidentDate ? ` · ${new Date(`${record.incidentDate}T00:00:00`).getFullYear()}` : ''}</p>
              <p className="queue-description">{record.incidentDescription}</p>
              <div className="queue-source-line"><span>{record.evidenceSources.length} {record.evidenceSources.length === 1 ? 'source' : 'sources'} attached</span><Link to={`/records/${record.id}`}>Inspect record and sources <ArrowRight size={13} /></Link></div>
              {record.evidenceSources.slice(0, 1).map((source) => <div className="queue-source-preview" key={source.id}><span>{source.sourceType.replace('_', ' ')}</span><strong>{source.title}</strong><p>{source.citationText}</p></div>)}
            </div>
            <div className="review-controls">
              {isHistoricalPreview ? <p>Voting is off in the local preview. No review has been recorded for this record.</p> : submitted[record.id] ? <div className="vote-success"><CheckCircle2 size={20} /><strong>Review recorded</strong><span>{decisions.find((item) => item.value === submitted[record.id])?.label}</span><p>{comments[record.id]}</p></div> : <><label className="field"><span className="review-comment-label"><MessageSquareText size={15} /> Reviewer comment <span className="required">*</span></span><textarea value={comments[record.id] ?? ''} onChange={(event) => { setComments((current) => ({ ...current, [record.id]: event.target.value })); setErrors((current) => ({ ...current, [record.id]: '' })) }} placeholder="Explain what supports or limits this record..." required /></label>{errors[record.id] && <p className="inline-error" role="alert"><AlertCircle size={14} /> {errors[record.id]}</p>}<div className="vote-actions">{decisions.map((decision) => <button key={decision.value} className={`vote-button vote-${decision.value.toLowerCase()}`} type="button" onClick={() => castVote(record.id, decision.value)}>{decision.label}</button>)}</div></>}
            </div>
          </article>
        ))}
        {!records.length && <div className="empty-state">{loading ? 'Loading review queue…' : error ? 'The review queue is unavailable until the archive connection is restored.' : 'The review queue is clear. Thank you to everyone who contributes their time.'}</div>}
      </div>
      {records.length > pageSize && <div className="directory-pagination"><button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page + 1} of {pageCount} · {records.length} records</span><button type="button" disabled={page + 1 >= pageCount} onClick={() => setPage(page + 1)}>Next</button></div>}
      <p className="demo-review-note"><AlertCircle size={14} /> Reviewer controls are a local demonstration. Real votes require authenticated reviewer accounts.</p>
    </div>
  )
}

export default ReviewQueuePage
