import { ArrowLeft, CalendarDays, Clipboard, MapPin, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import StatusBadge from '../components/StatusBadge'
import CategoryBadge from '../components/CategoryBadge'
import { useArchiveRecords } from '../lib/archive'

function MartyrDetailPage() {
  const { id } = useParams()
  const { records, loading, error } = useArchiveRecords()
  const record = records.find((item) => item.id === id)
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState('')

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

  return (
    <div className="container detail-page">
      <div className="breadcrumb"><Link to="/events/bangladesh-1971">Bangladesh 1971</Link><span>/</span><span>Record details</span></div>
      <Link to="/events/bangladesh-1971" className="back-link"><ArrowLeft size={15} /> Back to event records</Link>
      <div className="detail-layout">
        <div className="detail-main">
          <div className="detail-record-head">
            <div className="detail-badges"><StatusBadge status={record.verificationStatus} />{record.category && <CategoryBadge category={record.category} />}<span className="record-id">RECORD · {record.id}</span></div>
            <h1 className="page-title">{record.nameEn}</h1>
            <p className="detail-bengali" lang="bn">{record.nameBn}</p>
            <div className="detail-location"><MapPin size={16} /> {record.village ? `${record.village}, ` : ''}{record.upazila}, {record.district}, Bangladesh</div>
            {record.gazetteRef && <div className="gazette-reference"><strong>Official gazette reference</strong>{record.gazetteRef.memoNumber && <span>Memo: {record.gazetteRef.memoNumber}</span>}{record.gazetteRef.publicationDate && <span>Published: {record.gazetteRef.publicationDate}</span>}{record.gazetteRef.volume && <span>Volume: {record.gazetteRef.volume}</span>}{record.gazetteRef.sourceAgency && <span>{record.gazetteRef.sourceAgency}</span>}{record.gazetteRef.url && <a href={record.gazetteRef.url} target="_blank" rel="noreferrer">View gazette source ↗</a>}</div>}
          </div>
          <section className="detail-section">
            <div className="detail-section-title"><span className="detail-icon"><CalendarDays size={17} /></span><div><span className="eyebrow">Incident details</span><h2>What is documented</h2></div></div>
            <div className="detail-facts"><div><span>Incident date</span><strong>{record.incidentDate ? new Date(`${record.incidentDate}T00:00:00`).toLocaleDateString('en', { year: 'numeric', month: 'long', day: 'numeric' }) : 'Not specified'}</strong></div><div><span>Event</span><strong>Bangladesh Liberation War, 1971</strong></div>{record.fatherName && <div><span>Father</span><strong>{record.fatherName}</strong></div>}{record.motherName && <div><span>Mother</span><strong>{record.motherName}</strong></div>}</div>
            <p className="detail-description">{record.incidentDescription}</p>
          </section>
          <section className="detail-section">
            <div className="detail-section-title"><span className="detail-icon"><ShieldCheck size={17} /></span><div><span className="eyebrow">Evidence sources</span><h2>Evidence attached <span className="inline-count">{record.evidenceSources.length}</span></h2></div></div>
            {record.evidenceSources.length ? <div className="source-list">{record.evidenceSources.map((source) => <article className="source-item" key={source.id}><div className="source-type">{source.sourceType.replace('_', ' ')}</div><div><h3>{source.title}</h3><p>{source.sourceOrganization}{source.publicationYear ? ` · ${source.publicationYear}` : ''}</p><blockquote>{source.citationText}</blockquote>{source.url && <a className="text-link" href={source.url} target="_blank" rel="noreferrer">View source <span aria-hidden="true">↗</span></a>}</div></article>)}</div> : <div className="empty-inline">No sources have been attached yet.</div>}
          </section>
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
          <div className="illustrative-notice">{record.id.startsWith('sample-') ? 'Sample data · Names and sources on this page are illustrative placeholders.' : 'Research draft · This record has not been independently reviewed; check source URLs and details before relying on it.'}</div>
        </aside>
      </div>
    </div>
  )
}

export default MartyrDetailPage
