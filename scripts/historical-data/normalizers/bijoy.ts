// Converts text typed in the legacy SutonnyMJ (Bijoy) font to Unicode Bengali.
// Characters without a known mapping are reported, never silently guessed.

const MAP: Record<string, string> = {
  A: 'অ', B: 'ই', C: 'ঈ', D: 'উ', E: 'ঊ', F: 'ঋ', G: 'এ', H: 'ঐ', I: 'ও', J: 'ঔ',
  K: 'ক', L: 'খ', M: 'গ', N: 'ঘ', O: 'ঙ', P: 'চ', Q: 'ছ', R: 'জ', S: 'ঝ', T: 'ঞ', U: 'ট', V: 'ঠ', W: 'ড', X: 'ঢ', Y: 'ণ', Z: 'ত',
  _: 'থ', '`': 'দ', a: 'ধ', b: 'ন', c: 'প', d: 'ফ', e: 'ব', f: 'ভ', g: 'ম', h: 'য', i: 'র', j: 'ল', k: 'শ', l: 'ষ', m: 'স', n: 'হ',
  o: 'ড়', p: 'ঢ়', q: 'য়', r: 'ৎ', s: 'ং', t: 'ঃ', u: 'ঁ',
  '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪', '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯',
  v: 'া', x: 'ী', y: 'ু', z: 'ু', '“': 'ু', '~': 'ূ', 'ƒ': 'ূ', '‚': 'ূ', '„': 'ৃ', '…': 'ৃ', 'Š': 'ৗ', '|': '।',
  '&': '্\u200c', '^': '্ব', 'Ö': '্র', 'ª': '্র', '«': '্র', '¨': '্য',
  '°': 'ক্ক', '±': 'ক্ট', '²': 'ক্ষ্ম', '³': 'ক্ত', '´': 'ক্ম', 'µ': 'ক্র', 'μ': 'ক্র', '¶': 'ক্ষ', 'ÿ': 'ক্ষ', '·': 'ক্স', '¸': 'গু',
  '¹': 'দ্গ', 'º': 'গ্দ', '»': 'গ্ধ', '¼': 'ঙ্ক', '½': 'ঙ্গ', '¾': 'জ্জ', '¿': 'ত্র', 'À': 'জ্ঝ', 'Á': 'জ্ঞ', 'Â': 'ঞ্চ', 'Ã': 'ঞ্ছ',
  'Ä': 'ঞ্জ', 'Å': 'ঞ্ঝ', 'Æ': 'ট্ট', 'Ç': 'ড্ড', 'È': 'ণ্ট', 'É': 'ণ্ঠ', 'Ê': 'ণ্ড', 'Ë': 'ত্ত', 'Ì': 'ত্থ', 'Í': 'ত', 'Î': 'ত্র',
  'Ï': 'দ্দ', 'Ð': 'ণ্ড', 'Ñ': '—', 'Ò': '“', 'Ó': '”', 'Ô': '‘', 'Õ': '’', '×': 'দ্ধ', 'Ø': 'দ্ব', 'Ù': 'দ্ম', 'Ú': 'ন্ঠ', 'Û': 'ন্ড',
  'Ü': 'ন্ধ', 'Ý': 'ন্স', 'Þ': 'প্ট', 'ß': 'প্ত', 'à': 'প্প', 'á': 'প্স', 'â': 'ব্জ', 'ã': 'ব্দ', 'ä': 'ব্ধ', 'å': 'ভ্র', 'æ': 'ু',
  'ç': 'ম্ফ', 'è': 'ল্ক', 'é': 'ল্গ', 'ê': 'ল্ট', 'ë': 'ল্ড', 'ì': 'ল্ড', 'í': 'ল্প', 'ï': 'শু', 'ð': 'শ্চ', 'ñ': 'শ্ছ',
  'ò': 'ষ্ণ', 'ó': 'ষ্ট', 'ô': 'ষ্ঠ', 'õ': 'ষ্ফ', 'ö': 'স্খ', '÷': 'স্ট', 'ø': '্ল', 'ù': 'স্ফ', 'ú': 'প', 'û': 'হু', 'ü': 'হৃ',
  'ý': 'হ্ন', 'þ': 'হ্ম',
  '¯': 'স্', '®': 'ষ্', '¤': 'ম্', '¥': '্ম', '¦': '্ব', '§': 'ম', '¬': '্ল', '\u00ad': '্ল', '™': 'দ্', '˜': 'দ্', 'š': 'ন্', '›': 'ন্',
  '”': 'চ্', '•': 'ঙ্', '—': '্ত', 'œ': '্ন', 'Ÿ': '্ব', '¡': '্ব', '¢': '্ভ', '£': 'ভ্র', '’': 'থ', '‘': 'তু', '‹': 'ক',
}

// Written before their consonant cluster in Bijoy, after it in Unicode.
const PRE_BASE: Record<string, string> = { w: 'ি', '†': 'ে', '‡': 'ে', 'ˆ': 'ৈ', '‰': 'ৈ' }
const REPH = '©'
const KEEP = new Set([...' \t\n-,.;:()/\'"=+!?*[]{}<>%#@$'])

const CONSONANT = '(?:[ক-হৎ]\u09bc?|[ড়ঢ়য়])'
const CLUSTER = `${CONSONANT}(?:্${CONSONANT})*`

export function bijoyToUnicode(input: string): { text: string; unknown: string[] } {
  const unknown: string[] = []
  let out = ''
  const source = input.replace(/Av/g, '\u0003')
  for (const char of source) {
    if (char === '\u0003') out += 'আ'
    else if (char in PRE_BASE) out += `\uE001${PRE_BASE[char]}`
    else if (char === REPH) out += '\uE002'
    else if (char in MAP) out += MAP[char]
    else {
      if (!KEEP.has(char)) unknown.push(char)
      out += char
    }
  }
  out = out
    .replace(new RegExp(`\uE001([িেৈ])(${CLUSTER})`, 'gu'), '$2$1')
    .replace(new RegExp(`(${CLUSTER})([া-ৌৗ]*)\uE002`, 'gu'), 'র্$1$2')
    .replace(/্্/g, '্')
    // Typing order differs from Unicode order for ya-phala and chandrabindu.
    .replace(/([ু-ৄ])(্য)/g, '$2$1')
    .replace(/ঁ([া-ৌৗ]+)/g, '$1ঁ')
    .replace(/\u09c7\u09be/g, '\u09cb')
    .replace(/\u09c7\u09d7/g, '\u09cc')
  if (/[\uE001\uE002]/.test(out)) unknown.push('misplaced vowel sign or reph')
  return { text: out.replace(/[\uE001\uE002]/g, '').normalize('NFC'), unknown }
}
