import { describe, expect, it, vi } from 'vitest'
import { japaneseToHangul } from '../src/pronounce/ja'
import { vietnameseToHangul } from '../src/pronounce/vi'
import { englishToHangul } from '../src/pronounce/en'
import { chineseToHangul } from '../src/pronounce/zh'
import { cyrillicToHangul } from '../src/pronounce/cyrillic'
import { localPronunciation, Pronouncer } from '../src/pronounce'
import { buildPronunciationRequest, parsePronunciationResponse, sanitizePronunciation } from '../src/gemini'

describe('Japanese kana → Hangul', () => {
  it('reads common greetings and phrases', () => {
    expect(japaneseToHangul('こんにちは')).toBe('콘니치와')
    expect(japaneseToHangul('ありがとうございます')).toBe('아리가토-고자이마스')
    expect(japaneseToHangul('コーヒーをください')).toBe('코-히-오쿠다사이')
    expect(japaneseToHangul('すみません')).toBe('스미마센')
    expect(japaneseToHangul('せんせい')).toBe('센세-')
  })

  it('handles sokuon, digraphs, particles and punctuation', () => {
    expect(japaneseToHangul('がっこう')).toBe('갓코-')
    expect(japaneseToHangul('ちょっと')).toBe('춋토')
    expect(japaneseToHangul('これはペンです。')).toBe('코레와펜데스.')
    expect(japaneseToHangul('東京へ行きます')).toContain('?에')
  })

  it('marks kanji it cannot read and returns empty when nothing is readable', () => {
    expect(japaneseToHangul('駅はどこですか')).toBe('?하도코데스카')
    expect(japaneseToHangul('日本語')).toBe('')
  })

  it('uppercases nothing and keeps katakana loan words', () => {
    expect(japaneseToHangul('タクシー')).toBe('타쿠시-')
    expect(japaneseToHangul('ホテル')).toBe('호테루')
  })
})

describe('Vietnamese → Hangul', () => {
  it('reads greetings and travel phrases', () => {
    expect(vietnameseToHangul('Xin chào')).toBe('신 짜오')
    expect(vietnameseToHangul('Cảm ơn!')).toBe('깜 언!')
    expect(vietnameseToHangul('Bao nhiêu tiền?')).toBe('바오 니에우 띠엔?')
    expect(vietnameseToHangul('Tôi muốn đi sân bay.')).toBe('또이 무온 디 선 바이.')
  })

  it('reads đ, ư, ơ and tones', () => {
    expect(vietnameseToHangul('Không có gì.')).toBe('콩 꼬 지.')
    expect(vietnameseToHangul('Đường')).toBe('드엉')
    expect(vietnameseToHangul('phở bò')).toBe('퍼 보')
  })

  it('keeps non-Vietnamese tokens as they are', () => {
    expect(vietnameseToHangul('Wi-Fi không?')).toBe('Wi-Fi 콩?')
  })
})

describe('English → Hangul', () => {
  it('reads dictionary words and common sentences', () => {
    expect(englishToHangul("I'll take a taxi.")).toBe('아일 테이크 어 택시.')
    expect(englishToHangul('Hello')).toBe('헬로')
    expect(englishToHangul('Thank you')).toBe('땡크 유')
    expect(englishToHangul('Where is the station?')).toBe('웨어 이즈 더 스테이션?')
  })

  it('falls back to letter rules for unknown words', () => {
    const out = englishToHangul('takelike')
    expect(out).toMatch(/[가-힣]/)
    expect(englishToHangul('photos')).toMatch(/[가-힣]/)
    expect(englishToHangul('banana')).toMatch(/[가-힣]/)
  })
})

describe('localPronunciation', () => {
  it('routes by language', () => {
    expect(localPronunciation('ja', 'こんにちは')).toBe('콘니치와')
    expect(localPronunciation('vi', 'Xin chào')).toBe('신 짜오')
    expect(localPronunciation('en', 'Hello')).toBe('헬로')
    expect(localPronunciation('en', '   ')).toBe('')
  })
})

describe('Pronouncer', () => {
  it('uses the local reading when no Gemini key is set', () => {
    const fetchFn = vi.fn()
    const p = new Pronouncer({ fetchFn: fetchFn as unknown as typeof fetch })
    p.configure('', '')
    const r = p.get('ja', 'こんにちは')
    expect(r).toEqual({ value: '콘니치와', source: 'local', loading: false })
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('asks Gemini once per sentence, then serves the cached reading', async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: '{"pronunciation":"콘슈- 와 타다 이에데 야스무 요테- 데스."}' }] } }],
      }),
    })
    const onUpdate = vi.fn()
    const p = new Pronouncer({ fetchFn: fetchFn as unknown as typeof fetch, onUpdate })
    p.configure('g-key', 'gemini-flash-lite-latest')

    const first = p.get('ja', '今週はただ家で休む予定です')
    expect(first.source).toBe('local')
    expect(first.value).toContain('?')
    expect(first.loading).toBe(true)
    expect(fetchFn).toHaveBeenCalledTimes(1)

    // While in flight a second call does not start another request.
    p.get('ja', '今週はただ家で休む予定です')
    expect(fetchFn).toHaveBeenCalledTimes(1)

    await vi.waitFor(() => expect(onUpdate).toHaveBeenCalled())
    const done = p.get('ja', '今週はただ家で休む予定です')
    expect(done).toEqual({ value: '콘슈- 와 타다 이에데 야스무 요테- 데스.', source: 'gemini', loading: false })
    expect(fetchFn).toHaveBeenCalledTimes(1)

    const req = JSON.parse((fetchFn.mock.calls[0][1] as RequestInit).body as string)
    expect(req.generationConfig.responseMimeType).toBe('application/json')
    expect(JSON.stringify(req)).toContain('今週はただ家で休む予定です')
  })

  it('keeps the local fallback and reports the error when Gemini fails', async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      statusText: 'Too Many Requests',
      json: async () => ({ error: { message: 'quota' } }),
    })
    const onGeminiError = vi.fn()
    const p = new Pronouncer({ fetchFn: fetchFn as unknown as typeof fetch, onGeminiError })
    p.configure('g-key', '')
    p.get('en', 'Hello')
    await vi.waitFor(() => expect(onGeminiError).toHaveBeenCalled())
    expect(onGeminiError.mock.calls[0][0]).toContain('한도')
    expect(p.get('en', 'Hello')).toEqual({ value: '헬로', source: 'local', loading: false })
    // No retry loop after the failure.
    expect(fetchFn).toHaveBeenCalledTimes(1)
  })
})

describe('Chinese → Hangul', () => {
  it('reads common phrases from the dictionary', () => {
    expect(chineseToHangul('你好')).toBe('니하오')
    expect(chineseToHangul('谢谢')).toBe('셰셰')
    expect(chineseToHangul('多少钱')).toBe('둬사오치엔')
    expect(chineseToHangul('你好，多少钱？')).toBe('니하오, 둬사오치엔?')
  })

  it('marks unknown characters and keeps numbers/latin', () => {
    expect(chineseToHangul('鼍')).toBe('?')
    expect(chineseToHangul('我要 2 个')).toBe('워야오 2 거')
    expect(chineseToHangul('')).toBe('')
  })
})

describe('Russian / Ukrainian → Hangul', () => {
  it('reads greetings', () => {
    expect(cyrillicToHangul('Привет', 'ru')).toBe('프리벳')
    expect(cyrillicToHangul('Спасибо', 'ru')).toBe('스파시보')
    expect(cyrillicToHangul('Добрий день', 'uk')).toBe('도브르이 덴')
  })

  it('drops hard/soft signs and handles iotated vowels', () => {
    expect(cyrillicToHangul('ёлка', 'ru')).toBe('욜카')
    expect(cyrillicToHangul('объект', 'ru')).toBe('오베크트')
  })
})

describe('Tagalog and the other Latin readers', () => {
  it('reads Tagalog travel words', () => {
    expect(localPronunciation('tl', 'Salamat po.')).toBe('사라맛 포.')
    expect(localPronunciation('tl', 'magkano')).toBe('마그카노')
  })

  it('reads a few other Latin-script languages roughly', () => {
    expect(localPronunciation('es', 'cuánto')).toBe('꽌토')
    expect(localPronunciation('id', 'Selamat')).toBe('세라맛')
    expect(localPronunciation('de', 'kostet')).toBe('코스텟')
    expect(localPronunciation('fr', 'Bonjour')).toBe('봉주르')
  })

  it('leaves Thai/Arabic/Hindi to Gemini instead of guessing', () => {
    expect(localPronunciation('th', 'สวัสดี')).toBe('')
    expect(localPronunciation('ar', 'مرحبا')).toBe('')
    expect(localPronunciation('hi', 'नमस्ते')).toBe('')
  })
})

describe('Gemini request helpers', () => {
  it('builds a JSON pronunciation request with a response schema', () => {
    const req = buildPronunciationRequest('vi', 'Xin chào') as {
      generationConfig: { responseMimeType: string; responseSchema: { required: string[] } }
    }
    expect(req.generationConfig.responseMimeType).toBe('application/json')
    expect(req.generationConfig.responseSchema.required).toEqual(['pronunciation'])
  })

  it('parses and sanitizes the model output', () => {
    const json = { candidates: [{ content: { parts: [{ text: '{"pronunciation":" ▶ 신 짜오\\n"}' }] } }] }
    expect(parsePronunciationResponse(json)).toBe('신 짜오')
    expect(sanitizePronunciation('  "안녕"  ')).toBe('안녕')
    expect(parsePronunciationResponse({})).toBe('')
  })
})
