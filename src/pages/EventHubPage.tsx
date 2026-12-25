import { ArrowLeft, ArrowRight, Filter, Search } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import MartyrCard from '../components/MartyrCard'
import { useArchiveRecords } from '../lib/archive'
import { recordCategories } from '../lib/categories'
import type { RecordCategory, VerificationStatus } from '../types/archive'
import StatusBadge from '../components/StatusBadge'

const pageSize = 24
const statuses: VerificationStatus[] = ['VERIFIED', 'IN_REVIEW', 'PENDING', 'DISPUTED', 'REJECTED']

function EventHubPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [keyword, setKeyword] = useState(searchParams.get('search') ?? '')
  const [district, setDistrict] = useState('')
  const [status, setStatus] = useState('')
  const [category, setCategory] = useState<RecordCategory | ''>('')
  const [page, setPage] = useState(0)
  const deferredKeyword = useDeferredValue(keyword.trim().toLocaleLowerCase())
  const { records: allRecords, loading, error } = useArchiveRecords()
  const districts = useMemo(() => [...new Set(allRecords.map((record) => record.district))].sort(), [allRecords])
  const filtered = useMemo(() => allRecords.filter((record) => {
    const text = `${record.nameEn} ${record.nameBn} ${record.district} ${record.upazila} ${record.village ?? ''} ${record.incidentDescription}`.toLocaleLowerCase()
    return (!deferredKeyword || text.includes(deferredKeyword))
      && (!district || record.district === district)
      && (!status || record.verificationStatus === status)
      && (!category || record.category === category)
  }), [allRecords, deferredKeyword, district, status, category])
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))

  const updateKeyword = (value: string) => {
    setKeyword(value)
    setPage(0)
    setSearchParams(value ? { search: value } : {}, { replace: true })
  }

  return (
    <div className="container event-page">
      <div className="breadcrumb"><Link to="/">Archive</Link><span>/</span><span>Bangladesh 1971</span></div>
      <section className="event-page-header">
        <div className="event-title-copy">
          <span className="eyebrow"><span className="live-dot" /> ACTIVE EVENT · SOUTH ASIA</span>
          <h1 className="page-title">Bangladesh Liberation War</h1>
          <p className="lead">An evidence-based, community-reviewed archive of people affected in 1971. Every entry is a work in progress until its sources and details have been carefully assessed.</p>
        </div>
        <div className="event-date-card"><span>DOCUMENTING</span><strong>1971</strong><small>Bangladesh</small></div>
      </section>
      <div className="event-stats-row">
        {statuses.slice(0, 4).map((item) => (
          <button key={item} type="button" className="event-stat" onClick={() => { setStatus(status === item ? '' : item); setPage(0) }}>
            <StatusBadge status={item} /><strong>{loading ? '—' : allRecords.filter((record) => record.verificationStatus === item).length}</strong>
          </button>
        ))}
        <div className="event-record-total"><strong>{loading ? '—' : allRecords.length}</strong><span>{loading ? 'loading' : 'public records'}</span></div>
      </div>
      <section className="directory-section">
        <div className="directory-heading">
          <div><span className="eyebrow">The directory</span><h2>Individual records</h2><p>Search by name, location, or details. Placeholder identities are used in this demonstration.</p></div>
          <Link to="/submit" className="btn btn-primary">Submit a record <ArrowRight size={15} /></Link>
        </div>
        <div className="filter-toolbar">
          <label className="filter-search"><Search size={17} /><input value={keyword} onChange={(event) => updateKeyword(event.target.value)} placeholder="Keyword, name, or place" aria-label="Search records" /></label>
          <label className="filter-select"><span className="sr-only">District</span><select value={district} onChange={(event) => { setDistrict(event.target.value); setPage(0) }}><option value="">All districts</option>{districts.map((item) => <option value={item} key={item}>{item}</option>)}</select></label>
          <label className="filter-select"><Filter size={15} /><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(0) }}><option value="">All statuses</option>{statuses.map((item) => <option key={item} value={item}>{item.replace('_', ' ')}</option>)}</select></label>
          <label className="filter-select"><span className="sr-only">Record category / শ্রেণি</span><select value={category} onChange={(event) => { setCategory(recordCategories.find((item) => item.value === event.target.value)?.value ?? ''); setPage(0) }}><option value="">All categories / সব শ্রেণি</option>{recordCategories.map((item) => <option key={item.value} value={item.value}>{item.en} / {item.bn}</option>)}</select></label>
          {(keyword || district || status || category) && <button className="clear-filters" type="button" onClick={() => { setKeyword(''); setDistrict(''); setStatus(''); setCategory(''); setPage(0); setSearchParams({}, { replace: true }) }}>Clear filters</button>}
        </div>
        <div className="results-caption"><span>{filtered.length} {filtered.length === 1 ? 'record' : 'records'} found</span><span>Sorted by most recently added</span></div>
        {error && <div className="data-error" role="alert">{error}</div>}
        {loading ? <div className="empty-state">Loading archive records…</div> : filtered.length ? <div className="record-grid directory-grid">{filtered.slice(page * pageSize, (page + 1) * pageSize).map((record) => <MartyrCard key={record.id} record={record} />)}</div> : <div className="empty-state"><Search size={22} /><p>{error ? 'Records are unavailable until the archive connection is restored.' : 'No records match these filters. Try another name, place, or status.'}</p></div>}
        <div className="directory-pagination"><button type="button" disabled={page === 0} onClick={() => setPage((current) => current - 1)}><ArrowLeft size={14} /> Previous</button><span>Page {page + 1} of {pageCount} · {filtered.length} records</span><button type="button" disabled={page + 1 >= pageCount} onClick={() => setPage((current) => current + 1)}>Next <ArrowRight size={14} /></button></div>
      </section>
    </div>
  )
}

export default EventHubPage
