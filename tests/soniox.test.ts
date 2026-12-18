import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  SONIOX_AUTH_SUBPROTOCOL,
  SONIOX_WS_URL,
  authProtocols,
  buildConfig,
  describeError,
  startTranslationStream,
  type StreamStatus,
} from '../src/soniox'

class FakeSocket {
  static instances: FakeSocket[] = []
  readyState = 0
  binaryType = ''
  bufferedAmount = 0
  sent: unknown[] = []
  private listeners: Record<string, ((ev: unknown) => void)[]> = {}

  constructor(
    public url: string,
    public protocols?: string | string[],
  ) {
    FakeSocket.instances.push(this)
  }

  addEventListener(type: string, cb: (ev: unknown) => void): void {
    ;(this.listeners[type] ??= []).push(cb)
  }

  send(data: unknown): void {
    this.sent.push(data)
  }

  close(): void {
    if (this.readyState === 3) return
    this.readyState = 3
    this.emit('close', {})
  }

  emit(type: string, ev: unknown): void {
    for (const cb of this.listeners[type] ?? []) cb(ev)
  }

  open(): void {
    this.readyState = 1
    this.emit('open', {})
  }

  message(obj: unknown): void {
    this.emit('message', { data: JSON.stringify(obj) })
  }
}

const createSocket = (url: string, protocols: string[]) => new FakeSocket(url, protocols) as unknown as WebSocket

describe('Soniox config', () => {
  it('asks for two_way Korean ⇄ partner translation without an api_key field', () => {
    for (const lang of ['en', 'vi', 'ja'] as const) {
      const cfg = buildConfig({ partnerLang: lang })
      expect(cfg).toMatchObject({
        model: 'stt-rt-v6',
        audio_format: 'pcm_s16le',
        sample_rate: 16000,
        num_channels: 1,
        language_hints: ['ko', lang],
        enable_language_identification: true,
        enable_endpoint_detection: true,
        translation: { type: 'two_way', language_a: 'ko', language_b: lang },
      })
      expect('api_key' in cfg).toBe(false)
    }
  })

  it('sends the key in the WebSocket protocols list', () => {
    expect(SONIOX_AUTH_SUBPROTOCOL).toBe('soniox-api-key')
    expect(authProtocols('sk-test')).toEqual(['soniox-api-key', 'sk-test'])
  })

  it('describes errors in Korean', () => {
    expect(describeError({ error_code: 401 })).toContain('API 키')
    expect(describeError({ error_code: 402 })).toContain('잔액')
    expect(describeError({ error_code: 400, error_message: 'bad' })).toContain('bad')
  })
})

describe('startTranslationStream', () => {
  beforeEach(() => {
    FakeSocket.instances = []
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('connects with the key subprotocol, sends the config first, then buffered audio', () => {
    const statuses: StreamStatus[] = []
    const stream = startTranslationStream(
      { apiKey: 'sk-test', partnerLang: 'vi', createSocket },
      { onTokens: () => {}, onStatus: (s) => statuses.push(s) },
    )
    const sock = FakeSocket.instances[0]
    expect(sock.url).toBe(SONIOX_WS_URL)
    expect(sock.protocols).toEqual(['soniox-api-key', 'sk-test'])

    const pcm = new Uint8Array([1, 2, 3, 4])
    stream.sendPcm(pcm) // before open: buffered

    sock.open()
    // config first, then the audio buffered while connecting
    expect(sock.sent).toHaveLength(2)
    const config = JSON.parse(sock.sent[0] as string)
    expect(config.translation).toEqual({ type: 'two_way', language_a: 'ko', language_b: 'vi' })
    expect(config.api_key).toBeUndefined()

    expect(sock.sent[1]).toBeInstanceOf(Uint8Array)
    expect(statuses).toContain('live')

    stream.sendPcm(new Uint8Array([9]))
    expect(sock.sent).toHaveLength(3)

    stream.close()
    expect(sock.sent[sock.sent.length - 1]).toBe('')
  })

  it('pings every 5 s and reconnects when the pong never arrives', () => {
    const statuses: StreamStatus[] = []
    startTranslationStream(
      { apiKey: 'sk-test', partnerLang: 'en', createSocket },
      { onTokens: () => {}, onStatus: (s) => statuses.push(s) },
    )
    const sock = FakeSocket.instances[0]
    sock.open()

    vi.advanceTimersByTime(5000)
    expect(sock.sent.some((m) => typeof m === 'string' && m.includes('"ping"'))).toBe(true)

    // Pong arrives → no reconnect.
    sock.message({ type: 'pong', id: 1 })
    vi.advanceTimersByTime(1000)
    expect(FakeSocket.instances).toHaveLength(1)

    // Now stop answering: after PONG_TIMEOUT the socket is closed and reconnected.
    vi.advanceTimersByTime(5000 * 2 + 12_000)
    expect(sock.readyState).toBe(3)
    expect(statuses).toContain('reconnecting')
    vi.advanceTimersByTime(60_000)
    expect(FakeSocket.instances.length).toBeGreaterThan(1)
  })

  it('does not retry after a fatal 401 error frame', () => {
    const statuses: { s: StreamStatus; d?: string }[] = []
    const stream = startTranslationStream(
      { apiKey: 'sk-bad', partnerLang: 'en', createSocket },
      { onTokens: () => {}, onStatus: (s, d) => statuses.push({ s, d }) },
    )
    const sock = FakeSocket.instances[0]
    sock.open()
    sock.message({ error_code: 401, error_type: 'unauthenticated', error_message: 'bad key' })
    expect(sock.readyState).toBe(3)
    expect(statuses.some((x) => x.s === 'error' && x.d?.includes('API 키'))).toBe(true)

    vi.advanceTimersByTime(60_000)
    expect(FakeSocket.instances).toHaveLength(1)
    // nothing is sent to a dead stream
    stream.sendPcm(new Uint8Array([1]))
    stream.close()
  })

  it('reconnects after an unexpected close and closes open sentences', () => {
    const statuses: StreamStatus[] = []
    let restarts = 0
    startTranslationStream(
      { apiKey: 'sk-test', partnerLang: 'ja', createSocket },
      { onTokens: () => {}, onStatus: (s) => statuses.push(s), onRestart: () => restarts++ },
    )
    const sock = FakeSocket.instances[0]
    sock.open()
    sock.close()
    expect(restarts).toBe(1)
    expect(statuses).toContain('reconnecting')
    vi.advanceTimersByTime(600)
    expect(FakeSocket.instances).toHaveLength(2)
    expect(FakeSocket.instances[1].protocols).toEqual(['soniox-api-key', 'sk-test'])
  })

  it('delivers tokens and reports a missing key without connecting', () => {
    const tokens: unknown[] = []
    const statuses: { s: StreamStatus; d?: string }[] = []
    startTranslationStream(
      { apiKey: '', partnerLang: 'en', createSocket },
      { onTokens: (t) => tokens.push(t), onStatus: (s, d) => statuses.push({ s, d }) },
    )
    expect(FakeSocket.instances).toHaveLength(0)
    expect(statuses[0].s).toBe('error')
    expect(statuses[0].d).toContain('API 키')

    startTranslationStream(
      { apiKey: 'sk-test', partnerLang: 'en', createSocket },
      { onTokens: (t) => tokens.push(t), onStatus: () => {} },
    )
    const sock = FakeSocket.instances[0]
    sock.open()
    sock.message({ tokens: [{ text: 'Hello', is_final: true, language: 'en' }] })
    expect(tokens).toHaveLength(1)
  })
})
