// @vitest-environment happy-dom
// Integration: with an optional Gemini key set, the ▶ 한글 발음 line is
// upgraded from the local rule-based reading to the Gemini reading, and only
// the translated text is sent to Google.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'

class FakeWebSocket {
  static instances: FakeWebSocket[] = []
  readyState = 0
  binaryType = ''
  bufferedAmount = 0
  sent: unknown[] = []
  private listeners: Record<string, ((ev: unknown) => void)[]> = {}
  constructor(
    public url: string,
    public protocols?: string | string[],
  ) {
    FakeWebSocket.instances.push(this)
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

const text = (sel: string) => document.querySelector(sel)?.textContent ?? ''
const click = (sel: string) => {
  document.querySelector(sel)?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
}
const fetchMock = vi.fn(async () => ({
  ok: true,
  status: 200,
  statusText: 'OK',
  json: async () => ({
    candidates: [{ content: { parts: [{ text: JSON.stringify({ pronunciation: '아일 워크 페러바웃 언 아워.' }) }] } }],
  }),
}))

beforeAll(async () => {
  const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8')
  const body = /<body>([\s\S]*)<\/body>/.exec(html)?.[1] ?? ''
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, '')
  localStorage.setItem(
    'g2-translator.settings.v1',
    JSON.stringify({
      apiKey: 'sk-test',
      geminiKey: 'g-test-key',
      geminiModel: 'gemini-flash-lite-latest',
      partnerLang: 'en',
      showMine: true,
    }),
  )
  ;(globalThis as unknown as { WebSocket: unknown }).WebSocket = FakeWebSocket
  ;(globalThis as unknown as { fetch: unknown }).fetch = fetchMock
  ;(window as unknown as { fetch: unknown }).fetch = fetchMock
  await import('../src/main')
})

describe('Gemini pronunciation upgrade', () => {
  it('replaces the local reading with the Gemini reading for my sentence', async () => {
    const sock = FakeWebSocket.instances[0]
    sock.open()
    await expect.poll(() => text('#lens-preview .lens-status'), { timeout: 3000 }).toBe('듣는 중 · 탭: 말하기')
    click('#lens-preview')
    await expect.poll(() => text('#lens-preview .lens-status'), { timeout: 3000 }).toBe('● 말하세요 · 탭: 끝')

    // 말하기 opens its own session (the picked language as language_b).
    const speakSock = FakeWebSocket.instances[1]
    speakSock.open()

    speakSock.message({
      tokens: [
        { text: '저는 한 시간 정도 걸을 거예요.', is_final: true, language: 'ko', translation_status: 'original' },
        {
          text: "I'll walk for about an hour.",
          is_final: true,
          language: 'en',
          translation_status: 'translation',
          source_language: 'ko',
        },
        { text: '<end>', is_final: true, translation_status: 'none' },
      ],
    })

    await expect
      .poll(() => text('#lens-preview .lens-body'), { timeout: 5000 })
      .toBe("저는 한 시간 정도 걸을 거예요.\nI'll walk for about an hour.\n▶ 아일 워크 페러바웃 언 아워.")
    expect(text('#show-pron')).toBe('▶ 아일 워크 페러바웃 언 아워.')
    expect(text('#pron-source')).toBe('한글 발음: Gemini')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent')
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('g-test-key')
    const body = String(init.body)
    expect(body).toContain("I'll walk for about an hour.")
    expect(body).not.toContain('저는 한 시간')
  }, 30_000)
})
