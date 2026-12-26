import { ArrowLeft, CalendarDays, Clipboard, MapPin, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import PilotEntries from '../components/PilotEntries'
import StatusBadge from '../components/StatusBadge'
import CategoryBadges from '../components/CategoryBadge'
import { useArchiveRecords } from '../lib/archive'
import { displayName, placeText, sourceTypeLabel } from '../lib/display'
import { categoryLabels, reviewEnabled } from '../lib/historicalPreview'
import { usePilotDataset } from '../lib/usePilotDataset'
import { isMockMode } from '../lib/supabase'

function MartyrDetailPage() {
  const { id } = useParams()
  const { pathname } = useLocation()
  // Review pages read the review dataset; public pages read the public archive.
  const inReview = reviewEnabled && pathname.startsWith('/historical/')
  const isReview = inReview
  const archive = useArchiveRecords()
  const review = usePilotDataset(inReview)
  const records = inReview ? review.dataset?.records ?? [] : archive.records
  const loading = inReview ? !review.dataset && !review.error : archive.loading
  const error = inReview ? review.error : archive.error
  const record = records.find((item) => item.id === id)
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState('')

  if (!record) {
    return <div className="container missing-record">{loading ? <p className="lead">Loading record…</p> : <><span className="eyebrow">{error ? 'Archive unavailable' : 'Record not found'}</span><h1 className="page-title">{error ? 'This record could not be loaded.' : 'This record is unavailable.'}</h1><p className="lead">{error ?? 'It may have been removed or the address may be incorrect.'}</p><Link className="btn btn-secondary" to="/events/bangladesh-1971"><ArrowLeft size={15} /> Return to the event archive</Link></>}</div>
  }

  const citation = `${[record.nameEn, record.nameEn ? record.nameBn && `(${record.nameBn})` : record.nameBn].filter(Boolean).join(' ')}, ${placeText(record.upazila, record.district)}, Bangladesh Liberation War archive, Genocyclopedia, record ${record.id}.`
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
            <div className="detail-badges"><StatusBadge status={record.verificationStatus} basis={record.evidenceBasis} /><CategoryBadges categories={record.categories} /><span className="record-id">RECORD · {record.id}</span></div>
            <h1 className="page-title">{displayName(record)}</h1>
            {record.nameEn && <p className="detail-bengali" lang="bn">{record.nameBn}</p>}
            <div className="detail-location"><MapPin size={16} /> {record.placeKind && (record.placeKind === 'reported' ? 'Place named in the draft: ' : 'Recorded address: ')}{placeText(record.village, record.upazila, record.district)}</div>
            {record.gazetteRef && <div className="gazette-reference"><strong>Official gazette reference</strong>{record.gazetteRef.memoNumber && <span>Memo: {record.gazetteRef.memoNumber}</span>}{record.gazetteRef.publicationDate && <span>Published: {record.gazetteRef.publicationDate}</span>}{record.gazetteRef.volume && <span>Volume: {record.gazetteRef.volume}</span>}{record.gazetteRef.sourceAgency && <span>{record.gazetteRef.sourceAgency}</span>}{record.gazetteRef.url && <a href={record.gazetteRef.url} target="_blank" rel="noreferrer">View gazette source ↗</a>}</div>}
            {record.placeKind && <p>{record.placeKind === 'reported' ? 'This is not a confirmed home address. No source here gives one.' : 'This address comes from the source. It is not the place of death.'}</p>}
            {isReview && !!record.altNames?.length && <p lang="bn">Other spellings: {record.altNames.join(', ')}</p>}
          </div>
          <section className="detail-section">
            <div className="detail-section-title"><span className="detail-icon"><CalendarDays size={17} /></span><div><span className="eyebrow">Incident details</span><h2>What is documented</h2></div></div>
            {isReview ? <div className="detail-facts">{([['Profession (gazette)', record.occupation], ['Birthplace (Banglapedia)', record.birthPlace], ['Father', record.fatherName], ['Mother', record.motherName], ['Birth date', record.birthDate], ['Death date', record.deathDate], ['Place of death', undefined], ['Incident date (unverified)', record.incidentDate], ['Circumstances (unverified summary)', record.incidentDescription], ['Classification', record.categories?.map((category) => category === 'MARTYRED_INTELLECTUAL' ? 'Gazetted martyred intellectual' : categoryLabels[category]).join('; ')], ['Historical verification', 'Not verified']] as const).map(([label, value]) => <div key={label}><span>{label}</span><strong>{value || 'Unavailable'}</strong></div>)}</div> : <div className="detail-facts"><div><span>{record.incidentDateLabel ?? 'Incident date'}</span><strong>{record.incidentDate ? new Date(`${record.incidentDate}T00:00:00`).toLocaleDateString('en', { year: 'numeric', month: 'long', day: 'numeric' }) : 'Not stated in the sources'}</strong></div>{record.birthPlace && <div><span>{record.birthPlace.startsWith('Sources differ') ? 'Birthplace' : 'Birthplace (Banglapedia)'}</span><strong>{record.birthPlace}</strong></div>}{record.occupation && <div><span>Profession (as recorded in the gazette)</span><strong lang="bn">{record.occupation}</strong></div>}<div><span>Event</span><strong>Bangladesh Liberation War, 1971</strong></div>{record.fatherName && <div><span>Father</span><strong>{record.fatherName}</strong></div>}{record.motherName && <div><span>Mother</span><strong>{record.motherName}</strong></div>}{record.birthDate && <div><span>Birth date</span><strong>{record.birthDate}</strong></div>}{record.deathDate && <div><span>Death date</span><strong>{record.deathDate}</strong></div>}{record.categories && <div><span>Classification</span><strong>{record.categories.map((category) => categoryLabels[category]).join('; ')}</strong></div>}</div>}
            {!isReview && <p className="detail-description">{record.incidentDescription}</p>}
            {!isReview && record.sourceNote && <p><strong>Note on sources:</strong> {record.sourceNote}</p>}
            {!isReview && record.verificationNote && <p><strong>{record.verificationNote}</strong></p>}
          </section>
          <section className="detail-section">
            <div className="detail-section-title"><span className="detail-icon"><ShieldCheck size={17} /></span><div><span className="eyebrow">Sources and Evidence</span><h2>Evidence attached <span className="inline-count">{record.evidenceSources.length}</span></h2></div></div>
            {record.evidenceSources.length ? <div className="source-list">{record.evidenceSources.map((source) => <article className="source-item" key={source.id}><div className="source-type">{sourceTypeLabel(source.sourceType)}</div><div><h3>{source.title}</h3><p>{source.sourceOrganization}{source.publicationYear ? ` · ${source.publicationYear}` : ''}</p><blockquote>{source.citationText}</blockquote>{source.pageNumber && <p>Page {source.pageNumber}</p>}{source.gazetteReference && <p>Gazette: {source.gazetteReference}</p>}{source.accessedOn && <p>Accessed {source.accessedOn}{source.extractionMethod ? ` · extracted from ${source.extractionMethod.toUpperCase()}` : ''}</p>}{source.url && <a className="text-link" href={source.url} target="_blank" rel="noreferrer">View source <span aria-hidden="true">↗</span></a>}</div></article>)}</div> : <div className="empty-inline">No sources have been attached yet.</div>}
          </section>
          {isReview && <PilotEntries identityId={record.id} />}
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
          {isReview && <div className="illustrative-notice">Awaiting human verification · Compiled automatically from the cited sources.</div>}
          {!isReview && isMockMode && !record.placeKind && <div className="illustrative-notice">Sample data · Names and sources on this page are illustrative placeholders.</div>}
        </aside>
      </div>
    </div>
  )
}

export default MartyrDetailPage
