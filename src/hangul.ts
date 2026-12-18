// Small Hangul syllable composer shared by the pronunciation converters.

export const INITIALS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
export const MEDIALS = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'
export const FINALS = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ']

export interface Syllable {
  /** Initial jamo (one of INITIALS), e.g. 'ㄱ'. Default 'ㅇ'. */
  ini: string
  /** Medial jamo (one of MEDIALS), e.g. 'ㅏ'. */
  med: string
  /** Final jamo (one of FINALS without ''), or '' for none. */
  fin: string
}

export function hasFinal(syllable: Syllable): boolean {
  return syllable.fin !== ''
}

/** Compose one syllable. Falls back to '' if the jamo are unknown. */
export function compose(s: Syllable): string {
  const ini = INITIALS.indexOf(s.ini)
  const med = MEDIALS.indexOf(s.med)
  const fin = s.fin ? FINALS.indexOf(s.fin) : 0
  if (ini < 0 || med < 0 || fin < 0) return ''
  return String.fromCharCode(0xac00 + (ini * 21 + med) * 28 + fin)
}

/** Add a final consonant to the last syllable when it has none yet. */
export function attachFinal(list: Syllable[], fin: string): boolean {
  if (!fin) return false
  const last = list[list.length - 1]
  if (!last || last.fin) return false
  if (FINALS.indexOf(fin) <= 0) return false
  last.fin = fin
  return true
}

export function composeAll(list: Syllable[]): string {
  let out = ''
  for (const s of list) {
    const ch = compose(s)
    if (ch) out += ch
  }
  return out
}

export function isHangulSyllable(ch: string): boolean {
  const cp = ch.codePointAt(0) ?? 0
  return cp >= 0xac00 && cp <= 0xd7a3
}

export function containsHangul(text: string): boolean {
  for (const ch of text) if (isHangulSyllable(ch)) return true
  return false
}
