// Search and matching keys only. Original spellings are never overwritten.

export function toAsciiDigits(text: string): string {
  return text.replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6))
}

/** Unicode normalization and whitespace cleanup that does not change spelling. */
export function cleanText(text: string): string {
  return text.normalize('NFC').replace(/[\u00ad\ufeff]/g, '').replace(/\s+/g, ' ').trim()
}

const MISSING = new Set(['', '-', '--', '—', '–', '.', 'n/a', 'na', 'unknown', 'অজ্ঞাত', 'জানা যায়নি', 'নাই', 'নেই'].map((value) => value.normalize('NFC')))

export function valueOrNull(text: string | undefined): string | null {
  const cleaned = cleanText(text ?? '')
  return MISSING.has(cleaned.toLowerCase()) ? null : cleaned
}

// Titles that are written inconsistently between sources. Removed from keys only.
const HONORIFICS = new Set([
  'শহিদ', 'শহীদ', 'মরহুম', 'ডা', 'ডাঃ', 'ড', 'ডঃ', 'ডক্টর', 'ডাক্তার', 'অধ্যাপক', 'জনাব',
  'মো', 'মোঃ', 'মোহাম্মদ', 'মুহাম্মদ', 'মুহম্মদ', 'মোহাম্মাদ',
  'shaheed', 'shahid', 'martyr', 'dr', 'prof', 'professor', 'mr', 'md', 'mohammad', 'mohammed', 'muhammad',
].map((value) => value.normalize('NFC')))

export function matchKey(text: string | null): string {
  if (!text) return ''
  return cleanText(text)
    .toLowerCase()
    .replace(/[\u200b-\u200d]/g, '')
    .split(/[\s.,;:()'"‘’“”[\]\-–—।/]+/u)
    .filter((token) => token && !HONORIFICS.has(token) && !HONORIFICS.has(token.replace(/ঃ$/u, '')))
    .join(' ')
    // Common Bengali spelling variants: vowel length, ন/ণ, sibilants, য়/য, ড়/র, চন্দ্রবিন্দু.
    .replace(/ী/g, 'ি').replace(/ূ/g, 'ু').replace(/ঈ/g, 'ই').replace(/ঊ/g, 'উ')
    .replace(/ণ/g, 'ন').replace(/[শষ]/g, 'স').replace(/ৎ/g, 'ত')
    .replace(/ড\u09bc/g, 'র').replace(/\u09bc/g, '').replace(/ঁ/g, '')
}

const MONTHS: Record<string, number> = Object.fromEntries(
  [
    ['january', 'জানুয়ারি', 'জানুয়ারী'], ['february', 'ফেব্রুয়ারি', 'ফেব্রুয়ারী'], ['march', 'মার্চ'], ['april', 'এপ্রিল'],
    ['may', 'মে'], ['june', 'জুন'], ['july', 'জুলাই'], ['august', 'আগস্ট'], ['september', 'সেপ্টেম্বর'],
    ['october', 'অক্টোবর'], ['november', 'নভেম্বর'], ['december', 'ডিসেম্বর'],
  ].flatMap((names, index) => names.map((name) => [name.normalize('NFC'), index + 1])),
)

/** Returns an ISO date only for a complete, unambiguous date; otherwise null. */
export function parseDate(text: string | null, dateOrder?: 'DMY'): string | null {
  if (!text) return null
  const value = toAsciiDigits(cleanText(text)).toLowerCase()
  let parts: [number, number, number] | null = null
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  const named = /^(\d{1,2})(?:st|nd|rd|th|লা|রা|ঠা|ই|শে)?\s+([^\s\d,]+)[\s,]+(\d{4})$/u.exec(value)
  const numeric = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(value)
  if (iso) parts = [Number(iso[1]), Number(iso[2]), Number(iso[3])]
  else if (named && MONTHS[named[2]]) parts = [Number(named[3]), MONTHS[named[2]], Number(named[1])]
  else if (numeric && dateOrder === 'DMY') parts = [Number(numeric[3]), Number(numeric[2]), Number(numeric[1])]
  if (!parts) return null
  const [year, month, day] = parts
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null
  return date.toISOString().slice(0, 10)
}

/** Flags PDF text that cannot be trusted: legacy (Bijoy) fonts or broken vowel-sign order. */
export function textExtractionProblem(text: string): string | null {
  if (/(^|\s)[\u09be-\u09c4\u09c7\u09c8\u09cb\u09cc]/u.test(text)) {
    return 'Bengali vowel signs are out of order; the PDF text layer is unreliable.'
  }
  const legacyMarks = (text.match(/[†‡ˆ‰Š‹Œ©®¯°±²³´µ¶¸¹º»¼½¾¿Ö×Ø]/g) ?? []).length
  if (!/[\u0980-\u09ff]/u.test(text) && text.length > 40 && legacyMarks / text.length > 0.02) {
    return 'Text looks like a legacy (non-Unicode) Bengali font such as Bijoy.'
  }
  return null
}
