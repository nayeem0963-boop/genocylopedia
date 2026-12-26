import { useEffect, useState } from 'react'
import { BANGLADESH_EVENT_ID, mockMartyrs } from '../data/mockData'
import { isHistoricalPreview, loadPilotDataset, loadPresentations } from './historicalPreview'
import { addToPublished, publicRecords, toPublicRecord, type Presentation } from './publication'
import { publishedRecords } from './publishedRecords'
import { useOwnerReview } from './useOwnerReview'
import { useShowProposed } from './stagingView'
import type { PilotDataset } from '../types/pilot'
import { isMockMode, supabase } from './supabase'
import type { AuditLog, EvidenceSource, MartyrRecord, VerificationStatus, VictimCategory } from '../types/archive'

const STORAGE_KEY = 'genocyclopedia.mock.records'

export function getMartyrRecords(): MartyrRecord[] {
  const savedRecords = window.localStorage.getItem(STORAGE_KEY)
  if (!savedRecords) return mockMartyrs

  try {
    const parsed: unknown = JSON.parse(savedRecords)
    if (Array.isArray(parsed)) return [...parsed as MartyrRecord[], ...mockMartyrs]
    console.error('Stored archive records were not an array; showing sample data instead.')
  } catch (error) {
    console.error('Could not read locally stored archive records.', error)
  }
  return mockMartyrs
}

type MartyrRow = {
  id: string
  event_id: string
  name_en: string | null
  name_bn: string | null
  father_name: string | null
  mother_name: string | null
  location_district: string | null
  location_upazila: string | null
  location_village: string | null
  incident_date: string | null
  incident_description: string | null
  birth_date?: string | null
  death_date?: string | null
  victim_categories?: VictimCategory[] | null
  verification_status: string
  created_at: string
  evidence_sources?: EvidenceRow[]
  audit_logs?: AuditRow[]
}

type EvidenceRow = {
  id: string
  martyr_id: string
  title: string
  source_organization: string
  source_type: EvidenceSource['sourceType']
  citation_text: string
  url: string | null
  publication_year: number | null
  page_number?: string | null
  gazette_reference?: string | null
  extraction_method?: string | null
  accessed_on?: string | null
}

type AuditRow = {
  id: string
  martyr_id: string
  action: string
  actor_id: string | null
  detail: string
  created_at: string
}

const verificationStatuses: VerificationStatus[] = ['VERIFIED', 'IN_REVIEW', 'PENDING', 'DISPUTED', 'REJECTED']

async function fetchSupabaseRecords(): Promise<MartyrRecord[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('martyrs')
    .select('*, evidence_sources(*), audit_logs(*)')
    .eq('event_id', BANGLADESH_EVENT_ID)
    .order('created_at', { ascending: false })
  if (error) throw error

  return ((data ?? []) as unknown as MartyrRow[]).map((row) => {
    if (!verificationStatuses.includes(row.verification_status as VerificationStatus)) {
      throw new Error(`Unknown verification status on record ${row.id}.`)
    }
    return {
      id: row.id,
      eventId: row.event_id,
      nameEn: row.name_en ?? '',
      nameBn: row.name_bn ?? '',
      fatherName: row.father_name ?? undefined,
      motherName: row.mother_name ?? undefined,
      district: row.location_district ?? '',
      upazila: row.location_upazila ?? '',
      village: row.location_village ?? undefined,
      incidentDate: row.incident_date ?? undefined,
      incidentDescription: row.incident_description ?? '',
      birthDate: row.birth_date ?? undefined,
      deathDate: row.death_date ?? undefined,
      categories: row.victim_categories ?? undefined,
      verificationStatus: row.verification_status as VerificationStatus,
      evidenceSources: (row.evidence_sources ?? []).map((source) => ({
        id: source.id,
        martyrId: source.martyr_id,
        title: source.title,
        sourceOrganization: source.source_organization,
        sourceType: source.source_type,
        citationText: source.citation_text,
        url: source.url ?? undefined,
        publicationYear: source.publication_year ?? undefined,
        pageNumber: source.page_number ?? undefined,
        gazetteReference: source.gazette_reference ?? undefined,
        extractionMethod: source.extraction_method ?? undefined,
        accessedOn: source.accessed_on ?? undefined,
      })),
      auditLogs: (row.audit_logs ?? []).map((log): AuditLog => ({
        id: log.id,
        martyrId: log.martyr_id,
        action: log.action,
        actorLabel: log.actor_id ? 'Community contributor' : 'Editorial review',
        detail: log.detail,
        createdAt: log.created_at,
      })),
      createdAt: row.created_at,
    }
  })
}

/** What the public pages show. Published records replace demonstration data entirely. */
export function useArchiveRecords() {
  // In private review the public pages are a staging copy: genuine records only, and only approved ones.
  const hasPublished = publishedRecords.length > 0
  const useLocalDemo = isMockMode && !isHistoricalPreview && !hasPublished
  // Fails closed: a connected database is read only when that is switched on deliberately, so an empty
  // published file cannot expose rows that never passed this repository's publication rules.
  const remoteAllowed = import.meta.env.VITE_SUPABASE_PUBLIC_READ === 'true'
  const [remote, setRecords] = useState<MartyrRecord[]>(() => useLocalDemo ? getMartyrRecords() : [])
  const [staging, setStaging] = useState<{ dataset: PilotDataset; presentations: Presentation[] } | null>(null)
  const [loading, setLoading] = useState(isHistoricalPreview || (!useLocalDemo && !hasPublished))
  const [error, setError] = useState('')
  const { review } = useOwnerReview()
  const showProposed = useShowProposed()

  useEffect(() => {
    if (useLocalDemo || (hasPublished && !isHistoricalPreview)) return
    let active = true
    const request = isHistoricalPreview
      ? Promise.all([loadPilotDataset(), loadPresentations()]).then(([dataset, presentations]) => { if (active) setStaging({ dataset, presentations }) })
      : (remoteAllowed ? fetchSupabaseRecords() : Promise.resolve([])).then((items) => { if (active) setRecords(items) })
    request
      .catch((cause: unknown) => {
        console.error('Unable to load archive records.', cause)
        if (active) setError(isHistoricalPreview
          ? 'The local review data could not be loaded. Run "npm run historical -- registry" again.'
          : 'The archive could not be loaded from Supabase. Check the project connection and read policies.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [useLocalDemo, hasPublished, remoteAllowed])

  let records = hasPublished ? publishedRecords : remote
  if (isHistoricalPreview) {
    records = []
    if (staging) {
      const approved = addToPublished(publishedRecords, publicRecords(staging.dataset, review, staging.presentations))
      const done = new Set(approved.map((record) => record.id))
      records = showProposed
        ? [...approved, ...staging.presentations.filter((item) => !done.has(item.identityId)).map((item) => toPublicRecord(item))]
        : approved
    }
  }

  return { records, loading, error }
}

export function saveMockRecord(record: MartyrRecord): void {
  const savedRecords = window.localStorage.getItem(STORAGE_KEY)
  let additions: MartyrRecord[] = []
  if (savedRecords) {
    try {
      const parsed: unknown = JSON.parse(savedRecords)
      if (Array.isArray(parsed)) additions = parsed as MartyrRecord[]
      else console.error('Stored archive records were not an array; replacing the invalid local data.')
    } catch (error) {
      console.error('Could not parse locally stored archive records; replacing the invalid local data.', error)
    }
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify([record, ...additions]))
}

export function createRecordId(): string {
  return `local-${Date.now()}`
}

export { BANGLADESH_EVENT_ID }
