// @vitest-environment happy-dom
// 읽어주기: no window.speechSynthesis (the Even app's Android WebView) must
// still make sound through Soniox TTS over REST → <audio>.

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { PARTNER_LANGUAGES } from '../src/languages'
import {
  FEMALE_TTS_VOICE,
  MALE_TTS_VOICE,
  SONIOX_TTS_MODEL,
  SONIOX_TTS_URL,
  installSpeechUnlock,
  primeSpeech,
  speakForeign,
  stopSpeaking,
  ttsVoiceFor,
} from '../src/speech'

interface FakeAudio {
  src: string
  paused: boolean
  currentTime: number
  play: () => Promise<void>
  pause: () => void
}

function audioFactory(log: FakeAudio[], failPlay = false) {
  return (src: string): HTMLAudioElement => {
    const a: FakeAudio = {
      src,
      paused: true,
      currentTime: 0,
      play: async () => {
        if (failPlay) throw new Error('NotAllowedError')
        a.paused = false
      },
      pause: () => {
        a.paused = true
      },
    }
    log.push(a)
    return a as unknown as HTMLAudioElement
  }
}

function fetchReply(body: Uint8Array | string = new Uint8Array([0x49, 0x44, 0x33]), status = 200) {
  return vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    blob: async () => new Blob([body as BlobPart]),
    json: async () => ({ error_type: 'insufficient_balance', error_message: 'no balance' }),
  })) as unknown as typeof fetch
}

beforeAll(() => {
  if (!('createObjectURL' in URL)) {
    ;(URL as unknown as { createObjectURL: (b: Blob) => string }).createObjectURL = () => `blob:test-${Math.random()}`
    ;(URL as unknown as { revokeObjectURL: (u: string) => void }).revokeObjectURL = () => {}
  }
})

afterEach(() => {
  stopSpeaking()
})

describe('읽어주기 (TTS)', () => {
  it('is not available in this WebView-like page without speechSynthesis', () => {
    expect('speechSynthesis' in window).toBe(false)
  })

  it('falls back to the Soniox voice and plays the returned mp3', async () => {
    const played: FakeAudio[] = []
    const fetchFn = fetchReply()
    const result = await speakForeign("I'll walk for about an hour.", 'en', 0.9, {
      apiKey: 'sk-test',
      fetchFn,
      createAudio: audioFactory(played),
    })
    expect(result).toEqual({ ok: true, via: 'soniox' })
    expect(played).toHaveLength(1)
    expect(played[0].paused).toBe(false)

    const [url, init] = (fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0]
    expect(url).toBe(SONIOX_TTS_URL)
    expect(init.method).toBe('POST')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer sk-test')
    expect(JSON.parse(String(init.body))).toMatchObject({
      model: SONIOX_TTS_MODEL,
      language: 'en',
      voice: MALE_TTS_VOICE.en, // 기본값은 남자 목소리
      audio_format: 'mp3',
      speed: 0.9,
      text: "I'll walk for about an hour.",
    })
  })

  it('uses the female voice for 여자 목소리 and lets a custom voice name win', async () => {
    const played: FakeAudio[] = []
    const fetchFn = fetchReply()
    await speakForeign('Hello there.', 'en', 0.9, {
      apiKey: 'sk-test',
      voiceGender: 'female',
      fetchFn,
      createAudio: audioFactory(played),
    })
    const body = JSON.parse(String((fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0][1].body))
    expect(body.voice).toBe(FEMALE_TTS_VOICE.en)
    expect(body.voice).not.toBe(MALE_TTS_VOICE.en)

    await speakForeign('Custom voice.', 'ja', 0.9, {
      apiKey: 'sk-test',
      voiceGender: 'female',
      voice: ' Kenji ',
      fetchFn,
      createAudio: audioFactory(played),
    })
    const custom = JSON.parse(String((fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[1][1].body))
    expect(custom.voice).toBe('Kenji')
  })

  it('has a male and a female Soniox voice for every partner language', () => {
    for (const { code } of PARTNER_LANGUAGES) {
      expect(MALE_TTS_VOICE[code], `male voice for ${code}`).toBeTruthy()
      expect(FEMALE_TTS_VOICE[code], `female voice for ${code}`).toBeTruthy()
      expect(MALE_TTS_VOICE[code]).not.toBe(FEMALE_TTS_VOICE[code])
    }
  })

  it('reuses the generated audio for the same sentence instead of paying twice', async () => {
    const played: FakeAudio[] = []
    const fetchFn = fetchReply()
    const opts = { apiKey: 'sk-test', fetchFn, createAudio: audioFactory(played) }
    await speakForeign('같은 문장입니다.', 'ja', 0.9, opts)
    await speakForeign('같은 문장입니다.', 'ja', 0.9, opts)
    expect((fetchFn as unknown as { mock: { calls: unknown[] } }).mock.calls).toHaveLength(1)
    expect(played).toHaveLength(2)
  })

  it('explains a missing balance, a wrong key and a blocked player in Korean', async () => {
    const play = audioFactory([], true)
    const low = await speakForeign('Hello.', 'en', 1, { apiKey: 'sk-test', fetchFn: fetchReply('', 402), createAudio: play })
    expect(low.ok).toBe(false)
    expect(low.message).toContain('잔액')

    const auth = await speakForeign('Hello.', 'en', 1, { apiKey: 'sk-bad', fetchFn: fetchReply('', 401), createAudio: play })
    expect(auth.message).toContain('API 키')

    const blocked = await speakForeign('Hello.', 'en', 1, {
      apiKey: 'sk-test',
      fetchFn: fetchReply(),
      createAudio: play,
    })
    expect(blocked.ok).toBe(false)
    expect(blocked.message).toContain('소리 재생')
  })

  it('asks for the Soniox key when this page has no voice at all', async () => {
    const result = await speakForeign('Hello.', 'en', 1, { createAudio: audioFactory([]) })
    expect(result.ok).toBe(false)
    expect(result.message).toContain('Soniox API 키')
  })

  it('unlocks one shared audio element on the first tap and reuses it for the read', async () => {
    const created: FakeAudio[] = []
    const originalAudio = (globalThis as { Audio?: unknown }).Audio
    class TestAudio {
      src = ''
      paused = true
      currentTime = 0
      volume = 1
      preload = ''
      constructor() {
        created.push(this as unknown as FakeAudio)
      }
      play = async () => {
        this.paused = false
      }
      pause = () => {
        this.paused = true
      }
    }
    ;(globalThis as { Audio?: unknown }).Audio = TestAudio
    try {
      installSpeechUnlock()
      document.dispatchEvent(new Event('pointerdown'))
      expect(created).toHaveLength(1)
      expect(created[0].src).toContain('blob:')
      const unlockSrc = created[0].src

      // A later Soniox read (자동 읽어주기 included) plays through the same,
      // already user-started element instead of a fresh one.
      await speakForeign('같은 요소로 읽습니다.', 'en', 1, { apiKey: 'sk-test', fetchFn: fetchReply() })
      expect(created).toHaveLength(1)
      expect(created[0].src).not.toBe(unlockSrc)
      expect(created[0].paused).toBe(false)

      primeSpeech() // a second tap while reading must not cut the sentence
      expect(created).toHaveLength(1)
    } finally {
      ;(globalThis as { Audio?: unknown }).Audio = originalAudio
    }
  })

  it('keeps the speed inside the Soniox range and picks a voice per language and gender', async () => {
    const fetchFn = fetchReply()
    await speakForeign('Xin chào.', 'vi', 1.5, { apiKey: 'sk-test', fetchFn, createAudio: audioFactory([]) })
    const init = (fetchFn as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0][1]
    expect(JSON.parse(String(init.body))).toMatchObject({ voice: MALE_TTS_VOICE.vi, speed: 1.3 })

    expect(ttsVoiceFor('ja', '')).toBe(MALE_TTS_VOICE.ja)
    expect(ttsVoiceFor('ja', '', 'male')).toBe(MALE_TTS_VOICE.ja)
    expect(ttsVoiceFor('ja', '', 'female')).toBe(FEMALE_TTS_VOICE.ja)
    expect(ttsVoiceFor('ja', ' Kenji ')).toBe('Kenji')
    expect(ttsVoiceFor('ja', ' Kenji ', 'female')).toBe('Kenji')
  })
})
