// Invents entries shaped like the real registry (100 gazette-like rows with one repeated person at
// 53 and 55, plus three second-dataset records) for hosted UI review. Nothing here comes from a source document. Output: src/data/syntheticPilot.json
import { writeFile } from 'node:fs/promises'
import type { MartyrRecord } from '../../src/types/archive.ts'
import { buildRegistry, toDataset, type RegistryDecision } from './registry/index.ts'
import type { HistoricalRecord } from './lib/types.ts'

const GENERATED_AT = '2026-01-01T00:00:00.000Z'
const LETTERS = ['ক', 'খ', 'গ', 'ঘ', 'ঙ']
// Very different invented words, so the matcher sees different people as different.
const GIVEN = ['অরণ্য', 'বৃষ্টিধারা', 'চন্দ্রমল্লিক', 'দিগন্ত', 'ঝিলিমিলি', 'কুয়াশাচ্ছন্ন', 'মেঘদূত', 'নক্ষত্রবীথি', 'পলাশরাঙা', 'শঙ্খচিল']
const FAMILY = ['সরোবরপুরী', 'তরঙ্গমালা', 'উপত্যকাবাসী', 'হিমাদ্রিশেখর', 'ফাল্গুনী', 'গোধূলিবেলা', 'ইন্দ্রধনুক', 'জোনাকিবন', 'লবঙ্গলতিকা', 'ঋতুচক্রবর্তী', 'ময়ূরপঙ্খী']
const invented = (person: number) => `${GIVEN[person % 10]} ${FAMILY[Math.floor(person / 10) % 11]}`
const digits = (value: number) => String(value).replace(/\d/g, (digit) => '০১২৩৪৫৬৭৮৯'[Number(digit)])

function entry(number: number): HistoricalRecord {
  // Entry 55 repeats the person in entry 53, with more detail.
  const person = number === 55 ? 53 : number
  const nameBn = `কৃত্রিম ${invented(person)}`
  const district = `কৃত্রিম জেলা ${LETTERS[person % 5]}`
  const upazila = number % 4 === 0 || person === 53 ? null : `কৃত্রিম উপজেলা ${LETTERS[person % 3]}`
  const fatherName = number === 53 || number % 7 === 0 ? null : `কৃত্রিম পিতা ${digits(person)}`
  const village = `কৃত্রিম গ্রাম ${digits(person)}`
  const original = { 'গেজেট নম্বর': digits(number), 'নাম': nameBn, 'পিতার নাম': fatherName ?? '', 'গ্রাম': village, 'উপজেলা': upazila ?? '', 'জেলা': district }
  return {
    sourceRecordId: `SYNTHETIC:entry-${number}`,
    nameBn, nameEn: null, fatherName, motherName: null, district, upazila, village,
    birthDate: null, deathDate: null, incidentDate: null, circumstances: null,
    categories: ['MARTYRED_INTELLECTUAL'],
    categoryBasis: 'Synthetic',
    original,
    evidence: [{
      sourceId: 'SYNTHETIC', title: 'Synthetic source document', publisher: 'Invented for interface review', sourceType: 'OTHER',
      url: null, accessedOn: '2026-01-01', page: String(1 + Math.floor((number - 1) / 12)), gazetteReference: null,
      locator: `entry ${number}`, extractionMethod: 'synthetic', documentSha256: 'synthetic',
    }],
    review: { extractionChecked: false, historicallyVerified: false, communityApproved: false },
  }
}

/** A record in the app's shape, standing in for the second dataset. */
function draft(number: number, person: number): MartyrRecord {
  const id = `record-${number}`
  return {
    id, eventId: 'bangladesh-1971', nameEn: `Synthetic Person ${number}`, nameBn: `কৃত্রিম ${invented(person)}`,
    district: 'Synthetic District', upazila: '', incidentDescription: 'Invented summary for interface review.',
    verificationStatus: number === 3 ? 'DISPUTED' : 'PENDING',
    evidenceSources: [{ id: `${id}-s`, martyrId: id, title: 'Synthetic citation', sourceOrganization: 'Invented for interface review', sourceType: 'OTHER', citationText: 'Synthetic citation. No real source.' }],
    auditLogs: [], createdAt: GENERATED_AT,
  }
}

export function syntheticDataset() {
  const gazette = Array.from({ length: 100 }, (_, index) => entry(index + 1))
  const app = [draft(1, 2), draft(2, 9), draft(3, 101)]
  const example = { confidence: 'medium' as const, evidence: 'Invented example.', reasoning: 'Invented example of a reviewed decision.' }
  const decisions: RegistryDecision[] = [
    { a: 'gazette:55', b: 'gazette:53', class: 'owner_provisional', ...example },
    { a: 'gazette:2', b: 'app:record-1', class: 'confirmed', ...example },
    { a: 'gazette:9', b: 'app:record-2', class: 'probable', ...example },
  ]
  return toDataset(buildRegistry({ gazette, app, decisions, generatedAt: GENERATED_AT }),
    [{ title: 'Synthetic source document', date: '2026-01-01', publisher: 'Invented for interface review', url: null, gazetteReference: null }],
    GENERATED_AT, true)
}

if (import.meta.filename === process.argv[1]) {
  await writeFile(new URL('../../src/data/syntheticPilot.json', import.meta.url), `${JSON.stringify(syntheticDataset())}\n`)
}
