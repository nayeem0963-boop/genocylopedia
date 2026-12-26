// Inputs are ordinary words and invented phrases as typed in the SutonnyMJ font.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bijoyToUnicode } from '../../scripts/historical-data/normalizers/bijoy.ts'
import { splitParents } from '../../scripts/historical-data/normalizers/map.ts'
import { splitAtBorders } from '../../scripts/historical-data/parsers/index.ts'

test('legacy text converts with vowel signs, reph and conjuncts in Unicode order', () => {
  const cases: [string, string][] = [
    ['evsjv‡`k', 'বাংলাদেশ'], ['gyw³hy×', 'মুক্তিযুদ্ধ'], ['eyw×Rxex', 'বুদ্ধিজীবী'], ['KZ…©cÿ', 'কর্তৃপক্ষ'],
    ['ms¯‹…wZ', 'সংস্কৃতি'], ['Ck^i', 'ঈশ্বর'], ['bIMuv', 'নওগাঁ'], ['‡Mvjvg', 'গোলাম'], ['†gŠjfx', 'মৌলভী'],
    ['ivRj²x', 'রাজলক্ষ্মী'], ['Avãyj', 'আব্দুল'], ['¯‹zj', 'স্কুল'], ['1971', '১৯৭১'],
  ]
  for (const [input, expected] of cases) assert.deepEqual(bijoyToUnicode(input), { text: expected.normalize('NFC'), unknown: [] }, input)
})

test('unmapped characters are reported, not guessed', () => {
  assert.deepEqual(bijoyToUnicode('K\u0394').unknown, ['\u0394'])
})

test('parents are split by label, and a spouse is not recorded as a parent', () => {
  assert.deepEqual(splitParents('পিতা- ক\nমাতা-খ'), { father: 'ক', mother: 'খ' })
  assert.deepEqual(splitParents('স্বামী- গ'), { father: null, mother: null })
  assert.deepEqual(splitParents('ঘ'), { father: 'ঘ', mother: null })
})

test('a text run that crosses a cell border is split at the nearest space', () => {
  const parts = splitAtBorders({ text: 'first cell second', x: 0, width: 170 }, [105])
  assert.deepEqual(parts.map((part) => part.text), ['first cell', 'second'])
  assert.equal(splitAtBorders({ text: 'fits here', x: 0, width: 90 }, [105]).length, 1)
})
