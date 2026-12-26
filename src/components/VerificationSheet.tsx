import type { Presentation } from '../lib/publication'

/** Proposed value beside what the source says, so a difference is visible at a glance. */
function VerificationSheet({ rows }: { rows: NonNullable<Presentation['sheet']> }) {
  return (
    <div className="pilot-table-wrap">
      <table className="pilot-table sheet-table">
        <thead><tr><th>Field</th><th>Proposed record</th><th>What the source says</th><th>Source</th><th>AI-assisted comparison</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.field} className={row.judgment ? 'needs-judgment' : undefined}>
          <th>{row.field}</th><td lang="bn">{row.proposed}</td><td lang="bn">{row.original}</td><td>{row.source}</td>
          <td>{row.result}{row.judgment && <div><strong>Your judgment: </strong>{row.judgment}</div>}</td>
        </tr>)}</tbody>
      </table>
    </div>
  )
}

export default VerificationSheet
