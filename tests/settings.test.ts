import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, parseSettings } from '../src/settings'

describe('settings', () => {
  it('returns defaults for empty or broken input', () => {
    expect(parseSettings('')).toEqual(DEFAULT_SETTINGS)
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(parseSettings('{not json')).toEqual(DEFAULT_SETTINGS)
    expect(DEFAULT_SETTINGS.partnerLang).toBe('en')
    expect(DEFAULT_SETTINGS.showMine).toBe(true)
    expect(DEFAULT_SETTINGS.geminiKey).toBe('')
    expect(DEFAULT_SETTINGS.apiKey).toBe('')
  })

  it('keeps valid values and trims keys', () => {
    const s = parseSettings(
      JSON.stringify({
        partnerLang: 'vi',
        apiKey: '  sk-abc  ',
        geminiKey: ' g-key ',
        showMine: false,
        autoSpeak: true,
        speechRate: 1.2,
        micSource: 'phone',
        model: 'stt-rt-v6',
        geminiModel: 'gemini-flash-lite-latest',
      }),
    )
    expect(s.partnerLang).toBe('vi')
    expect(s.apiKey).toBe('sk-abc')
    expect(s.geminiKey).toBe('g-key')
    expect(s.showMine).toBe(false)
    expect(s.autoSpeak).toBe(true)
    expect(s.speechRate).toBe(1.2)
    expect(s.micSource).toBe('phone')
  })

  it('repairs invalid fields', () => {
    const s = parseSettings(
      JSON.stringify({
        partnerLang: 'th',
        micSource: 'satellite',
        speechRate: 9,
        model: '',
        geminiModel: '  ',
      }),
    )
    expect(s.partnerLang).toBe('en')
    expect(s.micSource).toBe('glasses')
    expect(s.speechRate).toBe(DEFAULT_SETTINGS.speechRate)
    expect(s.model).toBe(DEFAULT_SETTINGS.model)
    expect(s.geminiModel).toBe(DEFAULT_SETTINGS.geminiModel)
  })
})
