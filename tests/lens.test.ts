import { describe, expect, it } from 'vitest'
import {
  blockLines,
  renderLens,
  wrap,
  PARTNER_ORIGINAL_MAX_LINES,
  PRON_PREFIX,
  TRANSLATION_PREFIX,
  type LensBlock,
  type LensRenderOptions,
} from '../src/lens'
import { Transcript } from '../src/transcript'

const measure = (t: string) => [...t].length * 10 // 55 chars per line at 552px

function opts(over: Partial<LensRenderOptions> = {}): LensRenderOptions {
  return {
    maxWidth: 550,
    maxLines: 9,
    showMine: true,
    partnerLang: 'en',
    mode: 'listen',
    measure,
    placeholder: 'HINT',
    ...over,
  }
}

describe('lens rendering', () => {
  it('listening: shows the partner original with → Korean translation below it', () => {
    const t = new Transcript('en')
    t.apply([
      { text: 'Where is', language: 'en', translation_status: 'original', is_final: true },
      { text: ' the station?', language: 'en', translation_status: 'original', is_final: true },
      { text: '역이', translation_status: 'translation', source_language: 'en', is_final: true },
      { text: ' 어디예요?', translation_status: 'translation', source_language: 'en', is_final: true },
      { text: '<end>', is_final: true },
      { text: 'It is near.', language: 'en', translation_status: 'original', is_final: true },
      { text: '가까워요.', translation_status: 'translation', source_language: 'en', is_final: true },
      { text: '<end>', is_final: true },
    ])
    const body = renderLens(t.view(), opts())
    expect(body).toBe(
      `Where is the station?\n${TRANSLATION_PREFIX}역이 어디예요?\n\nIt is near.\n${TRANSLATION_PREFIX}가까워요.`,
    )
  })

  it('puts one blank line between blocks so each sentence stands apart', () => {
    const t = new Transcript('en')
    t.apply([
      { text: 'First.', language: 'en', translation_status: 'original', is_final: true },
      { text: '첫 번째.', translation_status: 'translation', source_language: 'en', is_final: true },
      { text: '<end>', is_final: true },
      { text: 'Second.', language: 'en', translation_status: 'original', is_final: true },
      { text: '두 번째.', translation_status: 'translation', source_language: 'en', is_final: true },
      { text: '<end>', is_final: true },
      { text: 'Third.', language: 'en', translation_status: 'original', is_final: true },
      { text: '세 번째.', translation_status: 'translation', source_language: 'en', is_final: true },
      { text: '<end>', is_final: true },
    ])
    expect(renderLens(t.view(), opts())).toBe(
      `First.\n${TRANSLATION_PREFIX}첫 번째.\n\nSecond.\n${TRANSLATION_PREFIX}두 번째.\n\nThird.\n${TRANSLATION_PREFIX}세 번째.`,
    )
    // No blank line at the very top or bottom even when the 9-line window cuts
    // right after a separator.
    const body = renderLens(t.view(), opts({ maxLines: 5 }))
    const lines = body.split('\n')
    expect(lines[0]).not.toBe('')
    expect(lines[lines.length - 1]).not.toBe('')
    expect(lines.length).toBeLessThanOrEqual(5)
  })

  it('shows the partner original alone while the Korean translation is still pending', () => {
    const t = new Transcript('en')
    // Interim recognition only.
    t.apply([{ text: 'Where is the station?', language: 'en', translation_status: 'original', is_final: false }])
    expect(renderLens(t.view(), opts())).toBe('Where is the station?')
    // Final original, translation has not arrived yet.
    t.apply([{ text: 'Where is the station?', language: 'en', translation_status: 'original', is_final: true }])
    expect(renderLens(t.view(), opts())).toBe('Where is the station?')
  })

  it('shows the partner translation alone when no original has arrived', () => {
    const t = new Transcript('en')
    t.apply([{ text: '역이 어디예요?', translation_status: 'translation', source_language: 'en', is_final: true }])
    expect(renderLens(t.view(), opts())).toBe(`${TRANSLATION_PREFIX}역이 어디예요?`)
  })

  it('caps the partner original above the Korean translation', () => {
    const t = new Transcript('en')
    const original = Array.from({ length: 40 }, (_, i) => `word${i + 1}`).join(' ')
    t.apply([
      { text: original, language: 'en', translation_status: 'original', is_final: true },
      { text: '번역입니다.', translation_status: 'translation', source_language: 'en', is_final: true },
      { text: '<end>', is_final: true },
    ])
    const originalLines = wrap(original, 550, measure)
    expect(originalLines.length).toBeGreaterThan(PARTNER_ORIGINAL_MAX_LINES)
    const lines = renderLens(t.view(), opts()).split('\n')
    expect(lines).toHaveLength(PARTNER_ORIGINAL_MAX_LINES + 1)
    expect(lines.slice(0, PARTNER_ORIGINAL_MAX_LINES)).toEqual(originalLines.slice(0, PARTNER_ORIGINAL_MAX_LINES))
    expect(lines[PARTNER_ORIGINAL_MAX_LINES]).toBe(`${TRANSLATION_PREFIX}번역입니다.`)
  })

  it('waits with … for a pending partner block that has no text yet', () => {
    const block: LensBlock = {
      id: -1,
      speaker: 'other',
      original: '',
      translation: '',
      ended: false,
      pending: true,
    }
    expect(blockLines(block, opts())).toEqual(['…'])
    expect(blockLines({ ...block, pending: false }, opts())).toEqual([])
  })

  it('speaking: keeps my Korean line above the foreign sentence and ▶ pronunciation', () => {
    const t = new Transcript('en')
    t.apply([
      { text: '저는 한 시간 정도 걸을 거예요.', language: 'ko', translation_status: 'original', is_final: true },
      { text: 'I walk for about an hour.', translation_status: 'translation', source_language: 'ko', is_final: true },
      { text: '<end>', is_final: true },
    ])
    const startId = 1
    const body = renderLens(
      t.view(),
      opts({
        mode: 'speak',
        meMinId: startId,
        pronunciationOf: () => '아이 워크 포 어바웃 언 아워.',
      }),
    )
    expect(body).toBe(`저는 한 시간 정도 걸을 거예요.\nI walk for about an hour.\n${PRON_PREFIX}아이 워크 포 어바웃 언 아워.`)
  })

  it('keeps my sentence on the lens after 말하기 ends and after the phase switches', () => {
    const t = new Transcript('en')
    t.apply([
      { text: '저는 한 시간 정도 걸을 거예요.', language: 'ko', translation_status: 'original', is_final: true },
      { text: 'I walk for about an hour.', translation_status: 'translation', source_language: 'ko', is_final: true },
      { text: '<end>', is_final: true },
    ])
    const pron = () => '아이 워크 포 어바웃 언 아워.'
    // Still in 말하기 after <end>: the block stays exactly as it was.
    expect(renderLens(t.view(), opts({ mode: 'speak', meMinId: 1, pronunciationOf: pron }))).toBe(
      `저는 한 시간 정도 걸을 거예요.\nI walk for about an hour.\n${PRON_PREFIX}아이 워크 포 어바웃 언 아워.`,
    )
    // Back in 듣기: the same Korean line is still there, not cleared by the switch.
    expect(renderLens(t.view(), opts({ pronunciationOf: pron }))).toContain('저는 한 시간 정도 걸을 거예요.')
  })

  it('gives the last lens lines to the reading when Korean and foreign are long', () => {
    const t = new Transcript('en')
    const korean = Array.from({ length: 12 }, (_, i) => `한국어${i + 1}`).join(' ')
    t.apply([
      { text: korean, language: 'ko', translation_status: 'original', is_final: true },
      { text: 'This is the English sentence I have to read out loud.', translation_status: 'translation', source_language: 'ko', is_final: true },
      { text: '<end>', is_final: true },
    ])
    const body = renderLens(t.view(), opts({ mode: 'speak', meMinId: 1, maxLines: 4, pronunciationOf: () => '디스 이즈 더 잉글리시.' }))
    const lines = body.split('\n')
    expect(lines).toHaveLength(4)
    expect(lines[0]).toContain('한국어')
    expect(lines).toContain('▶ 디스 이즈 더 잉글리시.')
  })

  it('speaking: shows only my current block and waits with ▶ … for the reading', () => {
    const t = new Transcript('ja')
    t.apply([
      { text: '今日は休みます', language: 'ja', translation_status: 'original', is_final: true },
      { text: '오늘은 쉽니다', translation_status: 'translation', source_language: 'ja', is_final: true },
      { text: '<end>', is_final: true },
    ])
    t.apply([
      { text: '家で休みます', language: 'ko', translation_status: 'original', is_final: true },
      { text: '家で休みます', translation_status: 'translation', source_language: 'ko', is_final: true },
      { text: '<end>', is_final: true },
    ])
    const body = renderLens(t.view(), opts({ partnerLang: 'ja', mode: 'speak', meMinId: 2, pronunciationOf: () => '' }))
    expect(body).toBe('家で休みます\n家で休みます\n▶ …')
    // Listening mode shows both sides in order: partner original + → translation,
    // then my block format kept.
    const listen = renderLens(t.view(), opts({ partnerLang: 'ja', pronunciationOf: () => '이에데 야스미마스' }))
    expect(listen).toBe(
      `今日は休みます\n${TRANSLATION_PREFIX}오늘은 쉽니다\n\n家で休みます\n家で休みます\n${PRON_PREFIX}이에데 야스미마스`,
    )
  })

  it('hides my blocks when showMine is off', () => {
    const t = new Transcript('en')
    t.apply([
      { text: '고마워요', language: 'ko', translation_status: 'original', is_final: true },
      { text: 'Thank you', translation_status: 'translation', source_language: 'ko', is_final: true },
      { text: '<end>', is_final: true },
      { text: 'You are welcome.', language: 'en', translation_status: 'original', is_final: true },
      { text: '천만에요.', translation_status: 'translation', source_language: 'en', is_final: true },
      { text: '<end>', is_final: true },
    ])
    expect(renderLens(t.view(), opts({ showMine: false }))).toBe(`You are welcome.\n${TRANSLATION_PREFIX}천만에요.`)
    expect(renderLens(t.view(), opts({ showMine: false, mode: 'speak', meMinId: 1 }))).toContain('안경 표시가 꺼져')
  })

  it('keeps only the newest lines that fit on the lens', () => {
    const t = new Transcript('en')
    for (let i = 1; i <= 20; i++) {
      t.apply([
        { text: `line ${i}`, language: 'en', translation_status: 'original', is_final: true },
        { text: `줄 ${i}`, translation_status: 'translation', source_language: 'en', is_final: true },
        { text: '<end>', is_final: true },
      ])
    }
    const body = renderLens(t.view(), opts())
    const lines = body.split('\n')
    // Each block takes 2 lines plus a blank separator, so a 9-line window holds
    // 3 blocks (6 lines + 2 blanks); the leading blank from the cut is dropped.
    expect(lines).toHaveLength(8)
    expect(lines[0]).toBe('line 18')
    expect(lines[1]).toBe(`${TRANSLATION_PREFIX}줄 18`)
    expect(lines[2]).toBe('')
    expect(lines[lines.length - 1]).toBe(`${TRANSLATION_PREFIX}줄 20`)
  })

  it('falls back to the placeholder when empty or waiting in speak mode', () => {
    const t = new Transcript('vi')
    expect(renderLens(t.view(), opts({ partnerLang: 'vi' }))).toBe('HINT')
    expect(renderLens(t.view(), opts({ partnerLang: 'vi', mode: 'speak', placeholder: '한국어로 말하세요…' }))).toBe(
      '한국어로 말하세요…',
    )
  })

  it('wraps long lines at word boundaries and breaks overlong words', () => {
    const m = (s: string) => [...s].length * 10
    expect(wrap('aaa bbb ccc', 80, m)).toEqual(['aaa bbb', 'ccc'])
    expect(wrap('abcdefghij', 50, m)).toEqual(['abcde', 'fghij'])
  })
})
