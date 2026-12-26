import { Link } from 'react-router-dom'
import { usePilotDataset } from '../lib/usePilotDataset'
import EntryCheck from './EntryCheck'
import VerificationPanel from './VerificationPanel'
import { usePresentations } from '../lib/usePresentations'

/** The source rows behind one provisional identity: source text beside the stored values. */
function PilotEntries({ identityId }: { identityId: string }) {
  const { dataset, error } = usePilotDataset()
  const presentations = usePresentations()
  if (!dataset) return error ? <p className="inline-error" role="alert">{error}</p> : null
  const entries = dataset.entries.filter((entry) => entry.identityId === identityId)
  const keys = new Set(entries.map((entry) => entry.key))
  const pairs = dataset.candidates.filter((pair) => pair.class !== 'distinct' && (keys.has(pair.a) || keys.has(pair.b)))

  return (
    <>
    <section className="detail-section">
      <span className="eyebrow">Source entries</span>
      <h2>Original and normalized text</h2>
      {entries.length > 1 && <p className="illustrative-notice">{entries.length} source entries are provisionally treated as one person. This has not been independently confirmed, and each entry is preserved below.</p>}
      {pairs.map((pair) => {
        const other = dataset.entries.find((entry) => entry.key === (keys.has(pair.a) ? pair.b : pair.a))!
        const merged = keys.has(pair.a) && keys.has(pair.b)
        return <p key={`${pair.a}|${pair.b}`}><strong>{merged ? 'Why merged' : 'Possible duplicate, kept separate'}:</strong> {merged ? '' : <><Link className="text-link" to={`/historical/records/${other.identityId}`}>{other.label} <span lang="bn">{other.nameBn}</span></Link>. </>}{pair.evidence} {pair.reasoning} Confidence: {pair.confidence}.</p>
      })}
      {entries.map((entry) => <div key={entry.key}>
        <h3>{entry.label}{entry.page ? `, page ${entry.page}` : ''} · {entry.humanChecked ? 'checked by a person' : 'not checked by a person'}</h3>
        <div className="pilot-table-wrap"><table className="pilot-table">
          <thead><tr><th>Column</th><th>Source text</th>{entry.dataset === 'gazette' && <th>As encoded in the file</th>}</tr></thead>
          <tbody>{entry.cells.map((cell) => <tr key={cell.heading}><th lang="bn">{cell.heading}</th><td lang="bn">{cell.text || 'Unavailable'}</td>{entry.dataset === 'gazette' && <td><code>{cell.encoded ?? '—'}</code></td>}</tr>)}</tbody>
        </table></div>
        <EntryCheck entryKey={entry.key} />
        <p lang="bn">Normalized: {[['নাম', entry.nameBn], ['পিতা', entry.fatherName], ['মাতা', entry.motherName], ['গ্রাম', entry.village], ['উপজেলা', entry.upazila], ['জেলা', entry.district]].map(([label, value]) => `${label}: ${value ?? 'Unavailable'}`).join(' · ')}</p>
      </div>)}
    </section>
    <VerificationPanel dataset={dataset} identityId={identityId} presentation={presentations.find((item) => item.identityId === identityId)} />
    </>
  )
}

export default PilotEntries
