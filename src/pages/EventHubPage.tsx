import { ArrowLeft, ArrowRight, Filter, Search } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import MartyrCard from '../components/MartyrCard'
import { useArchiveRecords } from '../lib/archive'
import type { VerificationStatus } from '../types/archive'
import StatusBadge from '../components/StatusBadge'
import { categoryLabels, isHistoricalPreview } from '../lib/historicalPreview'
import { matchesName } from '../lib/search'

const pageSize = 6
const statuses: VerificationStatus[] = ['VERIFIED', 'IN_REVIEW', 'PENDING', 'DISPUTED', 'REJECTED']

function EventHubPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [keyword, setKeyword] = useState(searchParams.get('search') ?? '')
  const [district, setDistrict] = useState('')
  const [status, setStatus] = useState('')
  const [category, setCategory] = useState('')
  const [upazila, setUpazila] = useState('')
  const [visibleCount, setVisibleCount] = useState(pageSize)
  const { records: allRecords, loading, error } = useArchiveRecords()
  const districts = [...new Set(allRecords.map((record) => record.district).filter(Boolean))].sort()
  const categories = [...new Set(allRecords.flatMap((record) => record.categories ?? []))].sort()
  const upazilas = [...new Set(allRecords.filter((record) => !district || record.district === district).map((record) => record.upazila).filter(Boolean))].sort()
  const filtered = allRecords.filter((record) => {
    const text = `${record.nameEn} ${record.nameBn} ${record.district} ${record.upazila} ${record.village ?? ''} ${record.incidentDescription}`.toLocaleLowerCase()
    return (!keyword.trim() || (isHistoricalPreview ? matchesName(keyword, [text, record.nameBn, ...record.altNames ?? []]) : text.includes(keyword.trim().toLocaleLowerCase())))
      && (!upazila || record.upazila === upazila)
      && (!district || record.district === district)
      && (!status || record.verificationStatus === status)
      && (!category || record.categories?.some((item) => item === category))
  })

  const updateKeyword = (value: string) => {
    setKeyword(value)
    setVisibleCount(pageSize)
    setSearchParams(value ? { search: value } : {}, { replace: true })
  }

  return (
    <div className="container event-page">
      <div className="breadcrumb"><Link to="/">Archive</Link><span>/</span><span>Bangladesh 1971</span></div>
      <section className="event-page-header">
        <div className="event-title-copy">
          <span className="eyebrow"><span className="live-dot" /> ACTIVE EVENT · SOUTH ASIA</span>
          <h1 className="page-title">Bangladesh Liberation War</h1>
          <p className="lead">{isHistoricalPreview ? 'A review view of the historical pilot. No entry here has been verified or reviewed by the community.' : 'An evidence-based, community-reviewed archive of people affected in 1971. Every entry is a work in progress until its sources and details have been carefully assessed.'}</p>
        </div>
        <div className="event-date-card"><span>DOCUMENTING</span><strong>1971</strong><small>Bangladesh</small></div>
      </section>
      <div className="event-stats-row">
        {statuses.slice(0, 4).map((item) => (
          <button key={item} type="button" className="event-stat" onClick={() => { setStatus(status === item ? '' : item); setVisibleCount(pageSize) }}>
            <StatusBadge status={item} /><strong>{loading ? '—' : allRecords.filter((record) => record.verificationStatus === item).length}</strong>
          </button>
        ))}
        <div className="event-record-total"><strong>{loading ? '—' : allRecords.length}</strong><span>{loading ? 'loading' : isHistoricalPreview ? 'provisional identities' : 'public records'}</span></div>
      </div>
      <section className="directory-section">
        <div className="directory-heading">
          <div><span className="eyebrow">The directory</span><h2>Individual records</h2><p>Search by name, location, or details.{isHistoricalPreview ? ' These records are awaiting editorial review.' : ' Placeholder identities are used in this demonstration.'}</p></div>
          <Link to="/submit" className="btn btn-primary">Submit a record <ArrowRight size={15} /></Link>
        </div>
        <div className="filter-toolbar">
          <label className="filter-search"><Search size={17} /><input value={keyword} onChange={(event) => updateKeyword(event.target.value)} placeholder="Keyword, name, or place" aria-label="Search records" /></label>
          <label className="filter-select"><span className="sr-only">District</span><select value={district} onChange={(event) => { setDistrict(event.target.value); setUpazila(''); setVisibleCount(pageSize) }}><option value="">All districts</option>{districts.map((item) => <option value={item} key={item}>{item}</option>)}</select></label>
          {isHistoricalPreview && <label className="filter-select"><span className="sr-only">Upazila</span><select value={upazila} onChange={(event) => { setUpazila(event.target.value); setVisibleCount(pageSize) }}><option value="">All upazilas</option>{upazilas.map((item) => <option value={item} key={item}>{item}</option>)}</select></label>}
          <label className="filter-select"><Filter size={15} /><select value={status} onChange={(event) => { setStatus(event.target.value); setVisibleCount(pageSize) }}><option value="">All statuses</option>{statuses.map((item) => <option key={item} value={item}>{item.replace('_', ' ')}</option>)}</select></label>
          {categories.length > 0 && <label className="filter-select"><span className="sr-only">Classification</span><select value={category} onChange={(event) => { setCategory(event.target.value); setVisibleCount(pageSize) }}><option value="">All classifications</option>{categories.map((item) => <option value={item} key={item}>{categoryLabels[item]}</option>)}</select></label>}
          {(keyword || district || upazila || status || category) && <button className="clear-filters" type="button" onClick={() => { setKeyword(''); setDistrict(''); setUpazila(''); setStatus(''); setCategory(''); setVisibleCount(pageSize); setSearchParams({}, { replace: true }) }}>Clear filters</button>}
        </div>
        <div className="results-caption"><span>{filtered.length} {filtered.length === 1 ? 'record' : 'records'} found</span><span>Sorted by most recently added</span></div>
        {error && <div className="data-error" role="alert">{error}</div>}
        {loading ? <div className="empty-state">Loading archive records…</div> : filtered.length ? <div className="record-grid directory-grid">{filtered.slice(0, visibleCount).map((record) => <MartyrCard key={record.id} record={record} />)}</div> : <div className="empty-state"><Search size={22} /><p>{error ? 'Records are unavailable until the archive connection is restored.' : 'No records match these filters. Try another name, place, or status.'}</p></div>}
        {filtered.length > visibleCount && <div className="pagination-row"><span>Showing {visibleCount} of {filtered.length}</span><button className="btn btn-secondary" onClick={() => setVisibleCount((count) => count + pageSize)}>Load more records <ArrowRight size={14} /></button></div>}
        <div className="directory-pagination"><button type="button" disabled><ArrowLeft size={14} /> Previous</button><span>Page 1 of {Math.max(1, Math.ceil(filtered.length / pageSize))}</span><button type="button" disabled={filtered.length <= visibleCount} onClick={() => setVisibleCount((count) => count + pageSize)}>Next <ArrowRight size={14} /></button></div>
      </section>
    </div>
  )
}

export default EventHubPage
