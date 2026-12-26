import { Link } from 'react-router-dom'
import VerificationPanel from '../components/VerificationPanel'
import EntryCheck from '../components/EntryCheck'
import ReviewFile from '../components/ReviewFile'
import { publicRecords } from '../lib/publication'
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
      <span className="eyebrow">First publication candidates</span>
      <h1 className="page-title">Five records for your review</h1>
      <p className="lead">{publicRecords(dataset, review, presentations).length} of {presentations.length} are verified and approved. Nothing is published.</p>
      <ol>
        <li>For each record, compare the gazette row and the cited article, then press “Matches the source”.</li>
        <li>Work through the checklist and mark it verified.</li>
        <li>Confirm below that you may publish from these sources.</li>
        <li>Approve, then download your decisions and send the file back.</li>
      </ol>
      <label className="checklist"><input type="checkbox" checked={Boolean(review.reuse)} onChange={() => update((next) => { next.reuse = next.reuse ? null : { at: new Date().toISOString() } })} /> I am the archive owner and confirm that I may publish these facts from the gazette and the cited articles.</label>
      <label className="checklist"><input type="checkbox" checked={showProposed} onChange={() => setShowProposed(!showProposed)} /> Preview the proposals on the public pages (home, event page, search) before approving</label>
      <p><Link className="text-link" to="/">Home page</Link> · <Link className="text-link" to="/events/bangladesh-1971">Event page</Link></p>
      <ReviewFile />
      {presentations.map((item) => {
        const entries = dataset.entries.filter((entry) => item.sourceKeys.includes(entry.key))
        return <article className="pilot-section" key={item.identityId}>
          <h2><span lang="bn">{item.nameBn}</span> · {item.nameEn}</h2>
          <div className="pair-columns">
            <dl>
              {([['Occupation (gazette)', item.occupation], ['Father', item.fatherName], ['Mother', item.motherName], ['Village', item.village], ['Upazila', item.upazila], ['District', item.district], ['Born', item.birthDate], ['Died', item.deathDate]] as const).map(([label, value]) => <div key={label}><dt>{label}</dt><dd lang="bn">{value || 'Unavailable'}</dd></div>)}
            </dl>
            <div>
              <h3>Proposed public account</h3>
              <p>{item.account}</p>
              <h3>Sources</h3>
              <ul>{item.citations.map((source) => <li key={source.url}><a className="text-link" href={source.url} target="_blank" rel="noreferrer">{source.title} ↗</a><br />{source.text}</li>)}</ul>
              <h3>Where the sources differ or are silent</h3>
              <ul>{item.differences.map((difference) => <li key={difference}>{difference}</li>)}</ul>
              <h3>Duplicate assessment</h3>
              <p>{item.duplicateAssessment}</p>
              <p><Link className="text-link" to={`/records/${item.identityId}`} onClick={() => setShowProposed(true)}>See the proposed public page</Link> · <Link className="text-link" to={`/historical/records/${item.identityId}`}>All source entries</Link></p>
            </div>
          </div>
          {entries.filter((entry) => item.checkKeys.includes(entry.key)).map((entry) => <div key={entry.key}>
            <h3>{entry.label}, page {entry.page}: extracted text</h3>
            <div className="pilot-table-wrap"><table className="pilot-table"><tbody>{entry.cells.map((cell) => <tr key={cell.heading}><th lang="bn">{cell.heading}</th><td lang="bn">{cell.text || 'Unavailable'}</td></tr>)}</tbody></table></div>
            {item.pageImage && <details className="pair-review" open><summary>Gazette page {entry.page} as published (find serial {entry.entryNumber})</summary><img className="source-page" src={item.pageImage} alt={`Gazette page ${entry.page}`} /></details>}
            <EntryCheck entryKey={entry.key} />
          </div>)}
          <VerificationPanel dataset={dataset} identityId={item.identityId} presentation={item} />
        </article>
      })}
    </div>
  )
}

export default FirstFivePage
