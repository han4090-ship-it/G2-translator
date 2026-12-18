// Russian / Ukrainian → Korean reading (기본 발음 안내, no API key needed).
//
// Cyrillic is close to phonetic, so each letter maps to Korean phonemes and
// jamo.ts groups them: Привет → 프리베트, Спасибо → 스파시보,
// Добрий день → 도브리 덴. Soft/hard signs are dropped and palatalisation is
// only approximated; a Gemini key gives a natural reading.

import { parseTokens, renderWord, type Phon } from './jamo'

interface Letter {
  /** Phonemes, "C:ㄱ|V:ㅏ". */
  p: string
  /** Vowel that depends on the previous letter (Cyrillic е/є). */
  contextual?: boolean
}

const RU: Record<string, Letter> = {
  а: { p: 'V:ㅏ' },
  б: { p: 'C:ㅂ' },
  в: { p: 'C:ㅂ' },
  г: { p: 'C:ㄱ' },
  д: { p: 'C:ㄷ' },
  е: { p: 'V:ㅔ', contextual: true },
  ё: { p: 'G:ㅣ|V:ㅗ' },
  ж: { p: 'C:ㅈ' },
  з: { p: 'C:ㅈ' },
  и: { p: 'V:ㅣ' },
  й: { p: 'G:ㅣ' },
  к: { p: 'C:ㅋ' },
  л: { p: 'C:ㄹ' },
  м: { p: 'C:ㅁ' },
  н: { p: 'C:ㄴ' },
  о: { p: 'V:ㅗ' },
  п: { p: 'C:ㅍ' },
  р: { p: 'C:ㄹ' },
  с: { p: 'C:ㅅ' },
  т: { p: 'C:ㅌ' },
  у: { p: 'V:ㅜ' },
  ф: { p: 'C:ㅍ' },
  х: { p: 'C:ㅎ' },
  ц: { p: 'C:ㅊ' },
  ч: { p: 'C:ㅊ' },
  ш: { p: 'C:ㅅ' },
  щ: { p: 'C:ㅅ|G:ㅣ' },
  ъ: { p: '' },
  ы: { p: 'V:ㅡ' },
  ь: { p: '' },
  э: { p: 'V:ㅔ' },
  ю: { p: 'G:ㅣ|V:ㅜ' },
  я: { p: 'G:ㅣ|V:ㅏ' },
}

const UK: Record<string, Letter> = {
  ...RU,
  // Ukrainian letters that differ from Russian.
  і: { p: 'V:ㅣ' },
  ї: { p: 'V:ㅣ' },
  є: { p: 'V:ㅔ', contextual: true },
  ґ: { p: 'C:ㄱ' },
  и: { p: 'V:ㅡ' },
  е: { p: 'V:ㅔ' },
  ё: { p: 'G:ㅣ|V:ㅗ' },
  ъ: { p: '' },
  ы: { p: 'V:ㅡ' },
  э: { p: 'V:ㅔ' },
}

const WORD_RE = /[\p{L}\p{M}]+/gu

function wordToPhon(word: string, table: Record<string, Letter>): Phon[] {
  const phon: Phon[] = []
  for (const raw of word) {
    const ch = raw.toLowerCase()
    const letter = table[ch]
    if (!letter) continue
    let spec = letter.p
    if (letter.contextual) {
      const prev = phon[phon.length - 1]
      spec = prev && prev.t === 'C' ? 'V:ㅔ' : 'V:ㅖ'
    }
    phon.push(...parseTokens(spec))
  }
  return phon
}

/** Reads a Russian (lang 'ru') or Ukrainian (lang 'uk') sentence in Hangul. */
export function cyrillicToHangul(text: string, lang: 'ru' | 'uk'): string {
  const clean = text.trim()
  if (!clean) return ''
  const table = lang === 'uk' ? UK : RU
  let out = ''
  let last = 0
  for (const m of clean.matchAll(WORD_RE)) {
    const start = m.index ?? 0
    out += clean.slice(last, start)
    out += renderWord(wordToPhon(m[0], table))
    last = start + m[0].length
  }
  out += clean.slice(last)
  return out.replace(/\s+/g, ' ').trim()
}
