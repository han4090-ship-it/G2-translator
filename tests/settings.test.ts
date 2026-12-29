import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, parseSettings } from '../src/settings'

describe('settings', () => {
  it('returns defaults for empty or broken input', () => {
    expect(parseSettings('')).toEqual(DEFAULT_SETTINGS)
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(parseSettings('{not json')).toEqual(DEFAULT_SETTINGS)
    expect(DEFAULT_SETTINGS.partnerLang).toBe('en')
    expect(DEFAULT_SETTINGS.showMine).toBe(true)
    expect(DEFAULT_SETTINGS.autoDetectListen).toBe(true)
    expect(DEFAULT_SETTINGS.geminiKey).toBe('')
    expect(DEFAULT_SETTINGS.apiKey).toBe('')
    // v0.1.5: young/bright male voice is the default, and silence gate is ON.
    expect(DEFAULT_SETTINGS.voiceProfile).toBe('male-bright')
    expect(DEFAULT_SETTINGS.silenceGate).toBe(true)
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
        voiceProfile: 'male-energetic',
        silenceGate: false,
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
    expect(s.voiceProfile).toBe('male-energetic')
    expect(s.silenceGate).toBe(false)
    expect(s.micSource).toBe('phone')
  })

  it('migrates v0.1.4 voiceGender settings to voice profiles', () => {
    // v0.1.4 saved only voiceGender. 여자 목소리 stays female; 남자 (or none)
    // becomes the new young/bright default male profile.
    expect(parseSettings(JSON.stringify({ apiKey: 'sk-abc', voiceGender: 'female' })).voiceProfile).toBe('female')
    expect(parseSettings(JSON.stringify({ apiKey: 'sk-abc', voiceGender: 'male' })).voiceProfile).toBe('male-bright')
    expect(parseSettings(JSON.stringify({ apiKey: 'sk-abc' })).voiceProfile).toBe('male-bright')
    expect(parseSettings(JSON.stringify({ voiceGender: 'robot' })).voiceProfile).toBe('male-bright')
    expect(parseSettings(JSON.stringify({ voiceProfile: 'robot' })).voiceProfile).toBe('male-bright')
    expect(parseSettings(JSON.stringify({ voiceProfile: 'male-deep' })).voiceProfile).toBe('male-deep')
    // The old key is dropped from the parsed settings.
    expect('voiceGender' in parseSettings(JSON.stringify({ voiceGender: 'female' }))).toBe(false)
  })

  it('keeps 듣기 자동 감지 on unless it is explicitly turned off', () => {
    // Old saved settings have no such field: auto-detect becomes the new default.
    expect(parseSettings(JSON.stringify({ apiKey: 'sk-abc' })).autoDetectListen).toBe(true)
    expect(parseSettings(JSON.stringify({ autoDetectListen: false })).autoDetectListen).toBe(false)
    expect(parseSettings(JSON.stringify({ autoDetectListen: 'no' })).autoDetectListen).toBe(true)
    expect(parseSettings('{not json').autoDetectListen).toBe(true)
  })

  it('keeps 무음 자동 차단 on unless it is explicitly turned off', () => {
    // Old saved settings have no silenceGate: it becomes the new default ON.
    expect(parseSettings(JSON.stringify({ apiKey: 'sk-abc' })).silenceGate).toBe(true)
    expect(parseSettings(JSON.stringify({ silenceGate: false })).silenceGate).toBe(false)
    expect(parseSettings(JSON.stringify({ silenceGate: 'no' })).silenceGate).toBe(true)
    expect(parseSettings('{not json').silenceGate).toBe(true)
  })

  it('repairs invalid fields', () => {
    const s = parseSettings(
      JSON.stringify({
        partnerLang: 'xx',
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
