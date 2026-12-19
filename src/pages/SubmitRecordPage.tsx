import { AlertTriangle, ArrowLeft, ArrowRight, Check, FilePlus2, MapPin, UserRound } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { createRecordId, PartialArchiveSubmissionError, safeSourceUrl, saveMockRecord, submitRecordToArchive, useArchiveRecords } from '../lib/archive'
import { isMockMode } from '../lib/supabase'
import type { EvidenceSource, MartyrRecord } from '../types/archive'
import { useAuth } from '../lib/authContext'

type SubmissionForm = {
  nameEn: string
  nameBn: string
  fatherName: string
  motherName: string
  district: string
  upazila: string
  village: string
  incidentDate: string
  incidentDescription: string
  sourceTitle: string
  sourceOrganization: string
  sourceType: EvidenceSource['sourceType']
  citationText: string
  sourceUrl: string
}

const initialForm: SubmissionForm = {
  nameEn: '', nameBn: '', fatherName: '', motherName: '', district: '', upazila: '', village: '',
  incidentDate: '', incidentDescription: '', sourceTitle: '', sourceOrganization: '',
  sourceType: 'ARCHIVE', citationText: '', sourceUrl: '',
}
const stepTitles = ['Identity & location', 'Incident details', 'Supporting evidence']

function SubmitRecordPage() {
  const [step, setStep] = useState(0)
  const [form, setForm] = useState<SubmissionForm>(initialForm)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState<MartyrRecord | null>(null)
  const [submittedId, setSubmittedId] = useState('')
  const [submissionWarning, setSubmissionWarning] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const { records } = useArchiveRecords()
  const { session, profile, loading: authLoading, profileError, openAuthDialog } = useAuth()
  const normalizedName = form.nameEn.trim().toLocaleLowerCase()
  const duplicates = normalizedName && form.district
    ? records.filter((record) => record.nameEn.trim().toLocaleLowerCase() === normalizedName && record.district === form.district)
    : []

  const setField = (field: keyof SubmissionForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }))
    setError('')
  }

  const continueStep = () => {
    const requiredByStep: Record<number, (keyof SubmissionForm)[]> = {
      0: ['nameEn', 'district', 'upazila'],
      1: ['incidentDescription'],
      2: ['sourceTitle', 'sourceOrganization', 'citationText'],
    }
    const missing = requiredByStep[step].find((field) => !form[field].trim())
    if (missing) {
      setError('Please complete the required fields before continuing.')
      return
    }
    setError('')
    if (step < 2) setStep((current) => current + 1)
  }

  const submitRecord = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (step !== 2) return
    const missing = (['nameEn', 'district', 'upazila', 'incidentDescription', 'sourceTitle', 'sourceOrganization', 'citationText'] as const).find((field) => !form[field].trim())
    if (missing) {
      setError('Name, district, sub-district, narrative, source title, organization, and citation are required.')
      return
    }
    if (form.sourceUrl.trim() && !safeSourceUrl(form.sourceUrl.trim())) {
      setError('Enter a valid HTTP or HTTPS source URL.')
      return
    }
    if (form.incidentDate && (form.incidentDate < '1971-01-01' || form.incidentDate > '1971-12-31')) {
      setError('The incident date must be in 1971.')
      return
    }
    if (!isMockMode) {
      if (!session || !profile) {
        setError('Sign in before submitting a record.')
        return
      }
      setSubmitting(true)
      setError('')
      try {
        const id = await submitRecordToArchive(form, session.user.id)
        setSubmittedId(id)
      } catch (cause) {
        console.error('Unable to submit a record to Supabase.', cause)
        if (cause instanceof PartialArchiveSubmissionError) {
          setSubmittedId(cause.recordId)
          setSubmissionWarning(cause.message)
        } else {
          setError(cause instanceof Error ? cause.message : 'The record could not be submitted. Please try again.')
        }
      } finally {
        setSubmitting(false)
      }
      return
    }
    const id = createRecordId()
    const evidence: EvidenceSource = {
      id: `${id}-source`,
      martyrId: id,
      title: form.sourceTitle.trim(),
      sourceOrganization: form.sourceOrganization.trim(),
      sourceType: form.sourceType,
      citationText: form.citationText.trim(),
      ...(form.sourceUrl.trim() ? { url: form.sourceUrl.trim() } : {}),
    }
    const record: MartyrRecord = {
      id,
      eventId: 'bangladesh-1971',
      nameEn: form.nameEn.trim(),
      nameBn: form.nameBn.trim() || '[Not provided]',
      fatherName: form.fatherName.trim() || undefined,
      motherName: form.motherName.trim() || undefined,
      district: form.district.trim(),
      upazila: form.upazila.trim(),
      village: form.village.trim() || undefined,
      incidentDate: form.incidentDate || undefined,
      incidentDescription: form.incidentDescription.trim(),
      verificationStatus: 'PENDING',
      evidenceSources: [evidence],
      auditLogs: [{
        id: `${id}-audit`,
        martyrId: id,
        action: 'Record submitted',
        actorLabel: 'Community contributor',
        detail: 'Awaiting initial review. Submission and source citation are illustrative until the archive is connected.',
        createdAt: new Date().toISOString(),
      }],
      createdAt: new Date().toISOString(),
    }
    saveMockRecord(record)
    setSubmitted(record)
  }

  if (submitted) {
    return (
      <div className="container submit-page">
        <div className="success-panel panel">
          <div className="success-check"><Check size={25} /></div><span className="eyebrow">Submission received</span>
          <h1 className="page-title">Thank you for preserving this record.</h1>
          <p>Your record is saved in this browser’s demo archive and marked pending. In a connected archive, it will enter initial source and duplicate checks.</p>
          <div className="success-record"><strong>{submitted.nameEn}</strong><span>{submitted.upazila}, {submitted.district} · Pending review</span></div>
          <div className="success-actions"><Link className="btn btn-primary" to={`/records/${submitted.id}`}>View submission <ArrowRight size={15} /></Link><Link className="btn btn-secondary" to="/events/bangladesh-1971">Return to event archive</Link></div>
        </div>
      </div>
    )
  }

  if (submittedId) {
    return (
      <div className="container submit-page">
        <div className="success-panel panel">
          <div className="success-check"><Check size={25} /></div><span className="eyebrow">Submission received</span>
          <h1 className="page-title">Thank you for preserving this record.</h1>
          <p>{submissionWarning || 'Your record and citation are saved in the archive. It is pending review and is not publicly visible as verified.'}</p>
          <div className="success-record"><strong>{form.nameEn}</strong><span>{form.upazila}, {form.district} · Pending review</span></div>
          <div className="success-actions"><Link className="btn btn-primary" to={`/records/${submittedId}`}>View submission <ArrowRight size={15} /></Link><Link className="btn btn-secondary" to="/events/bangladesh-1971">Return to event archive</Link></div>
        </div>
      </div>
    )
  }

  return (
    <div className="container submit-page">
      <div className="breadcrumb"><Link to="/">Archive</Link><span>/</span><span>Submit a record</span></div>
      <div className="submit-intro"><span className="eyebrow">Contribute to the archive</span><h1 className="page-title">A record begins with care.</h1><p className="lead">Share what you know, and show how it can be checked. All submissions are reviewed before they are included in public counts.</p></div>
      {!isMockMode && !session && <div className="auth-required" role="status">{authLoading ? 'Checking your account…' : <>Sign in is required to submit. <button type="button" onClick={openAuthDialog}>Sign in or create an account</button></>}</div>}
      {!isMockMode && profileError && <div className="data-error" role="alert">{profileError}</div>}
      {!isMockMode && profile && <p className="submit-account-note">Submitting as {profile.displayName} · {profile.role}</p>}
      <div className="submit-layout">
        <aside className="submit-aside panel">
          <div className="aside-icon"><FilePlus2 size={20} /></div><span className="eyebrow">Before you begin</span>
          <h2>People before numbers.</h2><p>We ask for specific, checkable references so each entry can be understood in context and corrected when needed.</p>
          <ul><li>Submit one person per record.</li><li>Use the most precise location you can support.</li><li>Include a complete source citation.</li><li>Mark uncertainty rather than guessing.</li></ul>
          <Link className="text-link" to="/methodology">Read submission standards <ArrowRight size={14} /></Link>
        </aside>
        <section className="submission-form-panel panel">
          <div className="stepper" aria-label="Submission progress">
            {stepTitles.map((title, index) => <div key={title} className={`stepper-item ${step === index ? 'current' : ''} ${step > index ? 'complete' : ''}`}><span>{step > index ? <Check size={14} /> : index + 1}</span><small>{title}</small></div>)}
          </div>
          <form onSubmit={submitRecord} noValidate>
            {step === 0 && <div className="form-step"><div className="form-step-heading"><UserRound size={20} /><div><h2>Identity & location</h2><p>Enter only details you can substantiate. English name and location are required.</p></div></div>
              <div className="two-column"><label className="field">Name (English) <span className="required">*</span><input value={form.nameEn} onChange={(event) => setField('nameEn', event.target.value)} placeholder="Name as recorded in your source" required /></label><label className="field">Name (বাংলা)<input lang="bn" value={form.nameBn} onChange={(event) => setField('nameBn', event.target.value)} placeholder="বাংলায় নাম (যদি জানা থাকে)" /></label><label className="field">Father’s name<input value={form.fatherName} onChange={(event) => setField('fatherName', event.target.value)} /></label><label className="field">Mother’s name<input value={form.motherName} onChange={(event) => setField('motherName', event.target.value)} /></label><label className="field">District <span className="required">*</span><input value={form.district} onChange={(event) => setField('district', event.target.value)} placeholder="District at the time or current name" required /></label><label className="field">Upazila / sub-district <span className="required">*</span><input value={form.upazila} onChange={(event) => setField('upazila', event.target.value)} required /></label><label className="field">Village / locality<input value={form.village} onChange={(event) => setField('village', event.target.value)} /></label></div>
              {duplicates.length > 0 && <div className="duplicate-warning"><AlertTriangle size={18} /><div><strong>Possible duplicate record</strong><p>A record with this name and district already exists. Review it before continuing.</p>{duplicates.map((record) => <Link key={record.id} to={`/records/${record.id}`}>{record.nameEn} · {record.upazila}, {record.district} <ArrowRight size={13} /></Link>)}</div></div>}
            </div>}
            {step === 1 && <div className="form-step"><div className="form-step-heading"><MapPin size={20} /><div><h2>Incident details</h2><p>Describe what is documented and distinguish it from what remains uncertain.</p></div></div><div className="two-column"><label className="field">Incident date<input type="date" min="1971-01-01" max="1971-12-31" value={form.incidentDate} onChange={(event) => setField('incidentDate', event.target.value)} /><small>Optional. If only a year or range is known, explain it below.</small></label><div className="field"><label htmlFor="event-fixed">Event</label><input id="event-fixed" value="Bangladesh Liberation War · 1971" readOnly /></div></div><label className="field form-wide">Incident details <span className="required">*</span><textarea value={form.incidentDescription} onChange={(event) => setField('incidentDescription', event.target.value)} placeholder="Summarize the event as described by your sources. Note conflicting or uncertain details." required /><small>Please avoid unsupported assumptions or graphic detail.</small></label></div>}
            {step === 2 && <div className="form-step"><div className="form-step-heading"><FilePlus2 size={20} /><div><h2>Supporting evidence & citation</h2><p>Provide enough information for another researcher to locate and assess the source.</p></div></div><div className="two-column"><label className="field">Source title <span className="required">*</span><input value={form.sourceTitle} onChange={(event) => setField('sourceTitle', event.target.value)} placeholder="Title of book, record, interview, etc." required /></label><label className="field">Source organization / author <span className="required">*</span><input value={form.sourceOrganization} onChange={(event) => setField('sourceOrganization', event.target.value)} required /></label><label className="field">Source type<select value={form.sourceType} onChange={(event) => setField('sourceType', event.target.value as EvidenceSource['sourceType'])}><option value="ARCHIVE">Archive</option><option value="GOVERNMENT">Government record</option><option value="NEWS">News</option><option value="ORAL_HISTORY">Oral history</option><option value="BOOK">Book / published work</option><option value="OTHER">Other</option></select></label><label className="field">Public URL (if available)<input type="url" value={form.sourceUrl} onChange={(event) => setField('sourceUrl', event.target.value)} placeholder="https://" /></label></div><label className="field form-wide">Full citation / locator <span className="required">*</span><textarea value={form.citationText} onChange={(event) => setField('citationText', event.target.value)} placeholder="Author, title, collection, date, page or item number, archive and access details..." required /><small>Do not include private contact information or sensitive details about living people.</small></label></div>}
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="form-controls">{step > 0 ? <button className="btn btn-secondary" type="button" onClick={() => { setStep((current) => current - 1); setError('') }}><ArrowLeft size={15} /> Back</button> : <span className="form-safety-note">Submissions begin as pending and are not counted as verified.</span>}{step < 2 ? <button key="continue" className="btn btn-primary" type="button" onClick={continueStep}>Continue <ArrowRight size={15} /></button> : <button key="submit" className="btn btn-primary" type="submit" disabled={submitting || (!isMockMode && (!session || !profile || authLoading))}>{submitting ? 'Submitting…' : 'Submit for review'} <ArrowRight size={15} /></button>}</div>
          </form>
        </section>
      </div>
    </div>
  )
}

export default SubmitRecordPage
