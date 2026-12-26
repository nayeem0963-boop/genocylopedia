import { Link } from 'react-router-dom'
import VerificationPanel from '../components/VerificationPanel'
import VerificationSheet from '../components/VerificationSheet'
import EntryCheck from '../components/EntryCheck'
import ReviewFile from '../components/ReviewFile'
import { publishedRecords } from '../lib/publishedRecords'
import { blockers, fingerprint, publicRecords } from '../lib/publication'
import { setShowProposed, useShowProposed } from '../lib/stagingView'
import { useOwnerReview } from '../lib/useOwnerReview'
import { usePilotDataset } from '../lib/usePilotDataset'
import { usePresentations } from '../lib/usePresentations'

function FirstFivePage() {
  const { dataset, error } = usePilotDataset()
  const presentations = usePresentations()
  const { review, update } = useOwnerReview()
  const showProposed = useShowProposed()
  if (!dataset) return <div className="container missing-record"><p className="lead" role="status">{error || 'Loading the records…'}</p></div>

  return (
    <div className="container event-page">
      <span className="eyebrow">Second batch · private</span>
      <h1 className="page-title">{presentations.length} proposed records for your review</h1>
      <p className="lead">{publicRecords(dataset, review, presentations).length} of {presentations.length} are verified and approved. Nothing in this batch is published.</p>
      <details className="panel guide"><summary><strong>Already published: {publishedRecords.length} records.</strong> Unchanged, nothing to do.</summary>
        <ul>{publishedRecords.map((record) => <li key={record.id}><Link className="text-link" to={`/records/${record.id}`}><span lang="bn">{record.nameBn}</span> · {record.nameEn}</Link></li>)}</ul>
      </details>
      <ol className="panel guide">{presentations.map((item) => <li key={item.identityId}><a className="text-link" href="#" onClick={(event) => { event.preventDefault(); document.getElementById(item.identityId)?.scrollIntoView() }}><span lang="bn">{item.nameBn}</span> · {item.nameEn}</a>{item.differences.length > 0 && ' — needs your judgment'}</li>)}</ol>
      <p><Link className="text-link" to="/historical/batch">Batch review (for large, low-risk cohorts)</Link>. This page remains the path for anything complex, disputed or held.</p>
      <section className="panel guide">
        <h2>How to do this</h2>
        <p><strong>Clicking here never publishes anything.</strong> It records your decisions in this browser only.</p>
        <ol>
          <li><strong>Once:</strong> read the permission statement below and tick it only if it is true for this batch too (it may already be ticked from the first five).</li>
          <li><strong>Read the sheet</strong> for one person. Open the gazette page picture and the article link and compare.</li>
          <li>If the gazette row is right, press <strong>The gazette row matches</strong>. If not, press <strong>Needs correction</strong> and tell us what is wrong.</li>
          <li><strong>Tick the five boxes</strong> that you agree with, then press <strong>Mark as verified</strong>.</li>
          <li>If you want this person on the public site, press <strong>Approve for publication</strong>. If not, leave it.</li>
          <li><strong>When finished:</strong> press <strong>Download decisions</strong> and send us the file <code>owner-review.json</code>. You may stop at any point and send it.</li>
        </ol>
        <p>Not sure about something? Leave that box unticked and write to us. Changing a box removes your approval, so approve last.</p>
      </section>
      <label className="checklist"><input type="checkbox" checked={Boolean(review.reuse)} onChange={() => update((next) => { next.reuse = next.reuse ? null : { at: new Date().toISOString() } })} /> Permission: I am the archive owner and confirm that I may publish these facts from the gazette and the cited articles.</label>
      <label className="checklist"><input type="checkbox" checked={showProposed} onChange={() => setShowProposed(!showProposed)} /> Show these proposals (marked Pending) beside the published records on the home, event and search pages</label>
      <p><Link className="text-link" to="/">Home page</Link> · <Link className="text-link" to="/events/bangladesh-1971">Event page</Link></p>
      {presentations.map((item, position) => {
        const entries = dataset.entries.filter((entry) => item.sourceKeys.includes(entry.key))
        return <article className="pilot-section" id={item.identityId} key={item.identityId}>
          <h2>{position + 1}. <span lang="bn">{item.nameBn}</span> · {item.nameEn}</h2>
          <p><strong>{blockers(dataset, review, item.identityId, item).length === 0 ? 'Done: approved by you' : review.verifications[item.identityId]?.verifiedAt && review.verifications[item.identityId].fingerprint === fingerprint(item) ? 'Verified, not yet approved' : 'Not yet verified'}</strong></p>
          {item.aiReviews?.map((ai) => <aside className="panel guide" key={ai.reviewer + ai.date}>
            <strong>AI-assisted source check: {ai.result}</strong> · {ai.reviewer}, {ai.date}
            <p>{ai.note}</p>
            {ai.reviewedVersion !== fingerprint(item) && <p>The record has been edited since this check. The edits have not been re-checked by that reviewer.</p>}
            <p>This is not human verification and does not allow publication.</p>
          </aside>)}
          <VerificationSheet rows={item.sheet ?? []} />
          <h3>Public account</h3>
          <p>{item.account}</p>
          <ul>{item.citations.map((source) => <li key={source.url}><a className="text-link" href={source.url} target="_blank" rel="noreferrer">Open: {source.title} ↗</a></li>)}</ul>
          <p>{item.duplicateAssessment}</p>
          <p><Link className="text-link" to={`/records/${item.identityId}`} onClick={() => setShowProposed(true)}>See how the public page would look</Link> · <Link className="text-link" to={`/historical/records/${item.identityId}`}>All source entries</Link></p>
          {entries.filter((entry) => item.checkKeys.includes(entry.key)).map((entry) => <div key={entry.key}>
            {item.pageImage && <details className="pair-review" open><summary>Gazette page picture: find row {entry.entryNumber} on page {entry.page}</summary><img className="source-page" src={item.pageImage} alt={`Gazette page ${entry.page}`} /></details>}
            <EntryCheck entryKey={entry.key} matchLabel="The gazette row matches" />
          </div>)}
          <VerificationPanel dataset={dataset} identityId={item.identityId} presentation={item} />
        </article>
      })}
      <h2>Finished?</h2>
      <ReviewFile />
    </div>
  )
}

export default FirstFivePage
