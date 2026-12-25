import { usePilotDataset } from '../lib/usePilotDataset'

/** The source rows behind one provisional identity: source text beside the stored values. */
function PilotEntries({ identityId }: { identityId: string }) {
  const { dataset, error } = usePilotDataset()
  if (!dataset) return error ? <p className="inline-error" role="alert">{error}</p> : null
  const entries = dataset.entries.filter((entry) => entry.identityId === identityId)

  return (
    <section className="detail-section">
      <span className="eyebrow">Source entries</span>
      <h2>Original and normalized text</h2>
      {entries.length > 1 && <p className="illustrative-notice">{entries.length} source entries are provisionally treated as one person. This has not been independently confirmed, and each entry is preserved below.</p>}
      {entries.map((entry) => <div key={entry.entryNumber}>
        <h3>Entry {entry.entryNumber}{entry.page ? `, page ${entry.page}` : ''} · {entry.humanChecked ? 'checked by a person' : 'not checked by a person'}</h3>
        <div className="pilot-table-wrap"><table className="pilot-table">
          <thead><tr><th>Column</th><th>Source text (converted to Unicode)</th><th>As encoded in the file</th></tr></thead>
          <tbody>{entry.cells.map((cell) => <tr key={cell.heading}><th lang="bn">{cell.heading}</th><td lang="bn">{cell.text || 'Unavailable'}</td><td><code>{cell.encoded ?? '—'}</code></td></tr>)}</tbody>
        </table></div>
        <p lang="bn">Normalized: {[['নাম', entry.nameBn], ['পিতা', entry.fatherName], ['মাতা', entry.motherName], ['গ্রাম', entry.village], ['উপজেলা', entry.upazila], ['জেলা', entry.district]].map(([label, value]) => `${label}: ${value ?? 'Unavailable'}`).join(' · ')}</p>
      </div>)}
    </section>
  )
}

export default PilotEntries
