import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import ExceptionQueue from '../components/batch/ExceptionQueue'
import RowCard, { type Finding } from '../components/batch/RowCard'
import { useCalibrationSheets, type CalibrationSheet } from '../lib/useOwnerReview'
import { digest } from '../lib/v2/digest'
import { download } from '../lib/v2/download'
import { EXPLAIN } from '../lib/v2/explain'
import { blankQualification, CALIBRATION_ROWS, qualificationProblems } from '../lib/v2/policy'
import { drawSample } from '../lib/v2/sampling'
import { PUBLIC_FIELDS, type Calibration, type Candidate, type SourceQualification } from '../lib/v2/types'
import { useLoadedBatch, type Frozen } from '../lib/v2/useLoadedBatch'

interface Group { key: string; sourceId: string; documentSha256: string; layout: string; parserVersion: string; rows: Candidate[] }

function groupsOf(candidates: Candidate[]): Group[] {
  const groups = new Map<string, Group>()
  for (const candidate of candidates) {
    const evidence = candidate.claims.flatMap((claim) => claim.evidence)[0]
    if (!evidence) continue
    const key = `${evidence.documentSha256}|${candidate.layout}|${candidate.parserVersion}`
    const group = groups.get(key) ?? { key, sourceId: evidence.sourceId, documentSha256: evidence.documentSha256, layout: candidate.layout, parserVersion: candidate.parserVersion, rows: [] }
    group.rows.push(candidate)
    groups.set(key, group)
  }
  return [...groups.values()]
}

function result(group: Group, sheet: CalibrationSheet): Calibration {
  const found = Object.values(sheet.results)
  return {
    sourceId: group.sourceId, documentSha256: group.documentSha256, layout: group.layout, parserVersion: group.parserVersion, rows: found.length,
    criticalErrors: found.filter((item) => item === 'critical').length, uncorrectedErrors: found.filter((item) => item !== 'pass').length,
    approvedBy: sheet.signedBy, approvedAt: sheet.signedAt,
  }
}

function Worksheet({ group, sources }: { group: Group; sources: SourceQualification[] }) {
  const { sheets, save } = useCalibrationSheets()
  const sheet = sheets[group.key]
  const [seed, setSeed] = useState('')
  const [name, setName] = useState('')
  const [ids, setIds] = useState<string[]>([])
  const [at, setAt] = useState(0)
  const drawnSeed = sheet?.seed
  useEffect(() => {
    let active = true
    if (!drawnSeed) return
    digest(group.rows.map((item) => [item.id, item.claims]))
      .then((roster) => drawSample(group.rows.map((item) => item.id), Math.min(CALIBRATION_ROWS, group.rows.length), drawnSeed, roster))
      .then((next) => { if (active) setIds(next) })
    return () => { active = false }
  }, [group, drawnSeed])

  if (group.rows.length < CALIBRATION_ROWS) return <p>Only {group.rows.length} rows: calibration needs {CALIBRATION_ROWS}, so this group cannot be calibrated.</p>
  if (!sheet) return <p><label>Calibration seed <input value={seed} onChange={(event) => setSeed(event.target.value)} /></label> <button type="button" className="btn btn-secondary btn-small" onClick={() => { if (seed.trim()) save(group.key, { seed: seed.trim(), results: {}, signedBy: '', signedAt: '' }) }}>Draw {CALIBRATION_ROWS} rows</button></p>

  const done = ids.filter((id) => sheet.results[id]).length
  const id = ids[Math.min(at, ids.length - 1)]
  const record = (finding: Finding) => {
    if (sheet.signedBy || (sheet.results[id] && sheet.results[id] !== 'pass')) return
    if (finding !== 'pass' && !window.confirm(`Record a ${finding} error on ${id}? It cannot be changed to a pass.`)) return
    save(group.key, { ...sheet, results: { ...sheet.results, [id]: finding } })
    setAt(Math.min(at + 1, ids.length - 1))
  }
  const summary = result(group, sheet)
  return <div>
    <div className="sample-progress"><label>Compared {done} of {ids.length} <progress value={done} max={ids.length || 1} /></label><span>{summary.criticalErrors} critical · {summary.uncorrectedErrors} uncorrected errors</span></div>
    {id && !sheet.signedBy && <>
      <p><button type="button" className="btn btn-secondary btn-small" disabled={!at} onClick={() => setAt(at - 1)}>Previous row</button> Row {Math.min(at, ids.length - 1) + 1} of {ids.length} <button type="button" className="btn btn-secondary btn-small" disabled={at >= ids.length - 1} onClick={() => setAt(at + 1)}>Next row</button></p>
      <RowCard candidate={group.rows.find((item) => item.id === id)!} sources={sources} tags={['Calibration']} finding={sheet.results[id]} record={record} />
    </>}
    {done === ids.length && ids.length > 0 && !sheet.signedBy && <p><label>Your name, to sign off these results <input value={name} onChange={(event) => setName(event.target.value)} /></label> <button type="button" className="btn btn-primary btn-small" onClick={() => { if (name.trim()) save(group.key, { ...sheet, signedBy: name.trim(), signedAt: new Date().toISOString().slice(0, 10) }) }}>Sign off</button></p>}
    {sheet.signedBy && <p>Signed by {sheet.signedBy} on {sheet.signedAt}. <button type="button" className="btn btn-secondary btn-small" onClick={() => download('v2-calibration.json', JSON.stringify({ calibration: summary, seed: sheet.seed, findings: sheet.results }, null, 2))}>Download calibration file</button></p>}
  </div>
}

/** A blank form. Only facts read from the file itself are filled in; every judgement is the owner's. */
function DraftForm({ sources }: { sources: SourceQualification[] }) {
  const [index, setIndex] = useState(0)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name) ?? '').trim()
    const chosen = sources[index]
    const draft: SourceQualification = {
      ...blankQualification(chosen.sourceId), documentSha256: chosen.documentSha256, extractionVersion: chosen.extractionVersion,
      issuer: text('issuer'), title: text('title'), url: text('url'), documentDate: text('documentDate'), locatorScheme: text('locatorScheme'), scopeStatement: text('scopeStatement'),
      evidenceBasis: text('evidenceBasis') as SourceQualification['evidenceBasis'], authenticity: text('authenticity') as SourceQualification['authenticity'],
      permission: { status: text('status') as SourceQualification['permission']['status'], basis: text('basis'), evidenceRef: text('evidenceRef') },
      privacyRisk: text('privacyRisk') as SourceQualification['privacyRisk'], privacyCleared: form.get('privacyCleared') === 'on',
      allowedFields: form.getAll('allowedFields') as SourceQualification['allowedFields'], categories: form.getAll('categories') as SourceQualification['categories'],
      originGroups: text('originGroups').split(',').map((item) => item.trim()).filter(Boolean), limitations: text('limitations') ? [text('limitations')] : [],
      reviewedBy: text('reviewedBy'), reviewedAt: text('reviewedAt'), expiresAt: text('expiresAt'),
    }
    download('qualification-draft.json', JSON.stringify(draft, null, 2))
  }
  const field = (name: string, label: string, type = 'text') => <label key={name}>{label}<input name={name} type={type} autoComplete="off" /></label>
  const choose = (name: string, label: string, values: string[]) => <label>{label}<select name={name}>{values.map((value) => <option key={value}>{value}</option>)}</select></label>
  return <form className="qualification-form panel" onSubmit={submit} key={index}>
    <label>Document<select value={index} onChange={(event) => setIndex(Number(event.target.value))}>{sources.map((source, position) => <option value={position} key={position}>{source.sourceId} · {source.documentSha256.slice(0, 12) || 'no checksum'}</option>)}</select></label>
    {field('issuer', 'Publisher')}{field('title', 'Document title')}{field('url', 'Document address (https)')}{field('documentDate', 'Document date', 'date')}
    {field('locatorScheme', 'How a row is found')}{field('scopeStatement', 'What the document does and does not say')}
    {choose('evidenceBasis', 'Evidence basis', ['unknown', 'official_documented', 'institutional_documented', 'independently_corroborated', 'reported', 'disputed'])}
    {choose('authenticity', 'Authenticity', ['unknown', 'confirmed'])}
    {choose('status', 'Permission to republish', ['unknown', 'unverified', 'permission_required', 'prohibited', 'permitted'])}
    {field('basis', 'Legal basis for permission')}{field('evidenceRef', 'Where the evidence of permission is kept')}
    {choose('privacyRisk', 'Privacy risk', ['unknown', 'high', 'elevated', 'low'])}
    <label className="check"><input type="checkbox" name="privacyCleared" />Privacy is cleared</label>
    <fieldset><legend>Permitted public fields</legend>{PUBLIC_FIELDS.map((item) => <label className="check" key={item}><input type="checkbox" name="allowedFields" value={item} />{item}</label>)}</fieldset>
    <fieldset><legend>Categories in scope</legend>{['CIVILIAN_GENOCIDE_VICTIM', 'FREEDOM_FIGHTER', 'MARTYRED_INTELLECTUAL', 'OTHER_WARTIME'].map((item) => <label className="check" key={item}><input type="checkbox" name="categories" value={item} />{item}</label>)}</fieldset>
    {field('originGroups', 'Origins it copies from (comma separated)')}{field('limitations', 'Known limitations')}
    {field('reviewedBy', 'Reviewed by')}{field('reviewedAt', 'Reviewed on', 'date')}{field('expiresAt', 'Review expires', 'date')}
    <button type="submit" className="btn btn-primary btn-small">Download draft qualification</button>
  </form>
}

function Sources({ batch }: { batch: Frozen }) {
  const { input, registry, manifest } = batch
  const groups = groupsOf(input.candidates)
  const ids = [...new Set([...registry.map((item) => item.id), ...input.sources.map((item) => item.sourceId)])].sort()
  return (
    <div className="container event-page batch-page">
      <span className="eyebrow">Private · local only</span>
      <h1 className="page-title">Source qualification and calibration</h1>
      <p className="lead">{manifest.synthetic ? 'Invented sources. ' : ''}Nothing here grants permission or approves anything.</p>
      <p><Link to="/historical/batch">← Batch review</Link></p>

      <h2>Source registry</h2>
      <div className="pilot-table-wrap"><table className="pilot-table">
        <thead><tr><th>Source</th><th>Title and publisher</th><th>Registry reuse</th><th>Qualification</th></tr></thead>
        <tbody>{ids.map((id) => {
          const entry = registry.find((item) => item.id === id)
          const found = input.sources.filter((item) => item.sourceId === id)
          const ready = found.filter((item) => !qualificationProblems(item, input.today).length).length
          return <tr key={id}><th>{id}</th><td>{entry ? `${entry.title} — ${entry.publisher}` : 'Not in the registry'}</td><td>{entry?.reuse.status ?? '—'}</td><td>{found.length ? `${ready} of ${found.length} document(s) qualified` : 'None: blocked'}</td></tr>
        })}</tbody>
      </table></div>

      <h2>Documents</h2>
      {input.sources.map((source) => {
        const problems = qualificationProblems(source, input.today)
        const rows: [string, string][] = [
          ['Publisher', source.issuer], ['Document date', source.documentDate], ['Qualification version', String(source.qualificationVersion)], ['SHA-256', source.documentSha256],
          ['Extraction version', source.extractionVersion], ['Permission', source.permission.status], ['Permission basis', source.permission.basis], ['Permission evidence', source.permission.evidenceRef],
          ['Permitted public fields', source.allowedFields.join(', ')], ['Categories', source.categories.join(', ')], ['Authenticity', source.authenticity],
          ['Privacy', `${source.privacyRisk}${source.privacyCleared ? ', cleared' : ', not cleared'}`], ['Scope', source.scopeStatement], ['Limitations', source.limitations.join(' ')],
          ['Reviewed', [source.reviewedBy, source.reviewedAt].filter(Boolean).join(', ')], ['Expires', source.expiresAt], ['Revoked', source.revokedAt ?? 'No'],
        ]
        return <article className="panel document" key={`${source.sourceId}|${source.documentSha256}`}>
          <h3>{source.title || 'Untitled document'} <span className="tag">{source.sourceId}</span><span className="tag">{problems.length ? 'Blocked' : 'Qualified'}</span></h3>
          {problems.length > 0 && <ul className="blockers">{problems.map((code) => <li key={code}>{EXPLAIN[code]}</li>)}</ul>}
          <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || 'Not recorded'}</dd></div>)}</dl>
        </article>
      })}
      {input.sources.length > 0 && <><h2>Draft a qualification</h2><p>The download is a draft. Add it to <code>sources</code> in your private batch file yourself, only if you hold the evidence.</p><DraftForm sources={input.sources} /></>}

      <h2>Calibration</h2>
      {groups.map((group) => {
        const recorded = input.calibrations.filter((item) => item.documentSha256 === group.documentSha256 && item.layout === group.layout && item.parserVersion === group.parserVersion)
        return <article className="panel document" key={group.key}>
          <h3>{group.sourceId} <span className="tag">{group.layout}</span></h3>
          <p>Extraction <code>{group.parserVersion}</code> · document <code>{group.documentSha256.slice(0, 16)}</code> · {group.rows.length} rows</p>
          <p>In the batch file: {recorded.length ? recorded.map((item) => `${item.rows} rows, ${item.criticalErrors} critical, ${item.uncorrectedErrors} uncorrected, signed by ${item.approvedBy} on ${item.approvedAt}`).join('; ') : 'no calibration for this document and extraction version.'}</p>
          <details><summary>Calibration worksheet</summary><Worksheet group={group} sources={input.sources} /></details>
        </article>
      })}

      <ExceptionQueue manifest={manifest} candidates={input.candidates} />
    </div>
  )
}

function SourcesPage() {
  const batch = useLoadedBatch()
  if (typeof batch !== 'object') return <div className="container missing-record"><p className="lead" role="status">{batch ?? 'Preparing…'}</p></div>
  return <Sources batch={batch} />
}

export default SourcesPage
