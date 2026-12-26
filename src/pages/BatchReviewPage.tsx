import { useEffect, useState } from 'react'
import StatusBadge from '../components/StatusBadge'
import type { MartyrRecord } from '../types/archive'
import { useBatchDecision } from '../lib/useOwnerReview'
import { publishedRecords } from '../lib/publishedRecords'
import { digest } from '../lib/v2/digest'
import { loadBatch, type BatchInput } from '../lib/v2/load'
import { batchStatus, buildManifest, claimOf, identitiesOf, projectPublic, qualificationProblems, requiredReview, type BatchState } from '../lib/v2/policy'
import type { AuditResult, Manifest } from '../lib/v2/types'

const STATE_WORDS: Record<BatchState, string> = {
  held: 'Held', sample_pending: 'Sample pending', sample_failed: 'Sample failed: the whole batch is blocked',
  eligible_for_batch_approval: 'Sample passed: waiting for your batch approval', approved_pending_release: 'Approved. Not released: that needs a separate instruction',
}

/** Local only. It records what the person at the keyboard does; it approves nothing by itself. */
function BatchReviewPage() {
  const [input, setInput] = useState<BatchInput | null | undefined>(undefined)
  const [frozen, setFrozen] = useState<{ manifest: Manifest; digest: string } | null>(null)
  const [examples, setExamples] = useState<MartyrRecord[]>([])
  const [seed, setSeed] = useState('')
  const [name, setName] = useState('')
  const [drawn, setRequired] = useState<{ random: string[]; targeted: string[] } | null>(null)
  const [status, setStatus] = useState<{ state: BatchState; blockers: string[] } | null>(null)
  const { decision, save } = useBatchDecision(frozen?.digest ?? '')

  useEffect(() => {
    let active = true
    loadBatch().then(async (batch) => {
      if (!active) return
      setInput(batch)
      if (!batch) return
      const manifest = await buildManifest({ cohort: batch.cohort, candidates: batch.candidates, context: { sources: batch.sources, today: batch.today, duplicates: new Set(batch.duplicates), decisions: batch.decisions, known: identitiesOf(publishedRecords, 'published') }, calibrations: batch.calibrations, createdAt: batch.createdAt })
      const id = await digest(manifest)
      // Two examples, so the public wording can be seen before anything is released.
      const context = { sources: batch.sources, today: batch.today, duplicates: new Set<string>() }
      const shown = await Promise.all(manifest.candidates.slice(0, 2).map((entry, index) => projectPublic(batch.candidates.find((item) => item.id === entry.id)!, context, index ? 'unsampled_batch_member' : 'human_batch_sample')))
      if (active) { setExamples(shown); setFrozen({ manifest, digest: id }) }
    }).catch((error: unknown) => { console.error('Unable to prepare the batch.', error); if (active) setInput(null) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    if (!frozen || !input) return
    batchStatus(frozen.manifest, frozen.manifest, decision, input.today).then((next) => { if (active) setStatus(next) })
    if (decision) requiredReview(frozen.manifest, decision.seeds[0]).then((next) => { if (active) setRequired(next) })
    return () => { active = false }
  }, [frozen, decision, input])

  if (input === null) return <div className="container missing-record"><p className="lead">No batch is prepared on this computer.</p></div>
  if (!input || !frozen || !status) return <div className="container missing-record"><p className="lead" role="status">Preparing the batch…</p></div>

  const { manifest } = frozen
  const required = decision ? drawn : null
  const blocked = input.sources.filter((source) => qualificationProblems(source, input.today).length)
  const reviewIds = required ? [...new Set([...required.targeted, ...required.random])] : []
  const results = new Map(decision?.audit.map((item) => [item.id, item.result]))
  const codes = new Map<string, number>()
  for (const item of manifest.exceptions) for (const code of item.codes) codes.set(code, (codes.get(code) ?? 0) + 1)
  const draw = () => { if (seed.trim() && !decision) save({ schema: 'genocyclopedia.v2-decision', version: 1, manifestDigest: frozen.digest, seeds: [seed.trim()], sampleIds: [], audit: [], approval: null }) }
  const record = (id: string, result: AuditResult['result']) => {
    // A recorded failure cannot be turned into a pass; fix the data and audit the new manifest.
    if (!decision || !required || (results.has(id) && results.get(id) !== 'pass')) return
    save({ ...decision, sampleIds: required.random, approval: null, audit: [...decision.audit.filter((item) => item.id !== id), { id, result, at: new Date().toISOString() }] })
  }
  const approve = () => {
    if (!decision || status.state !== 'eligible_for_batch_approval' || !name.trim()) return
    const now = new Date()
    save({ ...decision, approval: { at: now.toISOString(), expiresAt: new Date(Date.parse(`${input!.today}T00:00:00Z`) + 30 * 86_400_000).toISOString().slice(0, 10), by: name.trim(), authority: 'owner' } })
  }
  const download = () => {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([JSON.stringify(decision, null, 2)], { type: 'application/json' }))
    link.download = 'v2-decision.json'
    link.click()
    URL.revokeObjectURL(link.href)
  }
  const tiles: [string, number | string][] = [
    ['Sources qualified', input.sources.length - blocked.length], ['Sources blocked', blocked.length], ['Candidates', input.candidates.length],
    ['Held as possible duplicates', manifest.exceptions.filter((item) => item.codes.includes('DUPLICATE_CANDIDATE')).length], ['Eligible', manifest.candidates.length], ['Held as exceptions', manifest.exceptions.length],
    ['Rows to check by hand', reviewIds.length || '—'], ['Checked', results.size], ['Already public', publishedRecords.length],
    ['Approved, awaiting release', status.state === 'approved_pending_release' ? manifest.candidates.length : 0],
  ]

  return (
    <div className="container event-page batch-page">
      <span className="eyebrow">Batch review · local only</span>
      <h1 className="page-title">{manifest.synthetic ? 'Synthetic batch (invented data)' : 'Batch awaiting your decision'}</h1>
      <p className="lead">{STATE_WORDS[status.state]}</p>
      {status.blockers.length > 0 && <p>Blockers: {status.blockers.join(', ')}</p>}
      <p>These counts describe rows in this batch. They are not numbers of people killed.</p>
      <div className="pilot-table-wrap"><table className="pilot-table"><tbody>{tiles.map(([label, value]) => <tr key={label}><th>{label}</th><td>{value}</td></tr>)}</tbody></table></div>
      <h2>Exceptions by reason</h2>
      <p>{[...codes].map(([code, total]) => `${code}: ${total}`).join(' · ') || 'None'}</p>
      <h2>Sample</h2>
      <p>Target: detect a {manifest.sampling.targetRate * 100}% error rate with {(1 - manifest.sampling.alpha) * 100}% probability (a proposed threshold awaiting your approval). Random rows per layout: {manifest.sampling.strata.map((item) => `${item.size} of ${item.population}`).join(', ')}.</p>
      {!decision && <p><label>Choose a seed (any words you like). The list above is already frozen. <input value={seed} onChange={(event) => setSeed(event.target.value)} /></label> <button type="button" className="btn btn-primary btn-small" onClick={draw}>Draw the sample</button></p>}
      {required && <div className="pilot-table-wrap"><table className="pilot-table">
        <thead><tr><th>Row</th><th>Why</th><th>Proposed fields</th><th>Source locator</th><th>Your finding, against the original page</th></tr></thead>
        <tbody>{reviewIds.map((id) => {
          const candidate = input.candidates.find((item) => item.id === id)!
          return <tr key={id}>
            <th>{id}</th><td>{required.targeted.includes(id) ? 'Edge case' : 'Random'}</td>
            <td lang="bn">{candidate.claims.map((claim) => `${claim.field}: ${claim.value ?? '—'}`).join(' · ')}</td>
            <td>{claimOf(candidate, 'category')?.evidence[0].locator}</td>
            <td>{results.get(id) && <strong>{results.get(id)} </strong>}{(['pass', 'minor', 'critical'] as const).map((result) => <button type="button" className="btn btn-secondary btn-small" key={result} onClick={() => record(id, result)}>{result}</button>)}</td>
          </tr>
        })}</tbody>
      </table></div>}
      {status.state === 'eligible_for_batch_approval' && <p><label>Your name, for the decision file only <input value={name} onChange={(event) => setName(event.target.value)} /></label> <button type="button" className="btn btn-primary btn-small" onClick={approve}>Approve this exact batch</button></p>}
      <h2>How a released record would read (the two wordings)</h2>
      {examples.map((record) => <article className="martyr-card panel" key={record.id}>
        <StatusBadge status={record.verificationStatus} basis={record.evidenceBasis} />
        <h3>{record.nameEn} · <span lang="bn">{record.nameBn}</span></h3>
        <p>{record.incidentDescription}</p>
        <p><strong>{record.verificationNote}</strong></p>
      </article>)}
      {decision && <p><button type="button" className="btn btn-secondary btn-small" onClick={download}>Download decision file</button></p>}
    </div>
  )
}

export default BatchReviewPage
