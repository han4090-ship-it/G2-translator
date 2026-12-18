// Vietnamese → Korean reading (기본 발음 안내, no API key needed).
//
// Vietnamese spelling is close to phonetic, so each syllable is parsed into
// onset + vowel cluster + coda and written in Hangul: Xin chào → 신 짜오,
// Cảm ơn → 깜 언, Bao nhiêu tiền? → 바오 니에우 띠엔?  Tone marks are dropped
// (Hangul cannot show them); a Gemini key gives a more natural reading.

import { compose, type Syllable } from '../hangul'

const VOWEL_FORMS: Record<string, string> = {}

function forms(base: string, chars: string): void {
  for (const ch of chars) VOWEL_FORMS[ch] = base
}

forms('a', 'aàáảãạ')
forms('ă', 'ăằắẳẵặ')
forms('â', 'âầấẩẫậ')
forms('e', 'eèéẻẽẹ')
forms('ê', 'êềếểễệ')
forms('i', 'iìíỉĩị')
forms('o', 'oòóỏõọ')
forms('ô', 'ôồốổỗộ')
forms('ơ', 'ơờớởỡợ')
forms('u', 'uùúủũụ')
forms('ư', 'ưừứửữự')
forms('y', 'yỳýỷỹỵ')

const VOWELS = new Set([...'aăâeêioôơuưy'])

const ONSETS: Array<[string, string]> = [
  ['ngh', 'ㅇ'],
  ['ch', 'ㅉ'],
  ['gh', 'ㄱ'],
  ['gi', 'ㅈ'],
  ['kh', 'ㅋ'],
  ['ng', 'ㅇ'],
  ['nh', 'ㄴ'],
  ['ph', 'ㅍ'],
  ['qu', 'ㄲ'],
  ['th', 'ㅌ'],
  ['tr', 'ㅉ'],
  ['b', 'ㅂ'],
  ['c', 'ㄲ'],
  ['d', 'ㅈ'],
  ['đ', 'ㄷ'],
  ['g', 'ㄱ'],
  ['h', 'ㅎ'],
  ['k', 'ㄲ'],
  ['l', 'ㄹ'],
  ['m', 'ㅁ'],
  ['n', 'ㄴ'],
  ['p', 'ㅍ'],
  ['r', 'ㄹ'],
  ['s', 'ㅅ'],
  ['t', 'ㄸ'],
  ['v', 'ㅂ'],
  ['x', 'ㅅ'],
]

const CODA: Record<string, string> = {
  c: 'ㄱ',
  ch: 'ㅅ',
  k: 'ㄱ',
  m: 'ㅁ',
  n: 'ㄴ',
  ng: 'ㅇ',
  nh: 'ㄴ',
  p: 'ㅂ',
  t: 'ㅅ',
}

const CLUSTERS: Record<string, string[]> = {
  a: ['ㅏ'],
  ă: ['ㅏ'],
  â: ['ㅓ'],
  e: ['ㅔ'],
  ê: ['ㅔ'],
  i: ['ㅣ'],
  o: ['ㅗ'],
  ô: ['ㅗ'],
  ơ: ['ㅓ'],
  u: ['ㅜ'],
  ư: ['ㅡ'],
  y: ['ㅣ'],
  ai: ['ㅏ', 'ㅣ'],
  ao: ['ㅏ', 'ㅗ'],
  au: ['ㅏ', 'ㅜ'],
  ay: ['ㅏ', 'ㅣ'],
  âu: ['ㅓ', 'ㅜ'],
  ây: ['ㅓ', 'ㅣ'],
  eo: ['ㅔ', 'ㅗ'],
  êu: ['ㅔ', 'ㅜ'],
  ia: ['ㅣ', 'ㅏ'],
  iê: ['ㅣ', 'ㅔ'],
  iu: ['ㅣ', 'ㅜ'],
  oa: ['ㅘ'],
  oă: ['ㅘ'],
  oe: ['ㅙ'],
  oi: ['ㅗ', 'ㅣ'],
  ôi: ['ㅗ', 'ㅣ'],
  ơi: ['ㅓ', 'ㅣ'],
  oo: ['ㅗ'],
  ua: ['ㅜ', 'ㅏ'],
  uâ: ['ㅜ', 'ㅓ'],
  uê: ['ㅞ'],
  ui: ['ㅜ', 'ㅣ'],
  uô: ['ㅜ', 'ㅗ'],
  uơ: ['ㅜ', 'ㅓ'],
  uy: ['ㅟ'],
  ưa: ['ㅡ', 'ㅏ'],
  ưi: ['ㅡ', 'ㅣ'],
  ưu: ['ㅡ', 'ㅜ'],
  ươ: ['ㅡ', 'ㅓ'],
  ya: ['ㅑ'],
  yê: ['ㅕ'],
  ye: ['ㅖ'],
  iêu: ['ㅣ', 'ㅔ', 'ㅜ'],
  yêu: ['ㅕ', 'ㅜ'],
  uôi: ['ㅜ', 'ㅗ', 'ㅣ'],
  ươi: ['ㅡ', 'ㅓ', 'ㅣ'],
  ươu: ['ㅡ', 'ㅓ', 'ㅜ'],
  oai: ['ㅘ', 'ㅣ'],
  oay: ['ㅘ', 'ㅣ'],
  uây: ['ㅜ', 'ㅓ', 'ㅣ'],
  uya: ['ㅟ', 'ㅏ'],
  uyê: ['ㅟ', 'ㅔ'],
}

// After 'qu' the u is a w glide: quán → 꽌, quê → 꿰.
const QU_CLUSTERS: Record<string, string[]> = {
  a: ['ㅘ'],
  ă: ['ㅘ'],
  â: ['ㅘ'],
  e: ['ㅙ'],
  ê: ['ㅞ'],
  i: ['ㅟ'],
  y: ['ㅟ'],
  o: ['ㅘ'],
  ô: ['ㅜ', 'ㅗ'],
  ơ: ['ㅝ'],
  u: ['ㅜ'],
}

function canonicalChar(ch: string): string {
  const lower = ch.toLowerCase()
  if (VOWEL_FORMS[lower]) return VOWEL_FORMS[lower]
  return lower
}

function canonicalWord(word: string): string | null {
  let out = ''
  for (const ch of word) {
    if (!/\p{L}/u.test(ch)) return null
    const c = canonicalChar(ch)
    if (!/^[a-zăâêôơưđ]$/.test(c)) return null
    out += c
  }
  return out || null
}

function splitCluster(cluster: string): string[] | null {
  if (CLUSTERS[cluster]) return CLUSTERS[cluster]
  // Greedy fallback: two-letter clusters, then single vowels.
  const out: string[] = []
  let i = 0
  while (i < cluster.length) {
    const two = cluster.slice(i, i + 2)
    if (two.length === 2 && CLUSTERS[two]) {
      out.push(...CLUSTERS[two])
      i += 2
      continue
    }
    const one = CLUSTERS[cluster[i]]
    if (!one) return null
    out.push(...one)
    i += 1
  }
  return out.length ? out : null
}

function convertSyllable(canon: string): string | null {
  // "gì", "gĩ"… is just the letter g + i (sounds like 지).
  if (canon === 'gi') return compose({ ini: 'ㅈ', med: 'ㅣ', fin: '' })

  let onset = ''
  let onsetIni = 'ㅇ'
  for (const [key, ini] of ONSETS) {
    if (!canon.startsWith(key)) continue
    const rest = canon.slice(key.length)
    if (rest.length > 0 && VOWELS.has(rest[0])) {
      onset = key
      onsetIni = ini
      break
    }
  }
  const rem = canon.slice(onset.length)
  if (!rem) return null

  let vi = 0
  while (vi < rem.length && VOWELS.has(rem[vi])) vi += 1
  const cluster = rem.slice(0, vi)
  const coda = rem.slice(vi)
  if (!cluster) return null
  if (coda && !(coda in CODA)) return null

  const meds = onset === 'qu' ? (QU_CLUSTERS[cluster] ?? splitCluster(cluster)) : splitCluster(cluster)
  if (!meds) return null

  let out = ''
  meds.forEach((med, idx) => {
    const syl: Syllable = {
      ini: idx === 0 ? onsetIni : 'ㅇ',
      med,
      fin: idx === meds.length - 1 ? (CODA[coda] ?? '') : '',
    }
    out += compose(syl)
  })
  return out || null
}

function convertToken(token: string): string {
  const m = /^([^\p{L}]*)(\p{L}[\p{L}\p{M}]*)([^\p{L}]*)$/u.exec(token)
  if (!m) return token
  const [, pre, word, post] = m
  const canon = canonicalWord(word)
  if (!canon) return token
  const converted = convertSyllable(canon)
  return converted ? pre + converted + post : token
}

/** Converts a Vietnamese sentence to a Korean reading. */
export function vietnameseToHangul(text: string): string {
  const parts = text.split(/(\s+)/)
  const out = parts.map((p) => (p.trim() === '' ? p : convertToken(p)))
  return out.join('').trim()
}
