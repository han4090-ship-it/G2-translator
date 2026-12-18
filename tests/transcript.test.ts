import { describe, expect, it } from 'vitest'
import { Transcript, type SonioxToken } from '../src/transcript'

const orig = (text: string, language: string, is_final = true): SonioxToken => ({
  text,
  language,
  translation_status: 'original',
  is_final,
})
const tr = (text: string, source_language: string, is_final = true): SonioxToken => ({
  text,
  translation_status: 'translation',
  source_language,
  is_final,
})
const end = (): SonioxToken => ({ text: '<end>', is_final: true })

describe('Transcript', () => {
  it('builds a partner utterance with its Korean translation', () => {
    const t = new Transcript('en')
    t.apply([orig('Hello', 'en', false), tr('안녕', 'en', false)])
    expect(t.view().interim).toEqual({ speaker: 'other', original: 'Hello', translation: '안녕' })

    t.apply([orig('Hello', 'en', true), tr('안녕하세요', 'en', true), end()])
    const v = t.view()
    expect(v.utterances).toHaveLength(1)
    expect(v.utterances[0]).toMatchObject({
      speaker: 'other',
      original: 'Hello',
      translation: '안녕하세요',
      ended: true,
    })
    expect(v.interim).toEqual({ speaker: null, original: '', translation: '' })
  })

  it('builds my utterance with the foreign translation', () => {
    const t = new Transcript('ja')
    t.apply([orig('駅はどこですか', 'ko'), tr('駅はどこですか', 'ko'), end()])
    const u = t.view().utterances[0]
    expect(u.speaker).toBe('me')
    expect(u.original).toBe('駅はどこですか')
    expect(u.translation).toBe('駅はどこですか')
    expect(u.ended).toBe(true)
  })

  it('separates speakers in a two-way exchange', () => {
    const t = new Transcript('vi')
    t.apply([orig('Xin chào', 'vi'), tr('안녕하세요', 'vi'), end()])
    t.apply([orig('Tôi muốn đi sân bay', 'ko'), tr('Tôi muốn đi sân bay', 'ko'), end()])
    t.apply([orig('Bao nhiêu tiền?', 'vi'), tr('얼마예요?', 'vi'), end()])
    const list = t.view().utterances
    expect(list.map((u) => u.speaker)).toEqual(['other', 'me', 'other'])
    expect(list.map((u) => u.translation)).toEqual(['안녕하세요', 'Tôi muốn đi sân bay', '얼마예요?'])
    expect(list.every((u) => u.ended)).toBe(true)
  })

  it('keeps interim text apart and joins it to the open utterance', () => {
    const t = new Transcript('en')
    t.apply([orig('I', 'en', true)])
    t.apply([orig('go', 'en', false), tr('가', 'en', false)])
    const v = t.view()
    expect(v.utterances).toHaveLength(1)
    expect(v.utterances[0].ended).toBe(false)
    expect(v.interim).toEqual({ speaker: 'other', original: 'go', translation: '가' })
  })

  it('treats a third language as the partner side', () => {
    const t = new Transcript('ja')
    t.apply([orig('Bonjour', 'fr'), tr('Bonjour', 'fr'), end()])
    expect(t.view().utterances[0].speaker).toBe('other')
  })

  it('clears and closes open sentences on restart', () => {
    const t = new Transcript('en')
    t.apply([orig('Hello', 'en', true)])
    t.closeOpen()
    expect(t.view().utterances[0].ended).toBe(true)
    expect(t.view().interim.speaker).toBeNull()
    t.clear()
    expect(t.view().utterances).toHaveLength(0)
  })

  it('advances ids so a speaking session can be delimited', () => {
    const t = new Transcript('en')
    const before = t.peekNextId()
    t.apply([orig('Hi', 'ko'), end()])
    expect(t.view().utterances[0].id).toBe(before)
    expect(t.peekNextId()).toBe(before + 1)
  })
})
