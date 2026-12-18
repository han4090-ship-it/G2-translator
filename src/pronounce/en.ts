// English → Korean reading (기본 발음 안내, no API key needed).
//
// English spelling is irregular, so this uses a small dictionary of common
// travel words plus letter/digraph rules for everything else. It is a rough
// reading aid — a Gemini key gives a natural reading.

import { composeAll, type Syllable } from '../hangul'

const WORDS: Record<string, string> = {
  // Pronouns & function words
  i: '아이', "i'm": '아임', "i'll": '아일', "i'd": '아이드', "i've": '아이브',
  you: '유', "you're": '유어', your: '유어', yours: '유어즈', me: '미', my: '마이', we: '위', "we're": '위어',
  our: '아워', us: '어스', he: '히', him: '힘', his: '히즈', she: '시', her: '허', they: '데이', them: '뎀', their: '데어',
  it: '잇', "it's": '잇츠', its: '잇츠', this: '디스', that: '댓', these: '디즈', those: '도즈',
  the: '더', a: '어', an: '언', to: '투', of: '어브', in: '인', on: '온', at: '앳', for: '포', from: '프롬',
  with: '위드', and: '앤드', or: '오어', but: '벗', not: '낫', no: '노', yes: '예스', ok: '오케이', okay: '오케이',
  is: '이즈', are: '아', am: '앰', was: '와즈', were: '워', be: '비', been: '빈', "isn't": '이즌트', "don't": '돈트',
  "can't": '캔트', "won't": '원트', "doesn't": '더즌트', "didn't": '디든트', "that's": '댓츠', "what's": '왓츠',
  can: '캔', could: '쿠드', would: '우드', should: '슈드', will: '윌', shall: '섈',
  do: '두', does: '더즈', did: '디드', have: '해브', has: '해즈', had: '해드', "let's": '렛츠', let: '렛',
  // Questions & common phrases
  what: '왓', where: '웨어', "where's": '웨어즈', when: '웬', who: '후', how: '하우', why: '와이', which: '위치',
  there: '데어', here: '히어', hello: '헬로', hi: '하이', bye: '바이', goodbye: '굿바이',
  thank: '땡크', thanks: '땡스', welcome: '웰컴', please: '플리즈', sorry: '쏘리',
  excuse: '익스큐즈', help: '헬프', sure: '슈어', maybe: '메이비', fine: '파인', good: '굿', bad: '배드',
  very: '베리', really: '리얼리', much: '머치', many: '매니', more: '모어', less: '레스', some: '썸',
  // Travel & everyday
  water: '워터', food: '푸드', coffee: '커피', tea: '티', beer: '비어', juice: '주스',
  taxi: '택시', bus: '버스', train: '트레인', subway: '서브웨이', station: '스테이션',
  airport: '에어포트', hotel: '호텔', restaurant: '레스토랑', hospital: '하스피털', pharmacy: '파머시',
  bank: '뱅크', market: '마켓', store: '스토어', museum: '뮤지엄', beach: '비치', room: '룸',
  toilet: '토일렛', bathroom: '배스룸', ticket: '티켓', passport: '패스포트', bag: '백', map: '맵',
  money: '머니', price: '프라이스', cheap: '칩', expensive: '익스펜시브', dollar: '달러', dollars: '달러스',
  big: '빅', small: '스몰', open: '오픈', closed: '클로즈드', close: '클로즈', near: '니어', far: '파',
  right: '라이트', left: '레프트', straight: '스트레이트', stop: '스탑', go: '고', going: '고잉',
  come: '컴', want: '원트', need: '니드', like: '라이크', love: '럽', take: '테이크', make: '메이크',
  get: '겟', see: '씨', know: '노', think: '씽크', say: '세이', tell: '텔', give: '기브',
  eat: '이트', drink: '드링크', buy: '바이', pay: '페이', call: '콜', wait: '웨이트', walk: '워크',
  time: '타임', day: '데이', today: '투데이', tomorrow: '투모로우', yesterday: '예스터데이',
  morning: '모닝', afternoon: '애프터눈', evening: '이브닝', night: '나이트',
  minute: '미닛', hour: '아워', week: '위크', month: '먼스', year: '이어',
  one: '원', two: '투', three: '쓰리', four: '포', five: '파이브', six: '식스', seven: '세븐',
  eight: '에이트', nine: '나인', ten: '텐', hundred: '헌드레드', thousand: '싸우전드', million: '밀리언',
  home: '홈', house: '하우스', name: '네임', people: '피플', man: '맨', woman: '우먼', child: '차일드',
  friend: '프렌드', family: '패밀리', phone: '폰', now: '나우', later: '레이터', soon: '순',
  street: '스트리트', road: '로드', city: '씨티', country: '컨트리', english: '잉글리시', korean: '코리안',
  speak: '스피크', understand: '언더스탠드', repeat: '리피트', again: '어겐', slow: '슬로',
  about: '어바웃', address: '어드레스', order: '오더', wi: '와이', fi: '파이', wifi: '와이파이',
  menu: '메뉴', check: '체크', card: '카드', cash: '캐시', change: '체인지', receipt: '리시트',
  bill: '빌', spicy: '스파이시', sweet: '스위트', allergy: '앨러지', doctor: '닥터', medicine: '메디신',
  pain: '페인', sick: '식', hot: '핫', cold: '콜드', quick: '퀵', fast: '패스트',
  breakfast: '브렉퍼스트', lunch: '런치', dinner: '디너', chicken: '치킨', beef: '비프',
  pork: '포크', rice: '라이스', noodles: '누들', soup: '수프', salad: '샐러드', fruit: '프루트',
  corner: '코너', block: '블록', building: '빌딩', floor: '플로어',
  elevator: '엘리베이터', entrance: '엔트런스', exit: '엑시트', platform: '플랫폼', gate: '게이트',
  seat: '시트', window: '윈도', door: '도어', key: '키',
}

const PUNCT_STRIP = /^[^A-Za-z']+|[^A-Za-z']+$/g

const SUFFIXES: Array<[string, string]> = [
  ['tion', '션'], ['sion', '션'], ['ture', '처'], ['ment', '먼트'], ['ness', '니스'],
  ['ful', '풀'], ['able', '어블'], ['ible', '어블'], ['ous', '어스'], ['ive', '이브'],
  ['ing', '잉'], ['ly', '리'], ['er', '어'], ['ed', '드'],
]

const CODA_MAP: Record<string, string> = {
  ㄱ: 'ㄱ', ㄲ: 'ㄱ', ㅋ: 'ㄱ',
  ㄴ: 'ㄴ',
  ㄷ: 'ㄷ', ㄸ: 'ㄷ', ㅅ: 'ㅅ', ㅆ: 'ㅅ', ㅈ: 'ㄷ', ㅉ: 'ㄷ', ㅊ: 'ㄷ', ㅌ: 'ㄷ', ㅎ: 'ㄷ',
  ㄹ: 'ㄹ',
  ㅁ: 'ㅁ',
  ㅂ: 'ㅂ', ㅃ: 'ㅂ', ㅍ: 'ㅂ',
  ㅇ: 'ㅇ',
}

interface Phoneme {
  k: 'c' | 'v'
  j: string
}

function consonantAt(word: string, i: number): { j: string; len: number } | null {
  const rest = word.slice(i)
  const next = word[i + 1] ?? ''
  if (rest.startsWith('tch')) return { j: 'ㅊ', len: 3 }
  if (rest.startsWith('ch')) return { j: 'ㅊ', len: 2 }
  if (rest.startsWith('sh')) return { j: 'ㅅ', len: 2 }
  if (rest.startsWith('th')) return { j: 'ㅆ', len: 2 }
  if (rest.startsWith('ph')) return { j: 'ㅍ', len: 2 }
  if (rest.startsWith('wh')) return { j: 'ㅎ', len: 2 }
  if (rest.startsWith('ck')) return { j: 'ㅋ', len: 2 }
  if (rest.startsWith('kn')) return { j: 'ㄴ', len: 2 }
  if (rest.startsWith('wr')) return { j: 'ㄹ', len: 2 }
  if (rest.startsWith('ng')) return { j: 'ㅇ', len: 2 }
  if (rest.startsWith('qu')) return { j: 'ㅋ', len: 2 }
  if (rest.startsWith('gh')) return { j: next === '' ? '' : 'ㄱ', len: 2 }
  const c = word[i]
  switch (c) {
    case 'b':
      return { j: 'ㅂ', len: 1 }
    case 'c':
      return { j: 'eiy'.includes(next) ? 'ㅅ' : 'ㅋ', len: 1 }
    case 'd':
      return { j: 'ㄷ', len: 1 }
    case 'f':
      return { j: 'ㅍ', len: 1 }
    case 'g':
      return { j: 'eiy'.includes(next) ? 'ㅈ' : 'ㄱ', len: 1 }
    case 'h':
      return { j: 'ㅎ', len: 1 }
    case 'j':
      return { j: 'ㅈ', len: 1 }
    case 'k':
      return { j: 'ㅋ', len: 1 }
    case 'l':
      return { j: 'ㄹ', len: 1 }
    case 'm':
      return { j: 'ㅁ', len: 1 }
    case 'n':
      return { j: 'ㄴ', len: 1 }
    case 'p':
      return { j: 'ㅍ', len: 1 }
    case 'q':
      return { j: 'ㅋ', len: 1 }
    case 'r':
      return { j: 'ㄹ', len: 1 }
    case 's':
      return { j: 'ㅅ', len: 1 }
    case 't':
      return { j: 'ㅌ', len: 1 }
    case 'v':
      return { j: 'ㅂ', len: 1 }
    case 'x':
      return { j: 'ㅅ', len: 1 }
    case 'z':
      return { j: 'ㅈ', len: 1 }
    default:
      return null
  }
}

interface VowelMatch {
  js: string[]
  len: number
}

function vowelAt(word: string, i: number, magic: boolean): VowelMatch | null {
  const rest = word.slice(i)
  const two = rest.slice(0, 2)
  const three = rest.slice(0, 3)
  const four = rest.slice(0, 4)
  if (four === 'eigh') return { js: ['ㅔ', 'ㅣ'], len: 4 }
  if (three === 'igh') return { js: ['ㅏ', 'ㅣ'], len: 3 }
  if (three === 'eau') return { js: ['ㅜ'], len: 3 }
  const table: Record<string, string[]> = {
    ee: ['ㅣ'], ea: ['ㅣ'], ie: ['ㅣ'], ei: ['ㅔ', 'ㅣ'], ey: ['ㅣ'], ai: ['ㅔ', 'ㅣ'], ay: ['ㅔ', 'ㅣ'],
    oo: ['ㅜ'], ou: ['ㅏ', 'ㅜ'], ow: ['ㅗ', 'ㅜ'], oa: ['ㅗ'], oi: ['ㅗ', 'ㅣ'], oy: ['ㅗ', 'ㅣ'],
    au: ['ㅗ'], aw: ['ㅗ'], ew: ['ㅠ'], ue: ['ㅜ'], ui: ['ㅜ', 'ㅣ'], eu: ['ㅠ'],
  }
  if (table[two]) return { js: table[two], len: 2 }
  const c = word[i]
  switch (c) {
    case 'a':
      return { js: magic ? ['ㅔ', 'ㅣ'] : ['ㅏ'], len: 1 }
    case 'e':
      return { js: ['ㅔ'], len: 1 }
    case 'i':
      return { js: magic ? ['ㅏ', 'ㅣ'] : ['ㅣ'], len: 1 }
    case 'o':
      return { js: magic ? ['ㅗ', 'ㅜ'] : ['ㅗ'], len: 1 }
    case 'u':
      return { js: magic ? ['ㅠ'] : ['ㅓ'], len: 1 }
    case 'y':
      if (i === 0 && word.length <= 3) return { js: ['ㅏ', 'ㅣ'], len: 1 }
      return { js: ['ㅣ'], len: 1 }
    default:
      return null
  }
}

function syllabify(ph: Phoneme[]): string {
  const out: Syllable[] = []
  let cur: Syllable | null = null
  for (const p of ph) {
    if (!p.j) continue
    if (p.k === 'v') {
      if (!cur) cur = { ini: 'ㅇ', med: p.j, fin: '' }
      else if (!cur.med) cur.med = p.j
      else {
        out.push(cur)
        cur = { ini: 'ㅇ', med: p.j, fin: '' }
      }
    } else {
      if (!cur) cur = { ini: p.j, med: '', fin: '' }
      else if (!cur.med) {
        out.push({ ini: cur.ini, med: 'ㅡ', fin: '' })
        cur = { ini: p.j, med: '', fin: '' }
      } else if (!cur.fin) {
        cur.fin = CODA_MAP[p.j] ?? ''
      } else {
        out.push(cur)
        cur = { ini: p.j, med: '', fin: '' }
      }
    }
  }
  if (cur) {
    if (!cur.med) cur.med = 'ㅡ'
    out.push(cur)
  }
  return composeAll(out)
}

function phonemes(word: string): Phoneme[] {
  const ph: Phoneme[] = []
  let i = 0
  while (i < word.length) {
    const c = word[i]
    // Silent e at the end of a word: handled by magic-e path, dropped here.
    if (i === word.length - 1 && c === 'e' && word.length > 2) {
      i += 1
      continue
    }
    if ('aeiouy'.includes(c)) {
      const v = vowelAt(word, i, false)
      if (v) {
        for (const j of v.js) ph.push({ k: 'v', j })
        i += v.len
        continue
      }
    }
    const cons = consonantAt(word, i)
    if (cons) {
      if (cons.j) ph.push({ k: 'c', j: cons.j })
      i += cons.len
      continue
    }
    i += 1
  }
  return ph
}

/** Handles CVCe words (take → 테이크, name → 네임, nice → 나이스). */
function convertMagicE(base: string): string | null {
  const m = /^([^aeiouy]*)([aeiouy]+)([^aeiouy]+)$/.exec(base)
  if (!m) return null
  const [, pre, vrun, post] = m
  const c1 = pre ? consonantAt(pre, pre.length - 1) : null
  const c2char = post[post.length - 1]
  const c2 = consonantAt(post, post.length - 1)

  const longTable: Record<string, string[]> = {
    a: ['ㅔ', 'ㅣ'],
    i: ['ㅏ', 'ㅣ'],
    o: ['ㅗ', 'ㅜ'],
    u: ['ㅠ'],
    e: ['ㅣ'],
  }
  let vs: string[]
  if (vrun.length === 1 && longTable[vrun]) vs = longTable[vrun]
  else {
    const v = vowelAt(vrun, 0, false)
    if (!v || v.len !== vrun.length) return null
    vs = v.js
  }

  const out: Syllable[] = []
  vs.forEach((med, idx) => {
    out.push({ ini: idx === 0 && c1 ? c1.j : 'ㅇ', med, fin: '' })
  })
  if (!c2 || !c2.j) return composeAll(out)
  let cj = c2.j
  if (c2char === 'c' && base.endsWith('ac')) cj = 'ㅅ'
  if (c2char === 'c') cj = 'ㅅ'
  if (c2char === 'g') cj = 'ㅈ'
  if (['ㅁ', 'ㄴ', 'ㄹ', 'ㅇ'].includes(cj)) {
    const last = out[out.length - 1]
    last.fin = cj
  } else {
    out.push({ ini: cj, med: 'ㅡ', fin: '' })
  }
  return composeAll(out)
}

function convertWord(word: string): string {
  if (WORDS[word]) return WORDS[word]
  if (word.endsWith("'s") && word.length > 2) return convertWord(word.slice(0, -2)) + '즈'
  if (word.endsWith("n't") && word.length > 3) return convertWord(word.slice(0, -3)) + '트'

  for (const [suffix, hangul] of SUFFIXES) {
    if (word.length > suffix.length + 1 && word.endsWith(suffix)) {
      const base = word.slice(0, -suffix.length)
      const head = convertWord(base)
      if (head) return head + hangul
    }
  }

  // Magical silent e: a consonant + e ending lengthens the vowel before it.
  if (word.length > 2 && word.endsWith('e') && !/(ee|ie|ue|oe)$/.test(word)) {
    const base = word.slice(0, -1)
    const magic = convertMagicE(base)
    if (magic) return magic
  }

  const ph = phonemes(word)
  const hasVowel = ph.some((p) => p.k === 'v')
  if (!hasVowel) return ''
  return syllabify(ph)
}

const DIGITS: Record<string, string> = {
  0: '제로', 1: '원', 2: '투', 3: '쓰리', 4: '포', 5: '파이브', 6: '식스', 7: '세븐', 8: '에이트', 9: '나인',
}

function convertToken(token: string): string {
  const m = /^([^A-Za-z0-9]*)([A-Za-z0-9'-]+)([^A-Za-z0-9]*)$/.exec(token)
  if (!m) return token
  const [, pre, raw, post] = m
  if (/^\d$/.test(raw)) return pre + DIGITS[raw] + post
  if (/\d/.test(raw)) return token
  const parts = raw.split('-').filter(Boolean)
  if (!parts.length) return token
  const converted = parts.map((part) => convertWord(part.toLowerCase()))
  if (converted.some((c) => !c)) return token
  return pre + converted.join('-') + post
}

/** Converts an English sentence to a Korean reading. */
export function englishToHangul(text: string): string {
  const parts = text.split(/(\s+)/)
  const out = parts.map((p) => {
    if (p.trim() === '') return p
    const stripped = p.replace(PUNCT_STRIP, '')
    return stripped ? convertToken(p) : p
  })
  return out.join('').replace(/\s+/g, ' ').trim()
}

