import type { EvidenceType, VerificationStatus, VerificationVote } from './archive'

export type UserRole = 'member' | 'reviewer' | 'admin'
export type EvidenceReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

type Table<Row, Insert, Update> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: []
}

type EventRow = {
  id: string
  slug: string
  name: string
  region: string
  start_year: number
  end_year: number
  summary: string
  status: 'ACTIVE' | 'ARCHIVED'
  created_at: string
}

type ProfileRow = {
  id: string
  display_name: string
  affiliation: string | null
  is_reviewer: boolean
  role: UserRole
  created_at: string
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
  verification_status: VerificationStatus
  submitted_by: string
  created_at: string
  updated_at: string
}

type EvidenceRow = {
  id: string
  martyr_id: string
  title: string
  source_organization: string
  source_type: EvidenceType
  citation_text: string
  url: string | null
  publication_year: number | null
  submitted_by: string
  review_status: EvidenceReviewStatus
  created_at: string
}

type VoteRow = {
  id: string
  martyr_id: string
  reviewer_id: string
  decision: VerificationVote['decision']
  comment: string
  created_at: string
}

type AuditRow = {
  id: string
  martyr_id: string
  actor_id: string | null
  action: string
  detail: string
  created_at: string
}

export interface Database {
  public: {
    Tables: {
      events: Table<EventRow, Omit<EventRow, 'created_at'> & { created_at?: string }, Partial<EventRow>>
      profiles: Table<ProfileRow, Pick<ProfileRow, 'id' | 'display_name'> & Partial<ProfileRow>, Partial<ProfileRow>>
      martyrs: Table<
        MartyrRow,
        Pick<MartyrRow, 'event_id' | 'name_en' | 'location_district' | 'location_upazila' | 'incident_description' | 'submitted_by'> &
          Partial<Omit<MartyrRow, 'event_id' | 'name_en' | 'location_district' | 'location_upazila' | 'incident_description' | 'submitted_by'>>,
        Partial<MartyrRow>
      >
      evidence_sources: Table<
        EvidenceRow,
        Pick<EvidenceRow, 'martyr_id' | 'title' | 'source_organization' | 'citation_text' | 'submitted_by'> &
          Partial<Omit<EvidenceRow, 'martyr_id' | 'title' | 'source_organization' | 'citation_text' | 'submitted_by'>>,
        Partial<EvidenceRow>
      >
      verification_votes: Table<
        VoteRow,
        Pick<VoteRow, 'martyr_id' | 'reviewer_id' | 'decision' | 'comment'> & Partial<Pick<VoteRow, 'id' | 'created_at'>>,
        Partial<VoteRow>
      >
      audit_logs: Table<
        AuditRow,
        Pick<AuditRow, 'martyr_id' | 'action' | 'detail'> & Partial<Pick<AuditRow, 'id' | 'actor_id' | 'created_at'>>,
        Partial<AuditRow>
      >
    }
    Views: Record<string, never>
    Functions: {
      can_vote_on_martyr: {
        Args: { target_martyr_id: string; target_reviewer_id: string }
        Returns: boolean
      }
      review_martyr: {
        Args: { target_martyr_id: string; target_decision: VerificationVote['decision']; target_comment: string }
        Returns: undefined
      }
      review_evidence: {
        Args: { target_evidence_id: string; target_approved: boolean; target_comment: string }
        Returns: undefined
      }
    }
    Enums: {
      verification_status: VerificationStatus
      evidence_type: EvidenceType
      vote_decision: VerificationVote['decision']
      user_role: UserRole
      evidence_review_status: EvidenceReviewStatus
    }
    CompositeTypes: Record<string, never>
  }
}
