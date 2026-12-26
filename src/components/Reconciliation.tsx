import { reconcile } from '../lib/reconcile'
import type { PilotDataset } from '../types/pilot'

function Reconciliation({ dataset }: { dataset: PilotDataset }) {
  const r = reconcile(dataset)
  const entryOf = new Map(dataset.entries.map((entry) => [entry.key, entry]))
  const { records, matches } = dataset.unregistered
  return (
    <section className="pilot-section" aria-labelledby="registry-reconciliation">
      <h2 id="registry-reconciliation">How the counts fit together</h2>
      <div className="pilot-table-wrap"><table className="pilot-table"><tbody>
        {([
          ['Gazette entries in the registry', r.gazetteEntries],
          ['Draft records', r.draftEntries],
          ['All source entries', r.gazetteEntries + r.draftEntries],
          ['Less entries that repeat a person already counted', r.repeatedEntries],
          ['Provisional unique individuals', r.individuals],
          ['of which found in both the gazette and the drafts', r.inBoth],
          ['of which only in the gazette', r.gazetteOnly],
          ['of which only in the drafts', r.draftOnly],
        ] as const).map(([label, value]) => <tr key={label}><th>{label}</th><td>{value}</td></tr>)}
      </tbody></table></div>
      <p>{records} more gazette records were extracted and are not in the registry. {matches.length ? `${matches.length} name resemblances with drafts were found among them. They are not merged, so some "only in the drafts" people may be in the gazette after all:` : 'No draft name resembles any of them.'}</p>
      {matches.length > 0 && <details className="pair-review"><summary>Possible matches outside the registry ({matches.length})</summary>
        <ul>{matches.map((match) => <li key={`${match.appKey}|${match.label}`}>{entryOf.get(match.appKey)?.label} <span lang="bn">{entryOf.get(match.appKey)?.nameBn}</span> and {match.label} <span lang="bn">{match.nameBn}</span> ({match.signal})</li>)}</ul>
      </details>}
    </section>
  )
}

export default Reconciliation
