import { ArrowLeft, ArrowRight, Filter, Search } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import MartyrCard from '../components/MartyrCard'
import { useArchiveRecords } from '../lib/archive'
import type { VerificationStatus } from '../types/archive'
import StatusBadge from '../components/StatusBadge'
import ArchiveDisclaimer from '../components/ArchiveDisclaimer'
import { isMockMode } from '../lib/supabase'
import { useAuth } from '../lib/authContext'

const pageSize = 6
const statuses: VerificationStatus[] = ['VERIFIED', 'IN_REVIEW', 'PENDING', 'DISPUTED', 'REJECTED']

function EventHubPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [keyword, setKeyword] = useState(searchParams.get('search') ?? '')
  const [district, setDistrict] = useState('')
  const [status, setStatus] = useState('')
  const [collection, setCollection] = useState('bangladesh-1971')
  const [year, setYear] = useState('')
  const [visibleCount, setVisibleCount] = useState(pageSize)
  const { records: allRecords, loading, error } = useArchiveRecords()
  const { session } = useAuth()
  const visibleStatuses = isMockMode || session ? statuses : statuses.filter((item) => item === 'VERIFIED' || item === 'IN_REVIEW')
  const districts = [...new Set(allRecords.map((record) => record.district))].sort()
  const years = [...new Set(allRecords.flatMap((record) => record.incidentDate ? [record.incidentDate.slice(0, 4)] : []))].sort()
  const filtered = allRecords.filter((record) => {
    const text = `${record.nameEn} ${record.nameBn} ${record.district} ${record.upazila} ${record.village ?? ''} ${record.incidentDescription} ${record.evidenceSources.map((source) => `${source.title} ${source.sourceOrganization} ${source.citationText}`).join(' ')}`.toLocaleLowerCase()
    return (!keyword.trim() || text.includes(keyword.trim().toLocaleLowerCase()))
      && (!district || record.district === district)
      && (!status || record.verificationStatus === status)
      && (!year || (year === 'undated' ? !record.incidentDate : record.incidentDate?.slice(0, 4) === year))
      && (!collection || record.eventId === collection)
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
          <p className="lead">An evidence-based, community-reviewed archive of people affected in 1971. Every entry is a work in progress until its sources and details have been carefully assessed.</p>
        </div>
        <div className="event-date-card"><span>DOCUMENTING</span><strong>1971</strong><small>Bangladesh</small></div>
      </section>
      <ArchiveDisclaimer />
      <div className="event-stats-row">
        {visibleStatuses.filter((item) => item !== 'REJECTED').map((item) => (
          <button key={item} type="button" className="event-stat" onClick={() => { setStatus(status === item ? '' : item); setVisibleCount(pageSize) }}>
            <StatusBadge status={item} /><strong>{loading ? '—' : allRecords.filter((record) => record.verificationStatus === item).length}</strong>
          </button>
        ))}
        <div className="event-record-total"><strong>{loading ? '—' : allRecords.length}</strong><span>{loading ? 'loading' : 'visible records'}</span></div>
      </div>
      <section className="directory-section">
        <div className="directory-heading">
          <div><span className="eyebrow">The directory</span><h2>Individual records</h2><p>Search by name, location, or source details. {isMockMode ? 'Placeholder identities are used in this demonstration.' : 'Records shown reflect your public or reviewer access.'}</p></div>
          <Link to="/submit" className="btn btn-primary">Submit a record <ArrowRight size={15} /></Link>
        </div>
        <div className="filter-toolbar">
          <label className="filter-search"><Search size={17} /><input value={keyword} onChange={(event) => updateKeyword(event.target.value)} placeholder="Keyword, name, or place" aria-label="Search records" /></label>
          <label className="filter-select"><span className="sr-only">Collection</span><select value={collection} onChange={(event) => { setCollection(event.target.value); setVisibleCount(pageSize) }}><option value="">All collections</option><option value="bangladesh-1971">Bangladesh Liberation War · 1971</option></select></label>
          <label className="filter-select"><span className="sr-only">District</span><select value={district} onChange={(event) => { setDistrict(event.target.value); setVisibleCount(pageSize) }}><option value="">All districts</option>{districts.map((item) => <option value={item} key={item}>{item}</option>)}</select></label>
          <label className="filter-select"><span className="sr-only">Timeframe</span><select value={year} onChange={(event) => { setYear(event.target.value); setVisibleCount(pageSize) }}><option value="">All timeframes</option>{years.map((item) => <option value={item} key={item}>{item}</option>)}<option value="undated">Date not specified</option></select></label>
          <label className="filter-select"><Filter size={15} /><span className="sr-only">Verification status</span><select value={status} onChange={(event) => { setStatus(event.target.value); setVisibleCount(pageSize) }}><option value="">All statuses</option>{visibleStatuses.map((item) => <option key={item} value={item}>{item.replace('_', ' ')}</option>)}</select></label>
          {(keyword || district || status || year || collection !== 'bangladesh-1971') && <button className="clear-filters" type="button" onClick={() => { setKeyword(''); setDistrict(''); setStatus(''); setYear(''); setCollection(''); setVisibleCount(pageSize); setSearchParams({}, { replace: true }) }}>Clear filters</button>}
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
