// Groups phoneme tokens (consonant / vowel / glide jamo) into Hangul syllables.
// Shared by the Cyrillic and Latin readers, so both follow the same Korean
// habit of writing consonant clusters with 'ㅡ' (strada → 스트라다) and closing
// a syllable with a final where Korean allows one (campo → 캄포).

import { compose, FINALS, type Syllable } from '../hangul'

export type Phon = { t: 'C' | 'V' | 'G'; j: string }

/** Glide + vowel pairs that Hangul writes as one medial. */
const GLIDE_MERGE: Record<string, string> = {
  'ㅣㅏ': 'ㅑ',
  'ㅣㅓ': 'ㅕ',
  'ㅣㅗ': 'ㅛ',
  'ㅣㅜ': 'ㅠ',
  'ㅣㅔ': 'ㅖ',
  'ㅣㅐ': 'ㅒ',
  'ㅣㅣ': 'ㅣ',
  'ㅜㅏ': 'ㅘ',
  'ㅜㅓ': 'ㅝ',
  'ㅜㅔ': 'ㅞ',
  'ㅜㅣ': 'ㅟ',
  'ㅜㅐ': 'ㅙ',
  'ㅜㅗ': 'ㅗ',
  'ㅜㅡ': 'ㅜ',
}

const FINAL_SET = new Set(FINALS.filter(Boolean))

/** How a foreign consonant is written at the end of a syllable (t → ㅅ, p → ㅂ). */
const FINAL_MAP: Record<string, string> = {
  'ㄱ': 'ㄱ',
  'ㄲ': 'ㄱ',
  'ㄴ': 'ㄴ',
  'ㄷ': 'ㄷ',
  'ㄹ': 'ㄹ',
  'ㅁ': 'ㅁ',
  'ㅂ': 'ㅂ',
  'ㅅ': 'ㅅ',
  'ㅆ': 'ㅅ',
  'ㅇ': 'ㅇ',
  'ㅈ': 'ㅅ',
  'ㅊ': 'ㅅ',
  'ㅋ': 'ㄱ',
  'ㅌ': 'ㅅ',
  'ㅍ': 'ㅂ',
  'ㅎ': 'ㄷ',
}

/** Only these close a syllable inside a word; others get their own 'ㅡ'. */
const SONORANT = new Set(['ㅁ', 'ㄴ', 'ㅇ', 'ㄹ'])

function finalOf(j: string): string {
  const f = FINAL_MAP[j] ?? ''
  return FINAL_SET.has(f) ? f : ''
}

export function renderWord(phon: Phon[]): string {
  const out: Syllable[] = []
  let pending: string[] = []
  let glide = ''

  const flushGlide = () => {
    if (!glide) return
    out.push({ ini: 'ㅇ', med: glide, fin: '' })
    glide = ''
  }

  for (const p of phon) {
    if (p.t === 'C') {
      flushGlide()
      pending.push(p.j)
      continue
    }
    if (p.t === 'G') {
      glide = GLIDE_MERGE[glide + p.j] ?? p.j
      continue
    }
    let med = p.j
    if (glide) {
      const merged = GLIDE_MERGE[glide + p.j]
      if (merged) {
        med = merged
      } else {
        out.push({ ini: 'ㅇ', med: glide, fin: '' })
      }
      glide = ''
    }
    // A sonorant with no vowel of its own before another consonant closes the
    // previous syllable: campo → 캄포, Salamat → 사라맛.
    if (
      pending.length >= 2 &&
      out.length &&
      !out[out.length - 1].fin &&
      SONORANT.has(pending[0]) &&
      finalOf(pending[0])
    ) {
      out[out.length - 1].fin = finalOf(pending.shift() as string)
    }
    if (pending.length > 1) {
      for (const c of pending.slice(0, -1)) out.push({ ini: c, med: 'ㅡ', fin: '' })
      pending = pending.slice(-1)
    }
    const ini = pending.pop() ?? 'ㅇ'
    out.push({ ini, med, fin: '' })
  }

  if (glide) out.push({ ini: 'ㅇ', med: glide, fin: '' })
  const lastFin = pending.length === 1 && out.length && !out[out.length - 1].fin ? finalOf(pending[0]) : ''
  if (lastFin) {
    out[out.length - 1].fin = lastFin
  } else {
    for (const c of pending) out.push({ ini: c, med: 'ㅡ', fin: '' })
  }
  return out.map(compose).filter(Boolean).join('')
}

/** Parses the compact rule form "C:ㄱ|V:ㅏ" into phonemes. */
export function parseTokens(spec: string): Phon[] {
  const out: Phon[] = []
  for (const part of spec.split('|')) {
    if (!part) continue
    const [kind, j] = part.split(':')
    if ((kind === 'C' || kind === 'V' || kind === 'G') && j) out.push({ t: kind, j })
  }
  return out
}
