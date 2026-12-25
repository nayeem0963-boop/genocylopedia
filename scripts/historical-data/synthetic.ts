// Invents 100 entries shaped like the real pilot (one repeated person at 53 and 55) for hosted
// UI review. Nothing here comes from a source document. Output: src/data/syntheticPilot.json
import { writeFile } from 'node:fs/promises'
import { applyDecisions, findDuplicates, type Decision } from './deduplication/index.ts'
import { toPilotDataset } from './exporters/index.ts'
import type { HistoricalRecord } from './lib/types.ts'

const GENERATED_AT = '2026-01-01T00:00:00.000Z'
const LETTERS = ['ক', 'খ', 'গ', 'ঘ', 'ঙ']
const digits = (value: number) => String(value).replace(/\d/g, (digit) => '০১২৩৪৫৬৭৮৯'[Number(digit)])

function entry(number: number): HistoricalRecord {
  // Entry 55 repeats the person in entry 53, with more detail.
  const person = number === 55 ? 53 : number
  const nameBn = `কৃত্রিম ব্যক্তি ${digits(person)}`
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

export function syntheticDataset() {
  const entries = Array.from({ length: 100 }, (_, index) => entry(index + 1))
  const decisions: Decision[] = [{ a: 'SYNTHETIC:entry-55', b: 'SYNTHETIC:entry-53', decision: 'same', note: 'Invented example of a provisional decision.' }]
  const pairs = findDuplicates(entries)
  return toPilotDataset({
    entries, identities: applyDecisions(entries, pairs, decisions).records, pairs, decisions, generatedAt: GENERATED_AT, synthetic: true,
    documents: [{ title: 'Synthetic source document', date: '2026-01-01', publisher: 'Invented for interface review', url: null, gazetteReference: null }],
  })
}

if (import.meta.filename === process.argv[1]) {
  await writeFile(new URL('../../src/data/syntheticPilot.json', import.meta.url), `${JSON.stringify(syntheticDataset())}\n`)
}
