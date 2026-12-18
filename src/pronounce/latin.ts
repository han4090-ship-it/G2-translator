// Latin-script partner languages → Korean reading (기본 발음 안내, no key).
//
// Each language gets an ordered rule table (longest match first) that turns its
// spelling into Hangul phonemes; jamo.ts groups them into syllables. These are
// approximations for reading aloud — Spanish/Italian/Tagalog/Indonesian/
// Turkish spelling is close to phonetic, German and Portuguese less so, French
// least — and a Gemini key gives a natural reading for every language.

import { parseTokens, renderWord, type Phon } from './jamo'

export type LatinLang = 'es' | 'it' | 'pt' | 'tl' | 'id' | 'ms' | 'tr' | 'de' | 'fr'

interface Rule {
  /** Spelling to match, lower case. */
  s: string
  /** Phonemes, "C:ㄱ|V:ㅏ". */
  p: string
}

const VOWELS: Rule[] = [
  { s: 'a', p: 'V:ㅏ' },
  { s: 'á', p: 'V:ㅏ' },
  { s: 'à', p: 'V:ㅏ' },
  { s: 'â', p: 'V:ㅏ' },
  { s: 'ã', p: 'V:ㅏ' },
  { s: 'ä', p: 'V:ㅔ' },
  { s: 'å', p: 'V:ㅗ' },
  { s: 'e', p: 'V:ㅔ' },
  { s: 'é', p: 'V:ㅔ' },
  { s: 'è', p: 'V:ㅔ' },
  { s: 'ê', p: 'V:ㅔ' },
  { s: 'ë', p: 'V:ㅔ' },
  { s: 'i', p: 'V:ㅣ' },
  { s: 'í', p: 'V:ㅣ' },
  { s: 'ì', p: 'V:ㅣ' },
  { s: 'î', p: 'V:ㅣ' },
  { s: 'ï', p: 'V:ㅣ' },
  { s: 'o', p: 'V:ㅗ' },
  { s: 'ó', p: 'V:ㅗ' },
  { s: 'ò', p: 'V:ㅗ' },
  { s: 'ô', p: 'V:ㅗ' },
  { s: 'õ', p: 'V:ㅗ' },
  { s: 'u', p: 'V:ㅜ' },
  { s: 'ú', p: 'V:ㅜ' },
  { s: 'ù', p: 'V:ㅜ' },
  { s: 'û', p: 'V:ㅜ' },
  { s: 'y', p: 'G:ㅣ' },
  { s: 'w', p: 'G:ㅜ' },
]

const BASIC: Rule[] = [
  { s: 'b', p: 'C:ㅂ' },
  { s: 'd', p: 'C:ㄷ' },
  { s: 'f', p: 'C:ㅍ' },
  { s: 'k', p: 'C:ㅋ' },
  { s: 'l', p: 'C:ㄹ' },
  { s: 'm', p: 'C:ㅁ' },
  { s: 'n', p: 'C:ㄴ' },
  { s: 'p', p: 'C:ㅍ' },
  { s: 'r', p: 'C:ㄹ' },
  { s: 's', p: 'C:ㅅ' },
  { s: 't', p: 'C:ㅌ' },
  { s: 'v', p: 'C:ㅂ' },
  { s: 'z', p: 'C:ㅈ' },
]

const RULES: Record<LatinLang, Rule[]> = {
  es: [
    { s: 'ch', p: 'C:ㅊ' },
    { s: 'll', p: 'C:ㅇ' },
    { s: 'rr', p: 'C:ㄹ' },
    { s: 'qu', p: 'C:ㄲ' },
    { s: 'cu', p: 'C:ㄲ|G:ㅜ' },
    { s: 'gue', p: 'C:ㄱ|V:ㅔ' },
    { s: 'gui', p: 'C:ㄱ|V:ㅣ' },
    { s: 'ge', p: 'C:ㅎ|V:ㅔ' },
    { s: 'gi', p: 'C:ㅎ|V:ㅣ' },
    { s: 'ce', p: 'C:ㅅ|V:ㅔ' },
    { s: 'ci', p: 'C:ㅅ|V:ㅣ' },
    { s: 'ñ', p: 'C:ㄴ' },
    { s: 'j', p: 'C:ㅎ' },
    { s: 'h', p: '' },
    { s: 'c', p: 'C:ㄱ' },
    { s: 'g', p: 'C:ㄱ' },
    { s: 'x', p: 'C:ㅅ' },
    ...BASIC,
    ...VOWELS,
  ],
  it: [
    { s: 'ch', p: 'C:ㅋ' },
    { s: 'gh', p: 'C:ㄱ' },
    { s: 'gli', p: 'C:ㄹ|G:ㅣ' },
    { s: 'gn', p: 'C:ㄴ|G:ㅣ' },
    { s: 'sc', p: 'C:ㅅ' },
    { s: 'cia', p: 'C:ㅊ|V:ㅏ' },
    { s: 'cio', p: 'C:ㅊ|V:ㅗ' },
    { s: 'ciu', p: 'C:ㅊ|V:ㅜ' },
    { s: 'cie', p: 'C:ㅊ|V:ㅔ' },
    { s: 'ci', p: 'C:ㅊ|V:ㅣ' },
    { s: 'gia', p: 'C:ㅈ|V:ㅏ' },
    { s: 'gio', p: 'C:ㅈ|V:ㅗ' },
    { s: 'giu', p: 'C:ㅈ|V:ㅜ' },
    { s: 'gie', p: 'C:ㅈ|V:ㅔ' },
    { s: 'gi', p: 'C:ㅈ|V:ㅣ' },
    { s: 'ge', p: 'C:ㅈ|V:ㅔ' },
    { s: 'qu', p: 'C:ㅋ|G:ㅜ' },
    { s: 'zz', p: 'C:ㅊ' },
    { s: 'z', p: 'C:ㅊ' },
    { s: 'h', p: '' },
    { s: 'c', p: 'C:ㅋ' },
    { s: 'g', p: 'C:ㄱ' },
    { s: 'j', p: 'C:ㅈ' },
    ...BASIC,
    ...VOWELS,
  ],
  pt: [
    { s: 'ão', p: 'V:ㅏ|C:ㅇ' },
    { s: 'ãe', p: 'V:ㅏ|C:ㅇ|V:ㅔ' },
    { s: 'õe', p: 'V:ㅗ|C:ㅇ|V:ㅔ' },
    { s: 'ch', p: 'C:ㅅ' },
    { s: 'lh', p: 'C:ㄹ' },
    { s: 'nh', p: 'C:ㄴ' },
    { s: 'rr', p: 'C:ㄹ' },
    { s: 'ss', p: 'C:ㅅ' },
    { s: 'qu', p: 'C:ㅋ|G:ㅜ' },
    { s: 'gue', p: 'C:ㄱ|V:ㅔ' },
    { s: 'gui', p: 'C:ㄱ|V:ㅣ' },
    { s: 'ç', p: 'C:ㅅ' },
    { s: 'ce', p: 'C:ㅅ|V:ㅔ' },
    { s: 'ci', p: 'C:ㅅ|V:ㅣ' },
    { s: 'j', p: 'C:ㅈ' },
    { s: 'h', p: '' },
    { s: 'x', p: 'C:ㅅ' },
    { s: 'c', p: 'C:ㅋ' },
    { s: 'g', p: 'C:ㄱ' },
    ...BASIC,
    ...VOWELS,
  ],
  tl: [
    { s: 'ng', p: 'C:ㅇ' },
    { s: 'ch', p: 'C:ㅊ' },
    { s: 'ñ', p: 'C:ㄴ' },
    { s: 'j', p: 'C:ㅎ' },
    { s: 'c', p: 'C:ㅋ' },
    { s: 'll', p: 'C:ㄹ|G:ㅣ' },
    { s: 'g', p: 'C:ㄱ' },
    ...BASIC,
    ...VOWELS,
  ],
  id: [
    { s: 'ng', p: 'C:ㅇ' },
    { s: 'ny', p: 'C:ㄴ|G:ㅣ' },
    { s: 'sy', p: 'C:ㅅ|G:ㅣ' },
    { s: 'kh', p: 'C:ㅋ' },
    { s: 'c', p: 'C:ㅊ' },
    { s: 'j', p: 'C:ㅈ' },
    { s: 'g', p: 'C:ㄱ' },
    ...BASIC,
    ...VOWELS,
  ],
  ms: [
    { s: 'ng', p: 'C:ㅇ' },
    { s: 'ny', p: 'C:ㄴ|G:ㅣ' },
    { s: 'sy', p: 'C:ㅅ|G:ㅣ' },
    { s: 'kh', p: 'C:ㅋ' },
    { s: 'c', p: 'C:ㅊ' },
    { s: 'j', p: 'C:ㅈ' },
    { s: 'g', p: 'C:ㄱ' },
    ...BASIC,
    ...VOWELS,
  ],
  tr: [
    { s: 'ş', p: 'C:ㅅ' },
    { s: 'ç', p: 'C:ㅊ' },
    { s: 'ğ', p: '' },
    { s: 'ı', p: 'V:ㅡ' },
    { s: 'ö', p: 'V:ㅚ' },
    { s: 'ü', p: 'V:ㅟ' },
    { s: 'c', p: 'C:ㅈ' },
    { s: 'j', p: 'C:ㅈ' },
    { s: 'g', p: 'C:ㄱ' },
    { s: 'y', p: 'G:ㅣ' },
    ...BASIC,
    ...VOWELS,
  ],
  de: [
    { s: 'tsch', p: 'C:ㅊ' },
    { s: 'sch', p: 'C:ㅅ|G:ㅠ' },
    { s: 'ch', p: 'C:ㅎ' },
    { s: 'ei', p: 'V:ㅏ|G:ㅣ' },
    { s: 'ai', p: 'V:ㅏ|G:ㅣ' },
    { s: 'ie', p: 'V:ㅣ' },
    { s: 'eu', p: 'V:ㅗ|G:ㅣ' },
    { s: 'äu', p: 'V:ㅗ|G:ㅣ' },
    { s: 'au', p: 'V:ㅏ|V:ㅜ' },
    { s: 'z', p: 'C:ㅊ' },
    { s: 'w', p: 'C:ㅂ' },
    { s: 'v', p: 'C:ㅍ' },
    { s: 'ü', p: 'V:ㅟ' },
    { s: 'ö', p: 'V:ㅚ' },
    { s: 'ä', p: 'V:ㅔ' },
    { s: 'ß', p: 'C:ㅅ' },
    { s: 'j', p: 'C:ㅈ' },
    { s: 'g', p: 'C:ㄱ' },
    { s: 'c', p: 'C:ㅋ' },
    ...BASIC,
    ...VOWELS,
  ],
  fr: [
    { s: 'eau', p: 'V:ㅗ' },
    { s: 'eux', p: 'V:ㅗ' },
    { s: 'œu', p: 'V:ㅚ' },
    { s: 'ou', p: 'V:ㅜ' },
    { s: 'oi', p: 'V:ㅘ' },
    { s: 'au', p: 'V:ㅗ' },
    { s: 'ai', p: 'V:ㅔ' },
    { s: 'ei', p: 'V:ㅔ' },
    { s: 'an', p: 'V:ㅏ|C:ㅇ' },
    { s: 'am', p: 'V:ㅏ|C:ㅇ' },
    { s: 'en', p: 'V:ㅏ|C:ㅇ' },
    { s: 'em', p: 'V:ㅏ|C:ㅇ' },
    { s: 'on', p: 'V:ㅗ|C:ㅇ' },
    { s: 'om', p: 'V:ㅗ|C:ㅇ' },
    { s: 'in', p: 'V:ㅣ|C:ㅇ' },
    { s: 'im', p: 'V:ㅣ|C:ㅇ' },
    { s: 'ain', p: 'V:ㅣ|C:ㅇ' },
    { s: 'ein', p: 'V:ㅣ|C:ㅇ' },
    { s: 'un', p: 'V:ㅓ|C:ㅇ' },
    { s: 'ch', p: 'C:ㅅ' },
    { s: 'ph', p: 'C:ㅍ' },
    { s: 'gn', p: 'C:ㄴ|G:ㅣ' },
    { s: 'qu', p: 'C:ㅋ' },
    { s: 'ç', p: 'C:ㅅ' },
    { s: 'h', p: '' },
    { s: 'j', p: 'C:ㅈ' },
    { s: 'c', p: 'C:ㄱ' },
    { s: 'g', p: 'C:ㄱ' },
    ...BASIC,
    ...VOWELS,
  ],
}

/** French drops most final consonants and the mute e. */
function frenchWordEnd(word: string): string {
  let w = word
  if (/(ent|es|e)$/.test(w) && w.length > 3) w = w.replace(/(ent|es|e)$/, '')
  else if (/(er|ez)$/.test(w) && w.length > 3) w = w.replace(/(er|ez)$/, 'e')
  else if (/[stdxzpg]$/.test(w) && w.length > 2) w = w.slice(0, -1)
  return w
}

/** Portuguese drops the last vowel to ㅣ/ㅜ (obrigado → 오브리가두). */
function portugueseLastVowel(word: string): string | null {
  if (/e$/i.test(word)) return 'ㅣ'
  if (/o$/i.test(word)) return 'ㅜ'
  return null
}

function wordToPhon(word: string, lang: LatinLang): Phon[] {
  const maxLen = 4
  const rules = RULES[lang]
  const phon: Phon[] = []
  for (let i = 0; i < word.length; ) {
    let matched = false
    for (let len = Math.min(maxLen, word.length - i); len >= 1; len--) {
      const chunk = word.slice(i, i + len)
      const rule = rules.find((r) => r.s === chunk)
      if (!rule) continue
      phon.push(...parseTokens(rule.p))
      i += len
      matched = true
      break
    }
    if (!matched) {
      // Unknown letter (apostrophe, loan symbol): keep a gap, do not guess.
      i += 1
    }
  }
  if (lang === 'pt') {
    const last = portugueseLastVowel(word)
    if (last) {
      const tail = phon[phon.length - 1]
      if (tail && tail.t === 'V') phon[phon.length - 1] = { t: 'V', j: last }
    }
  }
  if (lang === 'fr' && /r$/i.test(word)) phon.push({ t: 'V', j: 'ㅡ' })
  return phon
}

const WORD_RE = /[\p{L}\p{M}]+/gu

/** Reads a Latin-script sentence in Hangul as far as the rules go. */
export function latinToHangul(text: string, lang: LatinLang): string {
  const clean = text.trim()
  if (!clean) return ''
  let out = ''
  let last = 0
  for (const m of clean.matchAll(WORD_RE)) {
    const start = m.index ?? 0
    const word = clean.slice(start, start + m[0].length)
    out += clean.slice(last, start)
    const prepared = lang === 'fr' ? frenchWordEnd(word.toLowerCase()) : word.toLowerCase()
    out += renderWord(wordToPhon(prepared, lang))
    last = start + m[0].length
  }
  out += clean.slice(last)
  return out.replace(/\s+/g, ' ').trim()
}
