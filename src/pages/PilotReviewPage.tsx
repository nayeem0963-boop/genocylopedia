import { useState } from 'react'
import { Link } from 'react-router-dom'
import { isSyntheticPilot } from '../lib/historicalPreview'
import { searchKey } from '../lib/search'
import { usePilotDataset } from '../lib/usePilotDataset'
import type { PilotEntry } from '../types/pilot'

const UNAVAILABLE = 'Unavailable'
const sorted = (values: (string | null)[]) => [...new Set(values.filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b, 'bn'))

function PilotReviewPage() {
  const { dataset, error } = usePilotDataset()
  const [name, setName] = useState('')
  const [district, setDistrict] = useState('')
  const [upazila, setUpazila] = useState('')

  if (!dataset) return <div className="container missing-record"><p className="lead" role="status">{error || 'Loading the pilot dataset…'}</p></div>

  const { entries, records, documents, duplicates, limitations } = dataset
  const rows = entries.filter((entry) =>
    (!name.trim() || searchKey(entry.nameBn ?? '').includes(searchKey(name)))
    && (!district || entry.district === district)
    && (!upazila || entry.upazila === upazila))
  const checked = entries.filter((entry) => entry.humanChecked).length
  const entryLink = (number: number) => entries.find((entry) => entry.entryNumber === number)?.identityId
  const pageUrl = (entry: PilotEntry) => documents[0]?.url && entry.page ? `${documents[0].url}#page=${entry.page}` : null

  return (
    <div className="container event-page">
      <span className="eyebrow">Historical pilot review{isSyntheticPilot ? ' · synthetic data' : ''}</span>
      <h1 className="page-title">Gazetted martyred intellectuals</h1>
      <p className="lead">Entries are shown as extracted from the source document. None has been historically verified or published.</p>

      <section className="pilot-section" aria-labelledby="pilot-source">
        <h2 id="pilot-source">Source document</h2>
        {documents.map((document) => <p key={document.title}><strong lang="bn">{document.title}</strong><br />{document.publisher} · dated {document.date}<br />{document.gazetteReference ?? 'No gazette reference'}<br />{document.url ? <a className="text-link" href={document.url} target="_blank" rel="noreferrer">Open the source document ↗</a> : 'No source file (synthetic data).'}</p>)}
      </section>

      <dl className="pilot-counts">
        <div><dt>Extracted source entries</dt><dd>{entries.length}</dd></div>
        <div><dt>Provisional identities</dt><dd>{records.length}</dd></div>
        <div><dt>Checked by a person</dt><dd>{checked} of {entries.length}</dd></div>
      </dl>

      <section className="pilot-section" aria-labelledby="pilot-duplicates">
        <h2 id="pilot-duplicates">Duplicate review</h2>
        {duplicates.map((pair) => {
          const id = entryLink(pair.entries[0])
          return <p key={pair.entries.join('-')}>
            <strong>Entries {pair.entries.join(' and ')}</strong>: {pair.decision === 'same' ? 'provisionally treated as one person. Not independently confirmed. Both source entries are preserved.' : pair.decision === 'distinct' ? 'judged to be different people.' : 'possible duplicate, undecided. Kept separate.'}
            {' '}Flagged because: {pair.reasons.join(', ')}.{pair.note ? ` Note: ${pair.note}` : ''} {id && <Link className="text-link" to={`/records/${id}`}>Compare</Link>}
          </p>
        })}
        {!duplicates.length && <p>No candidate duplicates.</p>}
      </section>

      <section className="pilot-section" aria-labelledby="pilot-limits">
        <h2 id="pilot-limits">Extraction limitations</h2>
        <ul>{limitations.map((item) => <li key={item}>{item}</li>)}</ul>
      </section>

      <section className="pilot-section" aria-labelledby="pilot-entries">
        <h2 id="pilot-entries">Source entries</h2>
        <p>District and upazila come from the address recorded in the source. They are not places of death.</p>
        <div className="filter-toolbar">
          <label className="filter-search"><input lang="bn" value={name} onChange={(event) => setName(event.target.value)} placeholder="বাংলা নাম / Bengali name" aria-label="Search by Bengali name" /></label>
          <label className="filter-select"><select value={district} onChange={(event) => { setDistrict(event.target.value); setUpazila('') }} aria-label="Recorded district"><option value="">All districts</option>{sorted(entries.map((entry) => entry.district)).map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="filter-select"><select value={upazila} onChange={(event) => setUpazila(event.target.value)} aria-label="Recorded upazila"><option value="">All upazilas</option>{sorted(entries.filter((entry) => !district || entry.district === district).map((entry) => entry.upazila)).map((item) => <option key={item}>{item}</option>)}</select></label>
        </div>
        <div className="results-caption" role="status"><span>{rows.length} of {entries.length} source entries</span></div>
        <div className="pilot-table-wrap">
          <table className="pilot-table">
            <thead><tr><th>Entry</th><th>Name</th><th>Recorded district</th><th>Recorded upazila</th><th>Page</th><th>Human check</th></tr></thead>
            <tbody>{rows.map((entry) => <tr key={entry.entryNumber}>
              <td>{entry.entryNumber}</td>
              <td lang="bn"><Link className="text-link" to={`/records/${entry.identityId}`}>{entry.nameBn ?? UNAVAILABLE}</Link></td>
              <td lang="bn">{entry.district ?? UNAVAILABLE}</td>
              <td lang="bn">{entry.upazila ?? UNAVAILABLE}</td>
              <td>{pageUrl(entry) ? <a className="text-link" href={pageUrl(entry)!} target="_blank" rel="noreferrer">{entry.page} ↗</a> : entry.page ?? UNAVAILABLE}</td>
              <td>{entry.humanChecked ? 'Checked' : 'Not checked'}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

export default PilotReviewPage
