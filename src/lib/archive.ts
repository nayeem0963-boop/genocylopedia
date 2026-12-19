import { useCallback, useEffect, useState } from 'react'
import { BANGLADESH_EVENT_ID, mockMartyrs } from '../data/mockData'
import { isMockMode, supabase } from './supabase'
import type { AuditLog, EvidenceSource, MartyrRecord } from '../types/archive'
import type { Database } from '../types/database'
import { useAuth } from './authContext'

const STORAGE_KEY = 'genocyclopedia.mock.records'

export function safeSourceUrl(value: string | undefined): string | undefined {
  if (!value) return undefined
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined
  } catch {
    return undefined
  }
}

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

type MartyrRow = Database['public']['Tables']['martyrs']['Row']
type EvidenceRow = Database['public']['Tables']['evidence_sources']['Row']
type AuditRow = Database['public']['Tables']['audit_logs']['Row']

async function fetchSupabaseRecords(): Promise<MartyrRecord[]> {
  if (!supabase) return []
  const { data: martyrRows, error } = await supabase
    .from('martyrs')
    .select('*')
    .eq('event_id', BANGLADESH_EVENT_ID)
    .order('created_at', { ascending: false })
  if (error) throw error

  const ids = (martyrRows ?? []).map((row) => row.id)
  if (!ids.length) return []
  const [evidenceResult, auditResult] = await Promise.all([
    supabase.from('evidence_sources').select('*').in('martyr_id', ids),
    supabase.from('audit_logs').select('*').in('martyr_id', ids).order('created_at', { ascending: false }),
  ])
  if (evidenceResult.error) throw evidenceResult.error
  if (auditResult.error) throw auditResult.error
  const evidenceByMartyr = new Map<string, EvidenceRow[]>()
  for (const source of evidenceResult.data ?? []) {
    const sources = evidenceByMartyr.get(source.martyr_id) ?? []
    sources.push(source)
    evidenceByMartyr.set(source.martyr_id, sources)
  }
  const auditByMartyr = new Map<string, AuditRow[]>()
  for (const log of auditResult.data ?? []) {
    const logs = auditByMartyr.get(log.martyr_id) ?? []
    logs.push(log)
    auditByMartyr.set(log.martyr_id, logs)
  }

  return ((martyrRows ?? []) as MartyrRow[]).map((row) => ({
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
      verificationStatus: row.verification_status,
      submittedBy: row.submitted_by,
      evidenceSources: (evidenceByMartyr.get(row.id) ?? []).map((source) => ({
        id: source.id,
        martyrId: source.martyr_id,
        title: source.title,
        sourceOrganization: source.source_organization,
        sourceType: source.source_type,
        citationText: source.citation_text,
        url: source.url ?? undefined,
        publicationYear: source.publication_year ?? undefined,
        reviewStatus: source.review_status,
        submittedBy: source.submitted_by,
      })),
      auditLogs: (auditByMartyr.get(row.id) ?? []).map((log): AuditLog => ({
        id: log.id,
        martyrId: log.martyr_id,
        action: log.action,
        actorLabel: log.actor_id ? 'Community contributor' : 'Editorial review',
        detail: log.detail,
        createdAt: log.created_at,
      })),
      createdAt: row.created_at,
    }))
}

export function useArchiveRecords() {
  const { session } = useAuth()
  const userId = session?.user.id ?? null
  const [records, setRecords] = useState<MartyrRecord[]>(() => isMockMode ? getMartyrRecords() : [])
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const [loading, setLoading] = useState(!isMockMode)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    if (isMockMode) return
    let active = true
    fetchSupabaseRecords()
      .then((items) => {
        if (active) {
          setRecords(items)
          setLoadedFor(userId)
          setError('')
        }
      })
      .catch((cause: unknown) => {
        console.error('Unable to load records from Supabase.', cause)
        if (active) {
          setRecords([])
          setLoadedFor(userId)
          setError('The archive could not be loaded from Supabase. Check the project connection and read policies.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [revision, userId])

  const refresh = useCallback(() => {
    setLoading(true)
    setError('')
    setRevision((value) => value + 1)
  }, [])
  const currentUserData = isMockMode || loadedFor === userId
  return { records: currentUserData ? records : [], loading: loading || !currentUserData, error, refresh }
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

export type RecordSubmission = {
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

export class PartialArchiveSubmissionError extends Error {
  readonly recordId: string

  constructor(recordId: string) {
    super('The record was saved, but its source citation could not be attached. Open the saved record to retry adding the citation.')
    this.name = 'PartialArchiveSubmissionError'
    this.recordId = recordId
  }
}

export async function submitRecordToArchive(input: RecordSubmission, userId: string): Promise<string> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data: record, error } = await supabase
    .from('martyrs')
    .insert({
      event_id: BANGLADESH_EVENT_ID,
      name_en: input.nameEn.trim(),
      name_bn: input.nameBn.trim() || null,
      father_name: input.fatherName.trim() || null,
      mother_name: input.motherName.trim() || null,
      location_district: input.district.trim(),
      location_upazila: input.upazila.trim(),
      location_village: input.village.trim() || null,
      incident_date: input.incidentDate || null,
      incident_description: input.incidentDescription.trim(),
      submitted_by: userId,
    })
    .select('id')
    .single()
  if (error) throw error

  const { error: evidenceError } = await supabase.from('evidence_sources').insert({
    martyr_id: record.id,
    title: input.sourceTitle.trim(),
    source_organization: input.sourceOrganization.trim(),
    source_type: input.sourceType,
    citation_text: input.citationText.trim(),
    url: input.sourceUrl.trim() || null,
    submitted_by: userId,
  })
  if (evidenceError) {
    console.error('Record was saved, but its source citation could not be attached.', evidenceError)
    throw new PartialArchiveSubmissionError(record.id)
  }
  return record.id
}

export async function addEvidenceToRecord(
  martyrId: string,
  input: Pick<RecordSubmission, 'sourceTitle' | 'sourceOrganization' | 'sourceType' | 'citationText' | 'sourceUrl'>,
  userId: string,
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('evidence_sources').insert({
    martyr_id: martyrId,
    title: input.sourceTitle.trim(),
    source_organization: input.sourceOrganization.trim(),
    source_type: input.sourceType,
    citation_text: input.citationText.trim(),
    url: input.sourceUrl.trim() || null,
    submitted_by: userId,
  })
  if (error) throw error
}

export async function castReviewerVote(
  martyrId: string,
  decision: Database['public']['Enums']['vote_decision'],
  comment: string,
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.rpc('review_martyr', {
    target_martyr_id: martyrId,
    target_decision: decision,
    target_comment: comment.trim(),
  })
  if (error) throw error
}

export async function reviewEvidence(evidenceId: string, approved: boolean, comment: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.rpc('review_evidence', {
    target_evidence_id: evidenceId,
    target_approved: approved,
    target_comment: comment.trim(),
  })
  if (error) throw error
}

export { BANGLADESH_EVENT_ID }
