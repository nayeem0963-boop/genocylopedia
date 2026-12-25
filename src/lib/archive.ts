import { useEffect, useState } from 'react'
import { BANGLADESH_EVENT_ID, mockMartyrs } from '../data/mockData'
import { isMockMode, supabase } from './supabase'
import type { AuditLog, EvidenceSource, MartyrRecord, RecordAffiliation, RecordCategory, VerificationStatus } from '../types/archive'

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
  name_en: string
  name_bn: string | null
  father_name: string | null
  mother_name: string | null
  location_district: string
  location_upazila: string
  location_village: string | null
  incident_date: string | null
  incident_description: string
  category?: RecordCategory | null
  affiliation?: RecordAffiliation | null
  gazette_ref?: MartyrRecord['gazetteRef'] | null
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
      nameEn: row.name_en,
      nameBn: row.name_bn ?? '',
      fatherName: row.father_name ?? undefined,
      motherName: row.mother_name ?? undefined,
      district: row.location_district,
      upazila: row.location_upazila,
      village: row.location_village ?? undefined,
      incidentDate: row.incident_date ?? undefined,
      incidentDescription: row.incident_description,
      category: row.category ?? undefined,
      affiliation: row.affiliation ?? undefined,
      gazetteRef: row.gazette_ref ?? undefined,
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

export function useArchiveRecords() {
  const [records, setRecords] = useState<MartyrRecord[]>(() => isMockMode ? getMartyrRecords() : [])
  const [loading, setLoading] = useState(!isMockMode)
  const [error, setError] = useState('')

  useEffect(() => {
    if (isMockMode) return
    let active = true
    fetchSupabaseRecords()
      .then((items) => {
        if (active) setRecords(items)
      })
      .catch((cause: unknown) => {
        console.error('Unable to load records from Supabase.', cause)
        if (active) setError('The archive could not be loaded from Supabase. Check the project connection and read policies.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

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
