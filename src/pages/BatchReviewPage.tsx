import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ExceptionQueue from '../components/batch/ExceptionQueue'
import RowCard, { type Finding } from '../components/batch/RowCard'
import StatusBadge from '../components/StatusBadge'
import { addHistory, useBatchDecision, useBatchHistory } from '../lib/useOwnerReview'
import { download } from '../lib/v2/download'
import { EXPLAIN } from '../lib/v2/explain'
import { historyBlockers } from '../lib/v2/history'
import { batchStatus, projectPublic, qualificationProblems, requiredReview, type BatchState } from '../lib/v2/policy'
import { useLoadedBatch, type Frozen } from '../lib/v2/useLoadedBatch'
import type { MartyrRecord } from '../types/archive'

const STATE_WORDS: Record<BatchState, string> = {
  held: 'Held', sample_pending: 'Sample pending', sample_failed: 'Sample failed: the whole batch is blocked',
  eligible_for_batch_approval: 'Sample passed: waiting for your batch approval', approved_pending_release: 'Approved. Not released: that needs a separate instruction',
}
const SHOW = [['all', 'All to check'], ['todo', 'Not yet checked'], ['random', 'Random sample'], ['edge', 'Targeted edge cases']] as const

/** Local only. It records what the person at the keyboard does; it approves nothing by itself. */
function BatchReview({ batch }: { batch: Frozen }) {
  const { manifest, input, history: fileHistory } = batch
  const { decision, save } = useBatchDecision(batch.digest)
  const browserHistory = useBatchHistory()
  const [seed, setSeed] = useState('')
  const [name, setName] = useState('')
  const [show, setShow] = useState<typeof SHOW[number][0]>('all')
  const [notice, setNotice] = useState('')
  const [drawn, setDrawn] = useState<{ random: string[]; targeted: string[] } | null>(null)
  const [status, setStatus] = useState<{ state: BatchState; blockers: string[] } | null>(null)
  const [examples, setExamples] = useState<MartyrRecord[]>([])

  useEffect(() => {
    let active = true
    batchStatus(manifest, manifest, decision, input.today, [fileHistory, browserHistory]).then((next) => { if (active) setStatus(next) })
    if (decision) requiredReview(manifest, decision.seeds[0]).then((next) => { if (active) setDrawn(next) })
    return () => { active = false }
  }, [manifest, input, decision, fileHistory, browserHistory])

  // Two examples, so the public wording can be seen before anything is released.
  useEffect(() => {
    let active = true
    Promise.all(manifest.candidates.slice(0, 2).map((entry, index) => projectPublic(input.candidates.find((item) => item.id === entry.id)!, batch.context, index ? 'unsampled_batch_member' : 'human_batch_sample')))
      .then((next) => { if (active) setExamples(next) })
    return () => { active = false }
  }, [batch, manifest, input])

  if (!status) return <div className="container missing-record"><p className="lead" role="status">Preparing the batch…</p></div>

  const required = decision ? drawn : null
  const ids = required ? [...new Set([...required.targeted, ...required.random])] : []
  const results = new Map(decision?.audit.map((item) => [item.id, item.result]))
  const shown = ids.filter((id) => show === 'all' || (show === 'todo' && !results.has(id)) || (show === 'random' && required!.random.includes(id)) || (show === 'edge' && required!.targeted.includes(id)))
  const done = ids.filter((id) => results.has(id)).length
  const failures = [...fileHistory, ...browserHistory].filter((event) => event.type === 'failed')
  const blocked = input.sources.filter((source) => qualificationProblems(source, input.today).length)

  const draw = async () => {
    const chosen = seed.trim()
    if (!chosen || decision) return
    const blockers = await historyBlockers(manifest, [fileHistory, browserHistory].flatMap((chain) => chain.length ? [chain] : []), chosen)
    if (blockers.length) { setNotice(blockers.map((code) => EXPLAIN[code]).join(' ')); return }
    const sample = await requiredReview(manifest, chosen)
    await addHistory(manifest, 'drawn', chosen, [])
    setDrawn(sample)
    save({ schema: 'genocyclopedia.v2-decision', version: 1, manifestDigest: batch.digest, seeds: [chosen], sampleIds: sample.random, audit: [], approval: null })
  }
  const record = (id: string, result: Finding) => {
    // A recorded failure cannot be turned into a pass; reprocess the data and audit the new batch.
    if (!decision || (results.has(id) && results.get(id) !== 'pass')) return
    // One wrong key would otherwise retire this extraction for good.
    if (result !== 'pass' && !window.confirm(`Record a ${result} error on ${id}? It cannot be undone and blocks this extraction until it is reprocessed.`)) return
    if (result !== 'pass') void addHistory(manifest, 'failed', decision.seeds[0], [id])
    save({ ...decision, approval: null, audit: [...decision.audit.filter((item) => item.id !== id), { id, result, at: new Date().toISOString() }] })
  }
  const approve = () => {
    if (!decision || status.state !== 'eligible_for_batch_approval' || !name.trim()) return
    const expiresAt = new Date(Date.parse(`${input.today}T00:00:00Z`) + 30 * 86_400_000).toISOString().slice(0, 10)
    save({ ...decision, approval: { at: new Date().toISOString(), expiresAt, by: name.trim(), authority: 'owner' } })
  }
  const tiles: [string, number | string][] = [
    ['Sources qualified', input.sources.length - blocked.length], ['Sources blocked', blocked.length], ['Candidates', input.candidates.length],
    ['Eligible', manifest.candidates.length], ['Held as exceptions', manifest.exceptions.length], ['Rows to check by hand', ids.length || '—'],
    ['Already public', batch.datasets.published.length], ['Approved, awaiting release', status.state === 'approved_pending_release' ? manifest.candidates.length : 0],
  ]

  return (
    <div className="container event-page batch-page">
      <span className="eyebrow">Batch review · local only</span>
      <h1 className="page-title">{manifest.synthetic ? 'Synthetic batch (invented data)' : 'Batch awaiting your decision'}</h1>
      <p className="lead" role="status">{STATE_WORDS[status.state]}</p>
      {status.blockers.length > 0 && <ul className="blockers">{status.blockers.map((code) => <li key={code}><strong>{code}</strong>: {EXPLAIN[code]}</li>)}</ul>}
      <p><Link to="/historical/sources">Source qualification and calibration →</Link></p>
      <p>These counts describe rows in this batch. They are not numbers of people killed.</p>
      <div className="pilot-table-wrap"><table className="pilot-table"><tbody>{tiles.map(([label, value]) => <tr key={label}><th>{label}</th><td>{value}</td></tr>)}</tbody></table></div>
      <p>Compared with: {manifest.population.map((item) => `${item.cohort} (${item.status === 'included' ? item.count : item.status.replace('_', ' ')})`).join(', ')}.</p>
      <p className="digest">Frozen batch <code>{batch.digest}</code></p>

      <h2>Sample</h2>
      <p>Policy <code>{manifest.sampling.policyVersion}</code>, <strong>awaiting owner approval</strong>: detect a {manifest.sampling.targetRate * 100}% error rate with {(1 - manifest.sampling.alpha) * 100}% probability. Random rows per document and layout: {manifest.sampling.strata.map((item) => `${item.size} of ${item.population}`).join(', ')}.</p>
      {!decision && <p><label>Choose a seed (any words you like). The list above is already frozen. <input value={seed} onChange={(event) => setSeed(event.target.value)} /></label> <button type="button" className="btn btn-primary btn-small" onClick={() => void draw()}>Draw the sample</button></p>}
      {notice && <p role="alert">{notice}</p>}
      {required && <>
        <div className="sample-progress">
          <label>Checked {done} of {ids.length} <progress value={done} max={ids.length || 1} /></label>
          <span>Random: {required.random.filter((id) => results.has(id)).length} of {required.random.length} · Edge cases: {required.targeted.filter((id) => results.has(id)).length} of {required.targeted.length}</span>
        </div>
        <p className="batch-filters">{SHOW.map(([value, label]) => <button type="button" key={value} className={`btn btn-small ${show === value ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={show === value} onClick={() => setShow(value)}>{label}</button>)}</p>
        <p>Compare each row with the original page. Keys on a focused row: P pass, M minor error, C critical error, J next, K previous. Any error blocks the batch.</p>
        {shown.map((id) => <RowCard key={id} candidate={input.candidates.find((item) => item.id === id)!} sources={input.sources} finding={results.get(id)} record={(result) => record(id, result)}
          tags={[...required.random.includes(id) ? ['Random sample'] : [], ...required.targeted.includes(id) ? ['Targeted edge case'] : []]} />)}
      </>}
      {status.state === 'eligible_for_batch_approval' && <p><label>Your name, for the decision file only <input value={name} onChange={(event) => setName(event.target.value)} /></label> <button type="button" className="btn btn-primary btn-small" onClick={approve}>Approve this exact batch</button></p>}
      {decision && <p><button type="button" className="btn btn-secondary btn-small" onClick={() => download('v2-decision.json', JSON.stringify(decision, null, 2))}>Download decision file</button></p>}

      <h2>Failed audits on record</h2>
      {failures.length ? <ul>{failures.map((event) => <li key={event.hash}>{event.at.slice(0, 16).replace('T', ' ')} · {event.failedRows.length} row(s) · seed “{event.seed}” · extraction {[...new Set(event.documents.map((item) => item.parserVersion))].join(', ')}</li>)}</ul> : <p>None.</p>}
      <p>A failure recorded in this browser stays until the browser’s storage is cleared. Download the decision file and run <code>v2-audit</code> to add it to the private history file.</p>
      {browserHistory.length > 0 && <p><button type="button" className="btn btn-secondary btn-small" onClick={() => download('v2-browser-history.json', JSON.stringify(browserHistory, null, 2))}>Download audit history</button></p>}

      <ExceptionQueue manifest={manifest} candidates={input.candidates} />

      <h2>How a released record would read (the two wordings)</h2>
      {examples.map((record) => <article className="martyr-card panel" key={record.id}>
        <StatusBadge status={record.verificationStatus} basis={record.evidenceBasis} />
        <h3>{record.nameEn} · <span lang="bn">{record.nameBn}</span></h3>
        <p>{record.incidentDescription}</p>
        <p><strong>{record.verificationNote}</strong></p>
      </article>)}
    </div>
  )
}

function BatchReviewPage() {
  const batch = useLoadedBatch()
  if (typeof batch !== 'object') return <div className="container missing-record"><p className="lead" role="status">{batch ?? 'Preparing the batch…'}</p></div>
  return <BatchReview batch={batch} />
}

export default BatchReviewPage
