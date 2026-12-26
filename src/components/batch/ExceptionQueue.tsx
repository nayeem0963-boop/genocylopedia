import { useState } from 'react'
import { EXPLAIN } from '../../lib/v2/explain'
import type { Candidate, Manifest } from '../../lib/v2/types'

const PAGE = 20

/** Held rows with why they are held and where to look. Private: it shows source text. */
function ExceptionQueue({ manifest, candidates }: { manifest: Manifest; candidates: Candidate[] }) {
  const [search, setSearch] = useState('')
  const [code, setCode] = useState('')
  const [page, setPage] = useState(0)
  const byId = new Map(candidates.map((item) => [item.id, item]))
  const codes = [...new Set(manifest.exceptions.flatMap((item) => item.codes))].sort()
  const wanted = search.trim().toLocaleLowerCase()
  const found = manifest.exceptions.filter((item) => (!code || item.codes.includes(code as never))
    && (!wanted || `${item.id} ${byId.get(item.id)?.claims.map((claim) => `${claim.value} ${claim.evidence.map((entry) => entry.locator).join(' ')}`).join(' ')}`.toLocaleLowerCase().includes(wanted)))
  const pages = Math.max(1, Math.ceil(found.length / PAGE))
  const current = Math.min(page, pages - 1)
  return (
    <section>
      <h2>Exceptions held back ({manifest.exceptions.length})</h2>
      <p>{codes.map((item) => `${item}: ${manifest.exceptions.filter((entry) => entry.codes.includes(item)).length}`).join(' · ') || 'None'}</p>
      <p className="batch-filters">
        <label>Search <input value={search} placeholder="Row, name or locator" onChange={(event) => { setSearch(event.target.value); setPage(0) }} /></label>
        <label>Reason <select value={code} onChange={(event) => { setCode(event.target.value); setPage(0) }}><option value="">All reasons</option>{codes.map((item) => <option key={item}>{item}</option>)}</select></label>
        <span>{found.length} shown of {manifest.exceptions.length}</span>
      </p>
      {found.slice(current * PAGE, (current + 1) * PAGE).map((item) => {
        const candidate = byId.get(item.id)
        return <details className="panel exception" key={item.id}>
          <summary><strong>{item.id}</strong> {item.codes.join(', ')}</summary>
          <ul>{item.codes.map((entry) => <li key={entry}>{EXPLAIN[entry]}</li>)}</ul>
          {candidate?.checks?.failed.length ? <p>Failed checks: {candidate.checks.failed.join(', ')}</p> : null}
          <ul>{candidate?.claims.map((claim, index) => <li key={index}>{claim.field}: <span lang="bn">{claim.value ?? '—'}</span> — {claim.evidence.map((entry) => `${entry.sourceId}, ${entry.locator}`).join('; ') || 'no locator'}</li>)}</ul>
        </details>
      })}
      {pages > 1 && <p><button type="button" className="btn btn-secondary btn-small" disabled={!current} onClick={() => setPage(current - 1)}>Previous</button> Page {current + 1} of {pages} <button type="button" className="btn btn-secondary btn-small" disabled={current + 1 >= pages} onClick={() => setPage(current + 1)}>Next</button></p>}
    </section>
  )
}

export default ExceptionQueue
