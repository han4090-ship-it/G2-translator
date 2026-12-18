// @vitest-environment happy-dom
// Even 앱 안드로이드 WebView에는 speechSynthesis가 없다. 그래도 폰 화면의
// "🔊 읽어주기"와 "자동으로 읽어주기"가 Soniox TTS로 실제 소리를 내야 한다.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { FEMALE_TTS_VOICE, MALE_TTS_VOICE } from '../src/speech'
import { FakeWebSocket } from './helpers/fake-socket'

const text = (sel: string) => document.querySelector(sel)?.textContent ?? ''
const click = (sel: string) => {
  const el = document.querySelector(sel)
  if (!el) throw new Error(`missing ${sel}`)
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
}

const fetchMock = vi.fn(async () => ({
  ok: true,
  status: 200,
  blob: async () => new Blob([new Uint8Array([0x49, 0x44, 0x33, 0x04])]),
  json: async () => ({}),
}))

beforeAll(async () => {
  if (!('createObjectURL' in URL)) {
    ;(URL as unknown as { createObjectURL: (b: Blob) => string }).createObjectURL = () => `blob:test-${Math.random()}`
    ;(URL as unknown as { revokeObjectURL: (u: string) => void }).revokeObjectURL = () => {}
  }
  ;(globalThis as unknown as { fetch: unknown }).fetch = fetchMock
  const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8')
  const body = /<body>([\s\S]*)<\/body>/.exec(html)?.[1] ?? ''
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, '')
  localStorage.setItem(
    'g2-translator.settings.v1',
    JSON.stringify({ apiKey: 'sk-test', partnerLang: 'en', showMine: true, autoDetectListen: false }),
  )
  ;(globalThis as unknown as { WebSocket: unknown }).WebSocket = FakeWebSocket
  await import('../src/main')
})

describe('읽어주기 in the Even-app-like WebView', () => {
  it('keeps the read button visible, explains the Soniox voice, and reads my sentence', async () => {
    const sock = FakeWebSocket.instances[0]
    sock.open()
    await expect.poll(() => text('#status'), { timeout: 3000 }).toContain('듣는 중')

    // No speechSynthesis here: the button must stay and point at Soniox.
    const speakBtn = document.querySelector('#speak-btn') as HTMLButtonElement
    expect(speakBtn.hidden).toBe(false)
    expect(text('#tts-note')).toContain('Soniox')
    expect(text('#tts-note')).toContain('$0.70')
    expect(text('#tts-note')).toContain('남자 목소리')

    // 목소리 선택: 남자 목소리 (default) / 여자 목소리, right below 읽기 속도.
    const gender = document.querySelector('#set-gender') as HTMLSelectElement
    expect(gender).not.toBeNull()
    expect([...gender.options].map((o) => o.textContent)).toEqual(['남자 목소리', '여자 목소리'])
    expect(gender.value).toBe('male')

    sock.message({
      tokens: [
        { text: '저는 한 시간 정도 걸을 거예요.', is_final: true, language: 'ko', translation_status: 'original' },
        { text: "I'll walk for about an hour.", is_final: true, language: 'en', translation_status: 'translation', source_language: 'ko' },
        { text: '<end>', is_final: true, translation_status: 'none' },
      ],
    })
    await expect.poll(() => text('#show-foreign'), { timeout: 3000 }).toBe("I'll walk for about an hour.")
    expect(speakBtn.disabled).toBe(false)

    click('#speak-btn')
    await expect.poll(() => fetchMock.mock.calls.length, { timeout: 3000 }).toBeGreaterThan(0)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://tts-rt.soniox.com/tts')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer sk-test')
    const body = JSON.parse(String(init.body))
    expect(body).toMatchObject({ model: 'tts-rt-v2', language: 'en', audio_format: 'mp3', voice: MALE_TTS_VOICE.en })
    expect(body.text).toBe("I'll walk for about an hour.")

    // Switching to 여자 목소리 applies immediately (no 저장 button needed) and
    // the next read uses the female voice for the same sentence.
    gender.value = 'female'
    gender.dispatchEvent(new Event('change', { bubbles: true }))
    expect(text('#tts-note')).toContain('여자 목소리')
    expect(text('#tts-note')).toContain(FEMALE_TTS_VOICE.en)
    click('#speak-btn')
    await expect.poll(() => fetchMock.mock.calls.length, { timeout: 3000 }).toBeGreaterThan(1)
    const [, init2] = fetchMock.mock.calls[fetchMock.mock.calls.length - 1] as unknown as [string, RequestInit]
    expect(JSON.parse(String(init2.body))).toMatchObject({ voice: FEMALE_TTS_VOICE.en })
  })

  it('reads automatically after my sentence when 자동 읽어주기 is on', async () => {
    // Turn the setting on the way the settings form does.
    const auto = document.querySelector('#set-auto') as HTMLInputElement | null
    expect(auto).not.toBeNull()
    const speak = document.querySelector('#set-speak') as HTMLInputElement
    speak.checked = true
    ;(document.querySelector('#settings-form') as HTMLFormElement).dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await expect.poll(() => FakeWebSocket.instances.length, { timeout: 3000 }).toBeGreaterThan(1)
    FakeWebSocket.instances[FakeWebSocket.instances.length - 1].open()

    const before = fetchMock.mock.calls.length
    const sock = FakeWebSocket.instances[FakeWebSocket.instances.length - 1]
    sock.message({
      tokens: [
        { text: '내일 만나요.', is_final: true, language: 'ko', translation_status: 'original' },
        { text: 'See you tomorrow.', is_final: true, language: 'en', translation_status: 'translation', source_language: 'ko' },
        { text: '<end>', is_final: true, translation_status: 'none' },
      ],
    })
    // AUTO_SPEAK_SETTLE_MS (900 ms) + the pronunciation settle (700 ms).
    await expect.poll(() => fetchMock.mock.calls.length, { timeout: 6000 }).toBeGreaterThan(before)
    const last = fetchMock.mock.calls[fetchMock.mock.calls.length - 1] as unknown as [string, RequestInit]
    expect(last[0]).toBe('https://tts-rt.soniox.com/tts')
    expect(JSON.parse(String(last[1].body)).text).toBe('See you tomorrow.')
  }, 20_000)
})
