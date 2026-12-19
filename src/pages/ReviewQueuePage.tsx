import { AlertCircle, ArrowRight, CheckCircle2, MessageSquareText, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import StatusBadge from '../components/StatusBadge'
import { castReviewerVote, reviewEvidence, safeSourceUrl, useArchiveRecords } from '../lib/archive'
import type { VerificationVote } from '../types/archive'
import { useAuth } from '../lib/authContext'
import { isMockMode } from '../lib/supabase'

const decisions: { value: VerificationVote['decision']; label: string }[] = [
  { value: 'CORROBORATE', label: 'Approve / corroborate' },
  { value: 'NEEDS_INFO', label: 'Needs more info' },
  { value: 'FLAG', label: 'Flag duplicate / invalid' },
]

function ReviewQueuePage() {
  const { records: allRecords, loading, error, refresh } = useArchiveRecords()
  const { profile, loading: authLoading, openAuthDialog } = useAuth()
  const records = allRecords.filter((record) =>
    (['PENDING', 'IN_REVIEW'].includes(record.verificationStatus) && record.submittedBy !== profile?.id)
    || record.evidenceSources.some((source) => source.reviewStatus === 'PENDING' && source.submittedBy !== profile?.id),
  )
  const [comments, setComments] = useState<Record<string, string>>({})
  const [submitted, setSubmitted] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<Record<string, boolean>>({})

  const castVote = async (recordId: string, decision: VerificationVote['decision']) => {
    const comment = comments[recordId]?.trim() ?? ''
    if (!comment) {
      setErrors((current) => ({ ...current, [recordId]: 'Add a short rationale before recording a review.' }))
      return
    }
    setBusy((current) => ({ ...current, [recordId]: true }))
    setErrors((current) => ({ ...current, [recordId]: '' }))
    try {
      await castReviewerVote(recordId, decision, comment)
      setSubmitted((current) => ({ ...current, [recordId]: decision }))
      refresh()
    } catch (cause) {
      console.error('Unable to record the reviewer decision.', cause)
      setErrors((current) => ({ ...current, [recordId]: cause instanceof Error ? cause.message : 'The review could not be recorded.' }))
    } finally {
      setBusy((current) => ({ ...current, [recordId]: false }))
    }
  }

  const decideEvidence = async (evidenceId: string, approved: boolean, recordId: string) => {
    const comment = comments[recordId]?.trim() ?? ''
    if (!comment) {
      setErrors((current) => ({ ...current, [recordId]: 'Add a short rationale before reviewing evidence.' }))
      return
    }
    setBusy((current) => ({ ...current, [recordId]: true }))
    setErrors((current) => ({ ...current, [recordId]: '' }))
    try {
      await reviewEvidence(evidenceId, approved, comment)
      refresh()
    } catch (cause) {
      console.error('Unable to review the evidence source.', cause)
      setErrors((current) => ({ ...current, [recordId]: cause instanceof Error ? cause.message : 'The evidence review could not be recorded.' }))
    } finally {
      setBusy((current) => ({ ...current, [recordId]: false }))
    }
  }

  if (authLoading) return <div className="container review-page"><div className="empty-state">Checking reviewer access…</div></div>
  if (!profile) return <div className="container review-page"><div className="access-panel panel"><span className="eyebrow">Community review</span><h1 className="page-title">{isMockMode ? 'Reviewer queue unavailable' : 'Reviewer access required'}</h1><p>{isMockMode ? 'Reviewer access is only available when the archive is connected to Supabase.' : 'Sign in with an account that has reviewer or admin access to view and assess pending submissions.'}</p>{!isMockMode && <button className="btn btn-primary" type="button" onClick={openAuthDialog}>Sign in</button>}</div></div>
  if (profile.role !== 'reviewer' && profile.role !== 'admin') return <div className="container review-page"><div className="access-panel panel"><span className="eyebrow">Community review</span><h1 className="page-title">Reviewer access required</h1><p>Your account role is <strong>{profile.role}</strong>. Contact an archive administrator if you need reviewer access.</p><Link className="btn btn-secondary" to="/">Return to archive</Link></div></div>

  return (
    <div className="container review-page">
      <div className="breadcrumb"><Link to="/">Archive</Link><span>/</span><span>Verify queue</span></div>
      <div className="review-heading"><div><span className="eyebrow">Community review</span><h1 className="page-title">Verify queue</h1><p className="lead">Assess the evidence, not just the entry. Every decision needs a written rationale and becomes part of the record history.</p></div><div className="review-queue-count"><strong>{loading ? '—' : records.length}</strong><span>awaiting review</span></div></div>
      <div className="review-guidance"><ShieldCheck size={18} /><p><strong>Review with care.</strong> Check the citation, identity details, and possible duplicate records. Choose “Needs more info” when evidence is insufficient; do not infer missing facts.</p><Link to="/methodology">Review standards <ArrowRight size={14} /></Link></div>
      {error && <div className="data-error" role="alert">{error}</div>}
      <div className="queue-list">
        {records.map((record) => (
          <article className="queue-card panel" key={record.id}>
            <div className="queue-card-main">
              <div className="queue-record-heading"><StatusBadge status={record.verificationStatus} /><span className="record-id">SUBMITTED {new Date(record.createdAt).toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' })}</span></div>
              <h2><Link to={`/records/${record.id}`}>{record.nameEn}</Link></h2><p className="queue-bengali" lang="bn">{record.nameBn}</p>
              <p className="queue-location">{record.upazila}, {record.district}{record.incidentDate ? ` · ${new Date(`${record.incidentDate}T00:00:00`).getFullYear()}` : ''}</p>
              <p className="queue-description">{record.incidentDescription}</p>
              <div className="queue-source-line"><span>{record.evidenceSources.length} {record.evidenceSources.length === 1 ? 'source' : 'sources'} attached</span><Link to={`/records/${record.id}`}>Inspect record and sources <ArrowRight size={13} /></Link></div>
              {record.evidenceSources.map((source) => <div className="queue-source-preview" key={source.id}><span>{source.sourceType.replace('_', ' ')} · {source.reviewStatus?.toLowerCase() ?? 'pending'}</span><strong>{source.title}</strong><p>{source.sourceOrganization} · {source.citationText}</p>{safeSourceUrl(source.url) && <a href={safeSourceUrl(source.url)} target="_blank" rel="noreferrer">Open source ↗</a>}{source.reviewStatus === 'PENDING' && source.submittedBy !== profile.id && <div className="evidence-review-actions"><button type="button" disabled={busy[record.id]} onClick={() => void decideEvidence(source.id, true, record.id)}>Approve source</button><button type="button" disabled={busy[record.id]} onClick={() => void decideEvidence(source.id, false, record.id)}>Reject source</button></div>}</div>)}
            </div>
            <div className="review-controls">
              <label className="field"><span className="review-comment-label"><MessageSquareText size={15} /> Reviewer rationale <span className="required">*</span></span><textarea value={comments[record.id] ?? ''} onChange={(event) => { setComments((current) => ({ ...current, [record.id]: event.target.value })); setErrors((current) => ({ ...current, [record.id]: '' })) }} placeholder="Explain what supports or limits this record..." required /></label>
              {errors[record.id] && <p className="inline-error" role="alert"><AlertCircle size={14} /> {errors[record.id]}</p>}
              {submitted[record.id] ? <div className="vote-success"><CheckCircle2 size={20} /><strong>Review recorded</strong><span>{decisions.find((item) => item.value === submitted[record.id])?.label}</span></div> : record.submittedBy !== profile.id && ['PENDING', 'IN_REVIEW'].includes(record.verificationStatus) && <div className="vote-actions">{decisions.map((decision) => <button key={decision.value} disabled={busy[record.id]} className={`vote-button vote-${decision.value.toLowerCase()}`} type="button" onClick={() => void castVote(record.id, decision.value)}>{busy[record.id] ? 'Saving…' : decision.label}</button>)}</div>}
            </div>
          </article>
        ))}
        {!records.length && <div className="empty-state">{loading ? 'Loading review queue…' : error ? 'The review queue is unavailable until the archive connection is restored.' : 'The review queue is clear. Thank you to everyone who contributes their time.'}</div>}
      </div>
      <p className="demo-review-note"><AlertCircle size={14} /> Two independent corroborating reviewer votes are required before a record becomes verified. Evidence sources are withheld from public view until approved.</p>
    </div>
  )
}

export default ReviewQueuePage
