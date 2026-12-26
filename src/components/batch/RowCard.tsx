import type { KeyboardEvent } from 'react'
import type { Candidate, SourceQualification } from '../../lib/v2/types'

export type Finding = 'pass' | 'minor' | 'critical'
const KEYS: Record<string, Finding> = { p: 'pass', m: 'minor', c: 'critical' }
const FIELD_WORDS = { nameBn: 'Name (Bengali)', nameEn: 'Name (English)', category: 'Category', district: 'District', birthDate: 'Birth date', deathDate: 'Death date' }

/** P, M or C records a finding on the focused row; J and K move between rows. */
function keys(event: KeyboardEvent<HTMLElement>, record: (finding: Finding) => void) {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  const key = event.key.toLowerCase()
  const row = event.currentTarget
  if (KEYS[key]) { event.preventDefault(); record(KEYS[key]) }
  if (key === 'j' || key === 'k') {
    event.preventDefault()
    const rows = [...document.querySelectorAll<HTMLElement>('.review-row')]
    rows[rows.indexOf(row) + (key === 'j' ? 1 : -1)]?.focus()
  }
}

interface Props { candidate: Candidate; sources: SourceQualification[]; tags: string[]; finding?: Finding; record: (finding: Finding) => void }

/** One row, field by field, beside the source's own characters. The person compares both with the original page. */
function RowCard({ candidate, sources, tags, finding, record }: Props) {
  const evidence = candidate.claims.flatMap((claim) => claim.evidence)[0]
  const source = sources.find((item) => item.sourceId === evidence?.sourceId && item.documentSha256 === evidence.documentSha256)
  return (
    <article className={`review-row panel finding-${finding ?? 'none'}`} tabIndex={0} aria-label={`Row ${candidate.id}, ${finding ?? 'not checked'}`} onKeyDown={(event) => keys(event, record)}>
      <header><strong>{candidate.id}</strong>{tags.map((tag) => <span className="tag" key={tag}>{tag}</span>)}<span className="finding">{finding ?? 'not checked'}</span></header>
      <div className="pilot-table-wrap"><table className="pilot-table">
        <thead><tr><th>Field</th><th>Proposed value</th><th>Source text as extracted</th><th>Where to look</th></tr></thead>
        <tbody>{candidate.claims.map((claim, index) => <tr key={`${claim.field}-${index}`}>
          <th>{FIELD_WORDS[claim.field]}</th><td lang="bn">{claim.value ?? '—'}</td><td lang="bn">{claim.original}</td><td>{claim.evidence.map((item) => item.locator).join('; ')}</td>
        </tr>)}</tbody>
      </table></div>
      <footer>
        {source && <span>Original document: <a href={source.url} target="_blank" rel="noreferrer noopener">{source.title || source.sourceId}</a></span>}
        <span className="finding-buttons">{(Object.entries(KEYS)).map(([key, value]) => <button type="button" className={`btn btn-small ${finding === value ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={finding === value} key={value} onClick={() => record(value)}>{value} ({key.toUpperCase()})</button>)}</span>
      </footer>
    </article>
  )
}

export default RowCard
