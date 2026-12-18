// Japanese kana → Korean reading (기본 발음 안내, no API key needed).
//
// Converts hiragana / katakana to Hangul syllables the way Korean reading
// guides write Japanese: こんしゅう → 콘슈-, よてい → 요테-, は (particle) → 와,
// です → 데스. Kanji cannot be read without a dictionary, so each run of
// unknown characters becomes '?' — a Gemini key replaces this with a full
// natural reading.

import { attachFinal, composeAll, hasFinal, type Syllable } from '../hangul'

type JamoPair = [string, string]

const BASE: Record<string, JamoPair> = {}

function put(map: Record<string, JamoPair>, keys: string, ini: string, meds: string): void {
  const ks = [...keys]
  const ms = [...meds]
  ks.forEach((k, i) => {
    const m = ms[i]
    if (m) map[k] = [ini, m]
  })
}

put(BASE, 'あいうえお', 'ㅇ', 'ㅏㅣㅜㅔㅗ')
put(BASE, 'ぁぃぅぇぉ', 'ㅇ', 'ㅏㅣㅜㅔㅗ')
put(BASE, 'かきくけこ', 'ㅋ', 'ㅏㅣㅜㅔㅗ')
put(BASE, 'がぎぐげご', 'ㄱ', 'ㅏㅣㅜㅔㅗ')
put(BASE, 'さしすせそ', 'ㅅ', 'ㅏㅣㅜㅔㅗ')
put(BASE, 'ざじずぜぞ', 'ㅈ', 'ㅏㅣㅜㅔㅗ')
put(BASE, 'たちつてと', 'ㅌ', 'ㅏㅣㅜㅔㅗ')
put(BASE, 'だぢづでど', 'ㄷ', 'ㅏㅣㅜㅔㅗ')
put(BASE, 'なにぬねの', 'ㄴ', 'ㅏㅣㅜㅔㅗ')
put(BASE, 'はひふへほ', 'ㅎ', 'ㅏㅣㅜㅔㅗ')
put(BASE, 'ばびぶべぼ', 'ㅂ', 'ㅏㅣㅜㅔㅗ')
put(BASE, 'ぱぴぷぺぽ', 'ㅍ', 'ㅏㅣㅜㅔㅗ')
put(BASE, 'まみむめも', 'ㅁ', 'ㅏㅣㅜㅔㅗ')
put(BASE, 'やゆよ', 'ㅇ', 'ㅑㅠㅛ')
put(BASE, 'ゃゅょ', 'ㅇ', 'ㅑㅠㅛ')
put(BASE, 'らりるれろ', 'ㄹ', 'ㅏㅣㅜㅔㅗ')
put(BASE, 'わ', 'ㅇ', 'ㅘ')
put(BASE, 'を', 'ㅇ', 'ㅗ')
put(BASE, 'ゔ', 'ㅂ', 'ㅜ')

// Kana that break the row pattern: ち/つ/す/ず/ぢ/づ.
BASE['ち'] = ['ㅊ', 'ㅣ']
BASE['つ'] = ['ㅊ', 'ㅡ']
BASE['す'] = ['ㅅ', 'ㅡ']
BASE['ず'] = ['ㅈ', 'ㅡ']
BASE['ぢ'] = ['ㅈ', 'ㅣ']
BASE['づ'] = ['ㅈ', 'ㅡ']

// Katakana base kana share the same reading (ァ..ヶ are +0x60 from ぁ..ゖ).
for (const [kana, pair] of Object.entries(BASE)) {
  const cp = kana.codePointAt(0) ?? 0
  if (cp >= 0x3041 && cp <= 0x3096) {
    BASE[String.fromCodePoint(cp + 0x60)] = pair
  }
}

const DIGRAPHS: Record<string, JamoPair> = {
  きゃ: ['ㅋ', 'ㅑ'], きゅ: ['ㅋ', 'ㅠ'], きょ: ['ㅋ', 'ㅛ'],
  ぎゃ: ['ㄱ', 'ㅑ'], ぎゅ: ['ㄱ', 'ㅠ'], ぎょ: ['ㄱ', 'ㅛ'],
  しゃ: ['ㅅ', 'ㅑ'], しゅ: ['ㅅ', 'ㅠ'], しょ: ['ㅅ', 'ㅛ'],
  じゃ: ['ㅈ', 'ㅑ'], じゅ: ['ㅈ', 'ㅠ'], じょ: ['ㅈ', 'ㅛ'],
  ちゃ: ['ㅊ', 'ㅏ'], ちゅ: ['ㅊ', 'ㅠ'], ちょ: ['ㅊ', 'ㅛ'],
  ぢゃ: ['ㅈ', 'ㅑ'], ぢゅ: ['ㅈ', 'ㅠ'], ぢょ: ['ㅈ', 'ㅛ'],
  にゃ: ['ㄴ', 'ㅑ'], にゅ: ['ㄴ', 'ㅠ'], にょ: ['ㄴ', 'ㅛ'],
  ひゃ: ['ㅎ', 'ㅑ'], ひゅ: ['ㅎ', 'ㅠ'], ひょ: ['ㅎ', 'ㅛ'],
  びゃ: ['ㅂ', 'ㅑ'], びゅ: ['ㅂ', 'ㅠ'], びょ: ['ㅂ', 'ㅛ'],
  ぴゃ: ['ㅍ', 'ㅑ'], ぴゅ: ['ㅍ', 'ㅠ'], ぴょ: ['ㅍ', 'ㅛ'],
  みゃ: ['ㅁ', 'ㅑ'], みゅ: ['ㅁ', 'ㅠ'], みょ: ['ㅁ', 'ㅛ'],
  りゃ: ['ㄹ', 'ㅑ'], りゅ: ['ㄹ', 'ㅠ'], りょ: ['ㄹ', 'ㅛ'],
  // Katakana loan-word combinations.
  てぃ: ['ㅌ', 'ㅣ'], でぃ: ['ㄷ', 'ㅣ'], とぅ: ['ㅌ', 'ㅜ'], どぅ: ['ㄷ', 'ㅜ'],
  うぃ: ['ㅇ', 'ㅟ'], うぇ: ['ㅇ', 'ㅞ'], うぉ: ['ㅇ', 'ㅝ'],
  しぇ: ['ㅅ', 'ㅔ'], じぇ: ['ㅈ', 'ㅔ'], ちぇ: ['ㅊ', 'ㅔ'],
  つぁ: ['ㅊ', 'ㅏ'], つぃ: ['ㅊ', 'ㅣ'], つぇ: ['ㅊ', 'ㅔ'], つぉ: ['ㅊ', 'ㅗ'],
  ふぁ: ['ㅍ', 'ㅏ'], ふぃ: ['ㅍ', 'ㅣ'], ふぇ: ['ㅍ', 'ㅔ'], ふぉ: ['ㅍ', 'ㅗ'], ふゅ: ['ㅎ', 'ㅠ'],
  う゛ぁ: ['ㅂ', 'ㅏ'], う゛ぃ: ['ㅂ', 'ㅣ'], う゛ぇ: ['ㅂ', 'ㅔ'], う゛ぉ: ['ㅂ', 'ㅗ'],
  // Katakana digraphs.
  キャ: ['ㅋ', 'ㅑ'], キュ: ['ㅋ', 'ㅠ'], キョ: ['ㅋ', 'ㅛ'],
  ギャ: ['ㄱ', 'ㅑ'], ギュ: ['ㄱ', 'ㅠ'], ギョ: ['ㄱ', 'ㅛ'],
  シャ: ['ㅅ', 'ㅑ'], シュ: ['ㅅ', 'ㅠ'], ショ: ['ㅅ', 'ㅛ'],
  ジャ: ['ㅈ', 'ㅑ'], ジュ: ['ㅈ', 'ㅠ'], ジョ: ['ㅈ', 'ㅛ'],
  チャ: ['ㅊ', 'ㅏ'], チュ: ['ㅊ', 'ㅠ'], チョ: ['ㅊ', 'ㅛ'],
  ニャ: ['ㄴ', 'ㅑ'], ニュ: ['ㄴ', 'ㅠ'], ニョ: ['ㄴ', 'ㅛ'],
  ヒャ: ['ㅎ', 'ㅑ'], ヒュ: ['ㅎ', 'ㅠ'], ヒョ: ['ㅎ', 'ㅛ'],
  ビャ: ['ㅂ', 'ㅑ'], ビュ: ['ㅂ', 'ㅠ'], ビョ: ['ㅂ', 'ㅛ'],
  ピャ: ['ㅍ', 'ㅑ'], ピュ: ['ㅍ', 'ㅠ'], ピョ: ['ㅍ', 'ㅛ'],
  ミャ: ['ㅁ', 'ㅑ'], ミュ: ['ㅁ', 'ㅠ'], ミョ: ['ㅁ', 'ㅛ'],
  リャ: ['ㄹ', 'ㅑ'], リュ: ['ㄹ', 'ㅠ'], リョ: ['ㄹ', 'ㅛ'],
  ティ: ['ㅌ', 'ㅣ'], ディ: ['ㄷ', 'ㅣ'], トゥ: ['ㅌ', 'ㅜ'], ドゥ: ['ㄷ', 'ㅜ'],
  ウィ: ['ㅇ', 'ㅟ'], ウェ: ['ㅇ', 'ㅞ'], ウォ: ['ㅇ', 'ㅝ'],
  シェ: ['ㅅ', 'ㅔ'], ジェ: ['ㅈ', 'ㅔ'], チェ: ['ㅊ', 'ㅔ'],
  ツァ: ['ㅊ', 'ㅏ'], ツィ: ['ㅊ', 'ㅣ'], ツェ: ['ㅊ', 'ㅔ'], ツォ: ['ㅊ', 'ㅗ'],
  ファ: ['ㅍ', 'ㅏ'], フィ: ['ㅍ', 'ㅣ'], フェ: ['ㅍ', 'ㅔ'], フォ: ['ㅍ', 'ㅗ'], フュ: ['ㅎ', 'ㅠ'],
  ヴァ: ['ㅂ', 'ㅏ'], ヴィ: ['ㅂ', 'ㅣ'], ヴェ: ['ㅂ', 'ㅔ'], ヴォ: ['ㅂ', 'ㅗ'],
}

const HALFWIDTH: Record<string, string> = {
  '｡': '。', '｢': '「', '｣': '」', '､': '、', '･': '・', 'ｰ': 'ー',
  'ｦ': 'ヲ', 'ｧ': 'ァ', 'ｨ': 'ィ', 'ｩ': 'ゥ', 'ｪ': 'ェ', 'ｫ': 'ォ', 'ｬ': 'ャ', 'ｭ': 'ュ', 'ｮ': 'ョ', 'ｯ': 'ッ',
  'ｱ': 'ア', 'ｲ': 'イ', 'ｳ': 'ウ', 'ｴ': 'エ', 'ｵ': 'オ', 'ｶ': 'カ', 'ｷ': 'キ', 'ｸ': 'ク', 'ｹ': 'ケ', 'ｺ': 'コ',
  'ｻ': 'サ', 'ｼ': 'シ', 'ｽ': 'ス', 'ｾ': 'セ', 'ｿ': 'ソ', 'ﾀ': 'タ', 'ﾁ': 'チ', 'ﾂ': 'ツ', 'ﾃ': 'テ', 'ﾄ': 'ト',
  'ﾅ': 'ナ', 'ﾆ': 'ニ', 'ﾇ': 'ヌ', 'ﾈ': 'ネ', 'ﾉ': 'ノ', 'ﾊ': 'ハ', 'ﾋ': 'ヒ', 'ﾌ': 'フ', 'ﾍ': 'ヘ', 'ﾎ': 'ホ',
  'ﾏ': 'マ', 'ﾐ': 'ミ', 'ﾑ': 'ム', 'ﾒ': 'メ', 'ﾓ': 'モ', 'ﾔ': 'ヤ', 'ﾕ': 'ユ', 'ﾖ': 'ヨ', 'ﾗ': 'ラ', 'ﾘ': 'リ',
  'ﾙ': 'ル', 'ﾚ': 'レ', 'ﾛ': 'ロ', 'ﾜ': 'ワ', 'ﾝ': 'ン', 'ﾞ': '゛', 'ﾟ': '゜',
}

const VOICED: Record<string, string> = {
  か: 'が', き: 'ぎ', く: 'ぐ', け: 'げ', こ: 'ご', さ: 'ざ', し: 'じ', す: 'ず', せ: 'ぜ', そ: 'ぞ',
  た: 'だ', ち: 'ぢ', つ: 'づ', て: 'で', と: 'ど', は: 'ば', ひ: 'び', ふ: 'ぶ', へ: 'べ', ほ: 'ぼ', う: 'ゔ',
  カ: 'ガ', キ: 'ギ', ク: 'グ', ケ: 'ゲ', コ: 'ゴ', サ: 'ザ', シ: 'ジ', ス: 'ズ', セ: 'ゼ', ソ: 'ゾ',
  タ: 'ダ', チ: 'ヂ', ツ: 'ヅ', テ: 'デ', ト: 'ド', ハ: 'バ', ヒ: 'ビ', フ: 'ブ', ヘ: 'ベ', ホ: 'ボ', ウ: 'ヴ',
}

const HANDAKUTEN: Record<string, string> = {
  は: 'ぱ', ひ: 'ぴ', ふ: 'ぷ', へ: 'ぺ', ほ: 'ぽ', ハ: 'パ', ヒ: 'ピ', フ: 'プ', ヘ: 'ペ', ホ: 'ポ',
}

const PUNCT: Record<string, string> = {
  '。': '.', '．': '.', '、': ', ', '，': ', ', '！': '!', '？': '?', '「': '', '」': '', '『': '', '』': '',
  '（': '(', '）': ')', '〜': '~', '～': '~', '・': ' ', '：': ': ', '；': '; ', '　': ' ', 'ー': '-',
}

function toFullwidth(text: string): string {
  let out = ''
  for (const ch of text) {
    const mapped = HALFWIDTH[ch] ?? ch
    if (mapped === '゛' || mapped === '゜') {
      const table = mapped === '゛' ? VOICED : HANDAKUTEN
      const last = out.slice(-1)
      if (table[last]) {
        out = out.slice(0, -1) + table[last]
        continue
      }
    }
    out += mapped
  }
  return out
}

function isKanji(ch: string): boolean {
  const cp = ch.codePointAt(0) ?? 0
  return (cp >= 0x4e00 && cp <= 0x9fff) || (cp >= 0x3400 && cp <= 0x4dbf) || (cp >= 0xf900 && cp <= 0xfaff)
}

function isSentencePunct(ch: string | undefined): boolean {
  if (!ch) return true
  return '。、！？，．,.!?;: \u3000'.includes(ch)
}

function isKatakana(ch: string | undefined): boolean {
  if (!ch) return false
  const cp = ch.codePointAt(0) ?? 0
  return cp >= 0x30a0 && cp <= 0x30ff
}

function isKana(ch: string | undefined): boolean {
  if (!ch) return false
  return ch in BASE || ch in DIGRAPHS || ch === 'ん' || ch === 'っ'
}

function isParticleHa(chars: string[], i: number): boolean {
  const prev = chars[i - 1]
  const next = chars[i + 1]
  if (!isKana(prev) && !isKanji(prev ?? '')) return false
  if (next === undefined || isSentencePunct(next)) return true
  if (isKanji(next) || isKatakana(next)) return true
  return false
}

/** Converts Japanese kana text to a Korean reading. Returns '' when nothing is readable. */
export function japaneseToHangul(text: string): string {
  const chars = [...toFullwidth(text)]
  const out: Array<Syllable | string> = []
  let wordSyllables = 0

  const prevSyllable = (): Syllable | null => {
    const last = out[out.length - 1]
    return last && typeof last !== 'string' ? last : null
  }
  const pushSyllable = (pair: JamoPair, fin = ''): void => {
    out.push({ ini: pair[0], med: pair[1], fin })
    wordSyllables += 1
  }
  const pushText = (s: string): void => {
    out.push(s)
    if (s.trim() === '' || s === ',' || /^[.,!?:;]+$/.test(s)) wordSyllables = 0
  }
  const pushUnknown = (): void => {
    if (out[out.length - 1] !== '?') out.push('?')
  }

  for (let i = 0; i < chars.length; i++) {
    const c = chars[i]

    // Long vowel marks: ー, and う/お after an o/u vowel, い after an e vowel.
    if (c === 'ー') {
      if (prevSyllable()) out.push('-')
      continue
    }
    if (c === 'う' || c === 'ウ') {
      const prev = prevSyllable()
      if (prev && (prev.med === 'ㅗ' || prev.med === 'ㅜ')) {
        out.push('-')
        continue
      }
    }
    if (c === 'お' || c === 'オ') {
      const prev = prevSyllable()
      if (prev && prev.med === 'ㅗ') {
        out.push('-')
        continue
      }
    }
    if (c === 'い' || c === 'イ') {
      const prev = prevSyllable()
      if (prev && prev.med === 'ㅔ' && wordSyllables >= 2) {
        out.push('-')
        continue
      }
    }

    if (c === 'ん' || c === 'ン') {
      const prev = prevSyllable()
      if (prev && !hasFinal(prev)) attachFinal([prev], 'ㄴ')
      else pushSyllable(['ㅇ', 'ㅡ'], 'ㄴ')
      continue
    }
    if (c === 'っ' || c === 'ッ') {
      const prev = prevSyllable()
      if (prev && !hasFinal(prev)) attachFinal([prev], 'ㅅ')
      continue
    }

    if (c === 'を' || c === 'ヲ') {
      pushSyllable(['ㅇ', 'ㅗ'])
      continue
    }
    if (c === 'は') {
      if (isParticleHa(chars, i)) {
        pushSyllable(['ㅇ', 'ㅘ'])
        continue
      }
    }
    if (c === 'へ') {
      const prev = chars[i - 1]
      const next = chars[i + 1]
      if ((isKana(prev) || isKanji(prev ?? '')) && (next === undefined || isSentencePunct(next) || isKanji(next) || isKatakana(next))) {
        pushSyllable(['ㅇ', 'ㅔ'])
        continue
      }
    }

    const pair2 = DIGRAPHS[c + (chars[i + 1] ?? '')]
    if (pair2) {
      pushSyllable(pair2)
      i += 1
      continue
    }
    const pair = BASE[c]
    if (pair) {
      pushSyllable(pair)
      continue
    }

    if (c in PUNCT) {
      pushText(PUNCT[c])
      continue
    }
    if (isKanji(c)) {
      pushUnknown()
      continue
    }
    if (/^[A-Za-z0-9]$/.test(c)) {
      pushText(c)
      continue
    }
    if (c.trim() === '') {
      pushText(' ')
      continue
    }
  }

  let result = ''
  for (const item of out) result += typeof item === 'string' ? item : composeAll([item])
  result = result.replace(/[ \t]{2,}/g, ' ').replace(/\s+([.,!?])/g, '$1').trim()
  return /[가-힣]/.test(result) ? result : ''
}
