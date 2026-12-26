import { useState } from 'react'
import { Link } from 'react-router-dom'
import { matchesName } from '../lib/search'
import type { PilotDataset } from '../types/pilot'

const UNAVAILABLE = 'Unavailable'
const PAGE = 50

/** Every original entry, one row each, before any consolidation. */
function SourceEntries({ dataset }: { dataset: PilotDataset }) {
  const [source, setSource] = useState<'all' | 'gazette' | 'app'>('app')
  const [name, setName] = useState('')
  const [page, setPage] = useState(0)
  const records = new Map(dataset.records.map((record) => [record.id, record]))
  const entryOf = new Map(dataset.entries.map((entry) => [entry.key, entry]))
  const rows = dataset.entries.filter((entry) => (source === 'all' || entry.dataset === source)
    && matchesName(name, [entry.nameBn ?? '', ...entry.cells.filter((cell) => cell.heading === 'English name').map((cell) => cell.text)]))
    .sort((a, b) => a.label.localeCompare(b.label, 'en', { numeric: true }))
  const pages = Math.max(1, Math.ceil(rows.length / PAGE))
  const current = Math.min(page, pages - 1)

  return (
    <section className="pilot-section" aria-labelledby="registry-entries">
      <h2 id="registry-entries">Original source entries</h2>
      <p>Draft records rarely give parents or a home address. The place shown for a draft is what it names, often where the death happened.</p>
      <div className="filter-toolbar">
        <label className="filter-select"><select value={source} onChange={(event) => { setSource(event.target.value as typeof source); setPage(0) }} aria-label="Source"><option value="app">Draft records</option><option value="gazette">Gazette entries</option><option value="all">All source entries</option></select></label>
        <label className="filter-search"><input value={name} onChange={(event) => { setName(event.target.value); setPage(0) }} placeholder="বাংলা বা English name" aria-label="Search source entries" /></label>
      </div>
      <div className="results-caption" role="status"><span>{rows.length} source entries</span></div>
      <div className="pilot-table-wrap">
        <table className="pilot-table entry-table">
          <thead><tr><th>Entry and name</th><th>Father / mother</th><th>Address or named place</th><th>Citations</th><th>Status</th><th>Possible duplicates</th></tr></thead>
          <tbody>{rows.slice(current * PAGE, (current + 1) * PAGE).map((entry) => {
            const cell = (heading: string) => entry.cells.find((item) => item.heading === heading)?.text
            const citations = entry.cells.filter((item) => item.heading.startsWith('Citation '))
            const pairs = dataset.candidates.filter((pair) => pair.class !== 'distinct' && (pair.a === entry.key || pair.b === entry.key))
            return <tr key={entry.key}>
              <td><Link className="text-link" to={`/historical/records/${entry.identityId}`}>{entry.label}</Link><div lang="bn">{entry.nameBn ?? UNAVAILABLE}</div><div>{cell('English name')}</div></td>
              <td lang="bn">{entry.fatherName ?? UNAVAILABLE}<br />{entry.motherName ?? UNAVAILABLE}</td>
              <td lang="bn">{[entry.village, entry.upazila, entry.district].map((part) => part || UNAVAILABLE).join(', ')}</td>
              <td>{entry.dataset === 'gazette'
                ? <>{dataset.documents[0]?.url ? <a className="text-link" href={dataset.documents[0].url} target="_blank" rel="noreferrer">Gazette PDF</a> : 'Gazette'}{entry.page ? `, page ${entry.page}` : ''}</>
                : <details><summary>{citations.length} unchecked</summary>{citations.map((item) => <p key={item.heading}><strong>{item.heading}</strong><br />{item.text}</p>)}</details>}</td>
              <td>{entry.humanChecked ? 'Source checked' : 'Not verified'}{records.get(entry.identityId)?.verificationStatus === 'DISPUTED' && <div>Disputed</div>}</td>
              <td>{pairs.length === 0 ? 'None proposed' : pairs.map((pair) => {
                const other = entryOf.get(pair.a === entry.key ? pair.b : pair.a)!
                return <div key={other.key}>{other.label}: {pair.class === 'confirmed' ? 'merged by rule' : pair.class === 'owner_provisional' ? 'merged by you, provisionally' : 'undecided'}</div>
              })}</td>
            </tr>
          })}</tbody>
        </table>
      </div>
      <div className="directory-pagination"><button type="button" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</button><span>Page {current + 1} of {pages}</span><button type="button" disabled={current + 1 >= pages} onClick={() => setPage(current + 1)}>Next</button></div>
    </section>
  )
}

export default SourceEntries
