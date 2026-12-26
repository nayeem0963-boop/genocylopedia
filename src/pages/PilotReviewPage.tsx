import { useState } from 'react'
import { Link } from 'react-router-dom'
import PairReview from '../components/PairReview'
import Reconciliation from '../components/Reconciliation'
import ReviewFile from '../components/ReviewFile'
import SourceEntries from '../components/SourceEntries'
import StatusBadge from '../components/StatusBadge'
import { isSyntheticPilot } from '../lib/historicalPreview'
import { publicRecords } from '../lib/publication'
import { usePresentations } from '../lib/usePresentations'
import { matchesName } from '../lib/search'
import { useOwnerReview } from '../lib/useOwnerReview'
import { usePilotDataset } from '../lib/usePilotDataset'
import type { RegistryCandidate } from '../types/pilot'

const UNAVAILABLE = 'Unavailable'
const sorted = (values: string[]) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'bn'))
const PAGE = 50

const CLASSES: [RegistryCandidate['class'], string, string][] = [
  ['owner_provisional', 'Owner’s provisional merge', 'Merged on the archive owner’s decision. Not independently confirmed.'],
  ['probable', 'Probable duplicates', 'Kept separate until a person decides.'],
  ['possible', 'Possible duplicates', 'Kept separate until a person decides.'],
  ['insufficient', 'Insufficient evidence', 'Kept separate. There is not enough to compare.'],
  ['confirmed', 'Merged by rule', 'An AI session judged these under an evidence rule. No person has confirmed them.'],
  ['distinct', 'Judged distinct', 'Similar names, different people.'],
]

function PilotReviewPage() {
  const { dataset, error } = usePilotDataset()
  const [name, setName] = useState('')
  const [district, setDistrict] = useState('')
  const [upazila, setUpazila] = useState('')
  const [shown, setShown] = useState(PAGE)
  const { review } = useOwnerReview()
  const presentations = usePresentations()

  if (!dataset) return <div className="container missing-record"><p className="lead" role="status">{error || 'Loading the registry…'}</p></div>

  const { entries, records, documents, candidates, counts, limitations } = dataset
  const entriesOf = new Map(records.map((record) => [record.id, entries.filter((entry) => entry.identityId === record.id)]))
  const entryOf = new Map(entries.map((entry) => [entry.key, entry]))
  const open = new Set(candidates.filter((pair) => ['probable', 'possible', 'insufficient'].includes(pair.class)).flatMap((pair) => [pair.a, pair.b].map((key) => entryOf.get(key)!.identityId)))
  const rows = records.filter((record) =>
    matchesName(name, [record.nameBn, record.nameEn, ...record.altNames ?? []])
    && (!district || record.district === district)
    && (!upazila || record.upazila === upazila))
  const reset = () => setShown(PAGE)
  const checkedIndividuals = records.filter((record) => entriesOf.get(record.id)!.every((entry) => entry.humanChecked || review.checks[entry.key]?.status === 'matches')).length

  return (
    <div className="container event-page">
      <span className="eyebrow">Master victim registry{isSyntheticPilot ? ' · synthetic data' : ''}</span>
      <h1 className="page-title">Historical review</h1>
      <p className="lead">One line per individual, with every source entry kept behind it. Nothing has been verified by a person or published.</p>

      <dl className="pilot-counts">
        {([
          ['Original source entries', counts.sourceEntries],
          ['Provisional unique individuals', counts.identities],
          ['Entries merged by rule (not human-confirmed)', counts.confirmedDuplicateEntries],
          ['Owner’s provisional merges', counts.ownerProvisionalMerges],
          ['Probable duplicate candidates', counts.probableCandidates],
          ['All unresolved candidate pairs', counts.unresolvedCandidates],
          ['Individuals fully checked against sources by you', checkedIndividuals],
          ['Historically verified', counts.humanVerified],
          ['Verified and approved, ready to publish', publicRecords(dataset, review, presentations).length],
          ['Publicly published', 0],
        ] as const).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <p>These count entries in this review dataset only, not the public archive and not the number of people killed in 1971. {counts.sourceEntries} source entries = {entries.filter((entry) => entry.dataset === 'gazette').length} gazette entries + {entries.filter((entry) => entry.dataset === 'app').length} draft records.</p>
      <ReviewFile />
      <Reconciliation dataset={dataset} />
      <SourceEntries dataset={dataset} />

      <section className="pilot-section" aria-labelledby="registry-individuals">
        <h2 id="registry-individuals">Individuals</h2>
        <p>For gazette entries, district and upazila are the recorded address. For draft-only records they are the place the draft names.</p>
        <div className="filter-toolbar">
          <label className="filter-search"><input value={name} onChange={(event) => { setName(event.target.value); reset() }} placeholder="বাংলা বা English name" aria-label="Search by name" /></label>
          <label className="filter-select"><select value={district} onChange={(event) => { setDistrict(event.target.value); setUpazila(''); reset() }} aria-label="District"><option value="">All districts</option>{sorted(records.map((record) => record.district)).map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="filter-select"><select value={upazila} onChange={(event) => { setUpazila(event.target.value); reset() }} aria-label="Upazila"><option value="">All upazilas</option>{sorted(records.filter((record) => !district || record.district === district).map((record) => record.upazila)).map((item) => <option key={item}>{item}</option>)}</select></label>
        </div>
        <div className="results-caption" role="status"><span>{rows.length} of {records.length} individuals</span></div>
        <div className="pilot-table-wrap">
          <table className="pilot-table">
            <thead><tr><th>Name</th><th>District</th><th>Upazila</th><th>Source entries</th><th>Status</th></tr></thead>
            <tbody>{rows.slice(0, shown).map((record) => <tr key={record.id}>
              <td lang="bn"><Link className="text-link" to={`/historical/records/${record.id}`}>{record.nameBn || UNAVAILABLE}</Link>{record.nameEn && <div lang="en">{record.nameEn}</div>}</td>
              <td lang="bn">{record.district || UNAVAILABLE}</td>
              <td lang="bn">{record.upazila || UNAVAILABLE}</td>
              <td>{entriesOf.get(record.id)!.map((entry) => entry.label).join(', ')}</td>
              <td><StatusBadge status={record.verificationStatus} />{open.has(record.id) && <div>Possible duplicate</div>}</td>
            </tr>)}</tbody>
          </table>
        </div>
        {rows.length > shown && <div className="pagination-row"><span>Showing {shown} of {rows.length}</span><button className="btn btn-secondary" type="button" onClick={() => setShown((count) => count + PAGE)}>Show more</button></div>}
      </section>

      <section className="pilot-section" aria-labelledby="registry-duplicates">
        <h2 id="registry-duplicates">Duplicate review</h2>
        {CLASSES.map(([type, title, note]) => {
          const pairs = candidates.filter((pair) => pair.class === type)
          return <details key={type}>
            <summary><strong>{title}</strong> ({pairs.length}). {note}</summary>
            {pairs.map((pair) => <PairReview key={`${pair.a}|${pair.b}`} pair={pair} a={entryOf.get(pair.a)!} b={entryOf.get(pair.b)!} />)}
          </details>
        })}
      </section>

      <section className="pilot-section" aria-labelledby="registry-sources">
        <h2 id="registry-sources">Datasets</h2>
        {documents.map((document) => <p key={document.title}><strong lang="bn">{document.title}</strong><br />{document.publisher} · dated {document.date}<br />{document.gazetteReference ?? 'No gazette reference'}<br />{document.url ? <a className="text-link" href={document.url} target="_blank" rel="noreferrer">Open the source document ↗</a> : 'No source file (synthetic data).'}<br />{entries.filter((entry) => entry.dataset === 'gazette').length} entries</p>)}
        <p><strong>Draft records from pull request 2</strong><br />{entries.filter((entry) => entry.dataset === 'app').length} entries, each with its own citations. The citations have not been checked.</p>
        <h2>Limitations</h2>
        <ul>{limitations.map((item) => <li key={item}>{item}</li>)}</ul>
      </section>
    </div>
  )
}

export default PilotReviewPage
