import { matchKey } from '../../scripts/historical-data/normalizers/bengali.ts'

/** Matches Bengali names whatever the spacing, punctuation or Unicode composition. */
export const searchKey = (value: string) => value.normalize('NFC').toLocaleLowerCase().replace(/[\s.,:।\-–()\u200c\u200d]+/g, '')

/** True when the query matches any spelling, exactly or after common Bengali spelling variants. */
export function matchesName(query: string, names: string[]): boolean {
  if (!query.trim()) return true
  const loose = matchKey(query)
  return names.some((name) => searchKey(name).includes(searchKey(query)) || (loose !== '' && matchKey(name).includes(loose)))
}
