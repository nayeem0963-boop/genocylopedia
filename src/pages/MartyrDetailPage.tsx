import { ArrowLeft, CalendarDays, Clipboard, FilePlus2, MapPin, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import StatusBadge from '../components/StatusBadge'
import { addEvidenceToRecord, safeSourceUrl, useArchiveRecords } from '../lib/archive'
import { isMockMode } from '../lib/supabase'
import { useAuth } from '../lib/authContext'
import type { EvidenceSource } from '../types/archive'
import ArchiveDisclaimer from '../components/ArchiveDisclaimer'

function MartyrDetailPage() {
  const { id } = useParams()
  const { records, loading, error, refresh } = useArchiveRecords()
  const { session, profile, openAuthDialog } = useAuth()
  const record = records.find((item) => item.id === id)
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState('')
  const [evidenceForm, setEvidenceForm] = useState({
    sourceTitle: '', sourceOrganization: '', sourceType: 'ARCHIVE' as EvidenceSource['sourceType'],
    citationText: '', sourceUrl: '',
  })
  const [evidenceError, setEvidenceError] = useState('')
  const [evidenceMessage, setEvidenceMessage] = useState('')
  const [savingEvidence, setSavingEvidence] = useState(false)

  if (!record) {
    return <div className="container missing-record">{loading ? <p className="lead">Loading record…</p> : <><span className="eyebrow">{error ? 'Archive unavailable' : 'Record not found'}</span><h1 className="page-title">{error ? 'This record could not be loaded.' : 'This record is unavailable.'}</h1><p className="lead">{error ?? 'It may have been removed or the address may be incorrect.'}</p><Link className="btn btn-secondary" to="/events/bangladesh-1971"><ArrowLeft size={15} /> Return to the event archive</Link></>}</div>
  }

  const citation = `${record.nameEn} (${record.nameBn}), ${record.upazila}, ${record.district}, Bangladesh Liberation War archive, Genocyclopedia, record ${record.id}.`
  const copyCitation = async () => {
    try {
      const currentCitation = `${citation} Accessed ${new Date().toISOString().slice(0, 10)}.`
      await navigator.clipboard.writeText(currentCitation)
      setCopied(true)
      setCopyError('')
    } catch (error) {
      console.error('Unable to copy the citation to the clipboard.', error)
      setCopyError('Clipboard access was unavailable. Select and copy the citation text below.')
    }
  }

  const submitEvidence = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!session || !profile || !id) return
    if (!evidenceForm.sourceTitle.trim() || !evidenceForm.sourceOrganization.trim() || !evidenceForm.citationText.trim()) {
      setEvidenceError('A source title, organization, and citation are required.')
      return
    }
    if (evidenceForm.sourceUrl.trim() && !safeSourceUrl(evidenceForm.sourceUrl.trim())) {
      setEvidenceError('Enter a valid HTTP or HTTPS source URL.')
      return
    }
    setSavingEvidence(true)
    setEvidenceError('')
    setEvidenceMessage('')
    try {
      await addEvidenceToRecord(id, evidenceForm, session.user.id)
      setEvidenceForm({ sourceTitle: '', sourceOrganization: '', sourceType: 'ARCHIVE', citationText: '', sourceUrl: '' })
      setEvidenceMessage('Citation submitted. It will be visible publicly after reviewer approval.')
      refresh()
    } catch (cause) {
      console.error('Unable to attach evidence to this record.', cause)
      setEvidenceError(cause instanceof Error ? cause.message : 'The citation could not be submitted.')
    } finally {
      setSavingEvidence(false)
    }
  }

  return (
    <div className="container detail-page">
      <div className="breadcrumb"><Link to="/events/bangladesh-1971">Bangladesh 1971</Link><span>/</span><span>Record details</span></div>
      <Link to="/events/bangladesh-1971" className="back-link"><ArrowLeft size={15} /> Back to event records</Link>
      <ArchiveDisclaimer />
      <div className="detail-layout">
        <div className="detail-main">
          <div className="detail-record-head">
            <div className="detail-badges"><StatusBadge status={record.verificationStatus} /><span className="record-id">RECORD · {record.id}</span></div>
            <h1 className="page-title">{record.nameEn}</h1>
            <p className="detail-bengali" lang="bn">{record.nameBn}</p>
            <div className="detail-location"><MapPin size={16} /> {record.village ? `${record.village}, ` : ''}{record.upazila}, {record.district}, Bangladesh</div>
          </div>
          <section className="detail-section">
            <div className="detail-section-title"><span className="detail-icon"><CalendarDays size={17} /></span><div><span className="eyebrow">Incident details</span><h2>What is documented</h2></div></div>
            <div className="detail-facts"><div><span>Incident date</span><strong>{record.incidentDate ? new Date(`${record.incidentDate}T00:00:00`).toLocaleDateString('en', { year: 'numeric', month: 'long', day: 'numeric' }) : 'Not specified'}</strong></div><div><span>Event</span><strong>Bangladesh Liberation War, 1971</strong></div>{record.fatherName && <div><span>Father</span><strong>{record.fatherName}</strong></div>}{record.motherName && <div><span>Mother</span><strong>{record.motherName}</strong></div>}</div>
            <p className="detail-description">{record.incidentDescription}</p>
          </section>
          <section className="detail-section">
            <div className="detail-section-title"><span className="detail-icon"><ShieldCheck size={17} /></span><div><span className="eyebrow">Primary sources</span><h2>Evidence attached <span className="inline-count">{record.evidenceSources.length}</span></h2></div></div>
            {record.evidenceSources.length ? <div className="source-list">{record.evidenceSources.map((source) => <article className="source-item" key={source.id}><div className="source-type">{source.sourceType.replace('_', ' ')}{source.reviewStatus && source.reviewStatus !== 'APPROVED' ? ` · ${source.reviewStatus}` : ''}</div><div><h3>{source.title}</h3><p>{source.sourceOrganization}{source.publicationYear ? ` · ${source.publicationYear}` : ''}</p><blockquote>{source.citationText}</blockquote>{safeSourceUrl(source.url) && <a className="text-link" href={safeSourceUrl(source.url)} target="_blank" rel="noreferrer">View source <span aria-hidden="true">↗</span></a>}</div></article>)}</div> : <div className="empty-inline">No sources are visible yet.</div>}
          </section>
          {!isMockMode && <section className="detail-section evidence-contribute">
            <div className="detail-section-title"><span className="detail-icon"><FilePlus2 size={17} /></span><div><span className="eyebrow">Contribute a citation</span><h2>Add supporting evidence</h2></div></div>
            {session && profile ? <form onSubmit={submitEvidence}>
              <div className="two-column">
                <label className="field">Source title<input required maxLength={250} value={evidenceForm.sourceTitle} onChange={(event) => setEvidenceForm((current) => ({ ...current, sourceTitle: event.target.value }))} /></label>
                <label className="field">Source organization / author<input required maxLength={250} value={evidenceForm.sourceOrganization} onChange={(event) => setEvidenceForm((current) => ({ ...current, sourceOrganization: event.target.value }))} /></label>
                <label className="field">Source type<select value={evidenceForm.sourceType} onChange={(event) => setEvidenceForm((current) => ({ ...current, sourceType: event.target.value as EvidenceSource['sourceType'] }))}><option value="ARCHIVE">Archive</option><option value="GOVERNMENT">Government record</option><option value="NEWS">News</option><option value="ORAL_HISTORY">Oral history</option><option value="BOOK">Book / published work</option><option value="OTHER">Other</option></select></label>
                <label className="field">Public URL<input type="url" value={evidenceForm.sourceUrl} onChange={(event) => setEvidenceForm((current) => ({ ...current, sourceUrl: event.target.value }))} placeholder="https://" /></label>
              </div>
              <label className="field form-wide">Full citation / locator<textarea required maxLength={3000} value={evidenceForm.citationText} onChange={(event) => setEvidenceForm((current) => ({ ...current, citationText: event.target.value }))} placeholder="Author, title, collection, date, page or item number, archive and access details..." /></label>
              {evidenceError && <p className="form-error" role="alert">{evidenceError}</p>}
              {evidenceMessage && <p className="auth-success" role="status">{evidenceMessage}</p>}
              <button className="btn btn-primary" type="submit" disabled={savingEvidence}>{savingEvidence ? 'Submitting…' : 'Submit citation for review'}</button>
            </form> : <p className="evidence-signin"><button type="button" onClick={openAuthDialog}>Sign in</button> to submit a citation. New sources remain pending until independently reviewed.</p>}
          </section>}
          <section className="detail-section citation-section">
            <div className="detail-section-title"><span className="detail-icon"><Clipboard size={17} /></span><div><span className="eyebrow">Reference this entry</span><h2>Cite this record</h2></div></div>
            <div className="citation-box"><p>{citation}</p><button className="btn btn-secondary btn-small" onClick={copyCitation}>{copied ? 'Copied' : 'Copy citation'}</button></div>
            {copyError && <p className="inline-error" role="alert">{copyError}</p>}
          </section>
        </div>
        <aside className="detail-aside panel">
          <span className="eyebrow">Review history</span><h2>A transparent record</h2>
          <p className="aside-intro">Changes and review decisions are recorded so the archive can be checked and corrected.</p>
          <ol className="timeline">{[...record.auditLogs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((item) => <li key={item.id}><span className="timeline-dot" /><time>{new Date(item.createdAt).toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' })}</time><strong>{item.action}</strong><p>{item.detail}</p><small>{item.actorLabel}</small></li>)}</ol>
          <Link to="/methodology" className="text-link">How review works <span aria-hidden="true">→</span></Link>
          {isMockMode && <div className="illustrative-notice">Sample data · Names and sources on this page are illustrative placeholders.</div>}
        </aside>
      </div>
    </div>
  )
}

export default MartyrDetailPage
