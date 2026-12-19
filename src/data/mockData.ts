import type {
  AuditLog,
  Event,
  EvidenceSource,
  MartyrRecord,
  UserProfile,
  VerificationVote,
} from '../types/archive'

export const BANGLADESH_EVENT_ID = 'bangladesh-1971'

export const mockEvents: Event[] = [
  {
    id: BANGLADESH_EVENT_ID,
    slug: BANGLADESH_EVENT_ID,
    name: 'Bangladesh Liberation War',
    region: 'Bangladesh',
    startYear: 1971,
    endYear: 1971,
    summary:
      'A community-verified archive of individual lives affected during the 1971 Liberation War, grounded in cited sources and transparent review.',
    status: 'ACTIVE',
  },
]

const source = (
  id: string,
  martyrId: string,
  title: string,
  sourceOrganization: string,
  sourceType: EvidenceSource['sourceType'],
  citationText: string,
  publicationYear?: number,
): EvidenceSource => ({
  id,
  martyrId,
  title,
  sourceOrganization,
  sourceType,
  citationText,
  publicationYear,
})

const audit = (
  id: string,
  martyrId: string,
  action: string,
  actorLabel: string,
  detail: string,
  createdAt: string,
): AuditLog => ({ id, martyrId, action, actorLabel, detail, createdAt })

export const mockMartyrs: MartyrRecord[] = [
  {
    id: 'sample-001',
    eventId: BANGLADESH_EVENT_ID,
    nameEn: '[Sample Record] A',
    nameBn: '[নমুনা রেকর্ড] ক',
    fatherName: '[Illustrative parent name]',
    motherName: '[Illustrative parent name]',
    district: 'Dhaka',
    upazila: 'Dhanmondi',
    village: 'Illustrative neighborhood',
    incidentDate: '1971-03-26',
    incidentDescription:
      'Illustrative record only. This entry demonstrates how a documented account and two cited sources appear after review.',
    verificationStatus: 'VERIFIED',
    evidenceSources: [
      source(
        'source-001',
        'sample-001',
        '[Sample] Newspaper archive entry',
        'Illustrative archive',
        'ARCHIVE',
        'Illustrative citation: collection, series, item number. No real person or source is represented.',
        1972,
      ),
      source(
        'source-002',
        'sample-001',
        '[Sample] Local history register',
        'Illustrative community collection',
        'BOOK',
        'Illustrative citation: author, title, page. Placeholder source for interface demonstration.',
        1998,
      ),
    ],
    auditLogs: [
      audit('audit-001', 'sample-001', 'Record submitted', 'Community contributor', 'Sample record created with citations.', '2025-01-03T10:00:00Z'),
      audit('audit-002', 'sample-001', 'Corroborated', 'Volunteer reviewer', 'Two independent citations reviewed; identifying details remain illustrative.', '2025-01-18T14:30:00Z'),
      audit('audit-003', 'sample-001', 'Verified', 'Editorial review', 'Passed all four verification stages.', '2025-02-02T09:15:00Z'),
    ],
    createdAt: '2025-01-03T10:00:00Z',
  },
  {
    id: 'sample-002',
    eventId: BANGLADESH_EVENT_ID,
    nameEn: '[Sample Record] B',
    nameBn: '[নমুনা রেকর্ড] খ',
    district: 'Chattogram',
    upazila: 'Raozan',
    village: 'Illustrative village',
    incidentDate: '1971-05-12',
    incidentDescription: 'Illustrative account awaiting a second independent review.',
    verificationStatus: 'IN_REVIEW',
    evidenceSources: [
      source('source-003', 'sample-002', '[Sample] Oral history transcript', 'Illustrative oral history project', 'ORAL_HISTORY', 'Illustrative interview transcript, interviewee code, page 4.', 2008),
    ],
    auditLogs: [
      audit('audit-004', 'sample-002', 'Record submitted', 'Community contributor', 'Sample record submitted with one citation.', '2025-02-12T08:20:00Z'),
      audit('audit-005', 'sample-002', 'Moved to review', 'Volunteer reviewer', 'Identity and source citation are being checked.', '2025-02-14T16:00:00Z'),
    ],
    createdAt: '2025-02-12T08:20:00Z',
  },
  {
    id: 'sample-003',
    eventId: BANGLADESH_EVENT_ID,
    nameEn: '[Sample Record] C',
    nameBn: '[নমুনা রেকর্ড] গ',
    district: 'Khulna',
    upazila: 'Batiaghata',
    incidentDate: '1971-07-04',
    incidentDescription: 'Illustrative submission with a source citation queued for initial checks.',
    verificationStatus: 'PENDING',
    evidenceSources: [
      source('source-004', 'sample-003', '[Sample] District register', 'Illustrative district collection', 'GOVERNMENT', 'Illustrative register reference, volume 2, entry 19.', 1973),
    ],
    auditLogs: [
      audit('audit-006', 'sample-003', 'Record submitted', 'Community contributor', 'Awaiting initial completeness and source checks.', '2025-03-01T11:10:00Z'),
    ],
    createdAt: '2025-03-01T11:10:00Z',
  },
  {
    id: 'sample-004',
    eventId: BANGLADESH_EVENT_ID,
    nameEn: '[Sample Record] D',
    nameBn: '[নমুনা রেকর্ড] ঘ',
    district: 'Rajshahi',
    upazila: 'Bagha',
    incidentDate: '1971-09-20',
    incidentDescription: 'Illustrative record with conflicting details flagged for careful re-examination.',
    verificationStatus: 'DISPUTED',
    evidenceSources: [
      source('source-005', 'sample-004', '[Sample] Published account', 'Illustrative local history', 'BOOK', 'Illustrative citation, page 51; date requires cross-checking.', 1985),
      source('source-006', 'sample-004', '[Sample] Community document', 'Illustrative community archive', 'ARCHIVE', 'Illustrative document reference with a different incident date.', 1974),
    ],
    auditLogs: [
      audit('audit-007', 'sample-004', 'Record submitted', 'Community contributor', 'Illustrative record added for review.', '2025-03-05T12:00:00Z'),
      audit('audit-008', 'sample-004', 'Dispute opened', 'Volunteer reviewer', 'Sources list different dates; record is held pending resolution.', '2025-03-11T09:45:00Z'),
    ],
    createdAt: '2025-03-05T12:00:00Z',
  },
  {
    id: 'sample-005',
    eventId: BANGLADESH_EVENT_ID,
    nameEn: '[Sample Record] E',
    nameBn: '[নমুনা রেকর্ড] ঙ',
    district: 'Sylhet',
    upazila: 'Beanibazar',
    village: 'Illustrative village',
    incidentDate: '1971-11-02',
    incidentDescription: 'Illustrative record with multiple citations under community review.',
    verificationStatus: 'IN_REVIEW',
    evidenceSources: [
      source('source-007', 'sample-005', '[Sample] Archive catalogue', 'Illustrative archive', 'ARCHIVE', 'Illustrative fonds, box 8, item 3.', 1976),
      source('source-008', 'sample-005', '[Sample] Newspaper clipping', 'Illustrative newspaper collection', 'NEWS', 'Illustrative clipping reference, issue 12.', 1971),
    ],
    auditLogs: [
      audit('audit-009', 'sample-005', 'Record submitted', 'Community contributor', 'Two illustrative sources attached.', '2025-03-15T10:05:00Z'),
    ],
    createdAt: '2025-03-15T10:05:00Z',
  },
  {
    id: 'sample-006',
    eventId: BANGLADESH_EVENT_ID,
    nameEn: '[Sample Record] F',
    nameBn: '[নমুনা রেকর্ড] চ',
    district: 'Barishal',
    upazila: 'Bakerganj',
    incidentDate: '1971-12-10',
    incidentDescription: 'Illustrative submission awaiting a source citation.',
    verificationStatus: 'PENDING',
    evidenceSources: [],
    auditLogs: [
      audit('audit-010', 'sample-006', 'Record submitted', 'Community contributor', 'Needs supporting evidence before review can begin.', '2025-03-18T13:40:00Z'),
    ],
    createdAt: '2025-03-18T13:40:00Z',
  },
]

export const mockVotes: VerificationVote[] = []
export const mockProfiles: UserProfile[] = [
  {
    id: 'sample-reviewer',
    displayName: 'Volunteer reviewer',
    affiliation: 'Illustrative profile',
    isReviewer: true,
    role: 'reviewer',
    createdAt: '2025-01-01T00:00:00Z',
  },
]
