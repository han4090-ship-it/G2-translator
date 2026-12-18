// @vitest-environment happy-dom
// Browser-preview integration test: boots src/main.ts against a fake
// WebSocket + the page from index.html and drives the 듣기 ⇄ 말하기 flow.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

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

  removeEventListener(): void {}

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
  const el = document.querySelector(sel)
  if (!el) throw new Error(`missing ${sel}`)
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
}

beforeAll(async () => {
  const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8')
  const body = /<body>([\s\S]*)<\/body>/.exec(html)?.[1] ?? ''
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, '')
  localStorage.setItem(
    'g2-translator.settings.v1',
    JSON.stringify({ apiKey: 'sk-test', partnerLang: 'en', showMine: true }),
  )
  ;(globalThis as unknown as { WebSocket: unknown }).WebSocket = FakeWebSocket
  await import('../src/main')
})

describe('app flow (browser preview)', () => {
  it('listens, switches to 말하세요 on tap, shows ▶ 한글 발음, and auto-returns to 듣기', async () => {
    expect(FakeWebSocket.instances).toHaveLength(1)
    const sock = FakeWebSocket.instances[0]
    expect(sock.url).toBe('wss://stt-rt.soniox.com/transcribe-websocket')
    expect(sock.protocols).toEqual(['soniox-api-key', 'sk-test'])

    sock.open()
    const config = JSON.parse(sock.sent[0] as string)
    expect(config.translation).toEqual({ type: 'two_way', language_a: 'ko', language_b: 'en' })

    await expect.poll(() => text('#lens-preview .lens-status'), { timeout: 3000 }).toBe('듣는 중 · 탭: 말하기')
    expect(text('#status')).toContain('듣는 중 · 영어 ⇄ 한국어')

    // 1) Partner speaks English → Korean subtitle accumulates on the lens.
    sock.message({
      tokens: [
        { text: 'Where is the station?', is_final: true, language: 'en', translation_status: 'original' },
        { text: '역이 어디예요?', is_final: true, language: 'ko', translation_status: 'translation', source_language: 'en' },
        { text: '<end>', is_final: true, translation_status: 'none' },
      ],
    })
    await expect.poll(() => text('#lens-preview .lens-body'), { timeout: 3000 }).toBe('역이 어디예요?')
    expect(text('#log')).toContain('상대 (English)')

    // 2) One tap → 말하세요 mode.
    click('#lens-preview')
    await expect.poll(() => text('#lens-preview .lens-status'), { timeout: 3000 }).toBe('● 말하세요 · 탭: 끝')
    expect(text('#mode-btn')).toBe('■ 말하기 끝 (듣기로 돌아가기)')
    await expect.poll(() => text('#lens-preview .lens-body'), { timeout: 2000 }).toBe('한국어로 말하세요…')

    // 3) I speak Korean → foreign sentence + ▶ 한글 발음 right below it.
    sock.message({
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
      .poll(() => text('#lens-preview .lens-body'), { timeout: 3000 })
      .toBe("I'll walk for about an hour.\n▶ 아일 워크 포 어바웃 언 아워.")

    // Phone "show to the other person" card mirrors it.
    expect(text('#show-foreign')).toBe("I'll walk for about an hour.")
    expect(text('#show-pron')).toBe('▶ 아일 워크 포 어바웃 언 아워.')
    expect(text('#show-ko')).toBe('저는 한 시간 정도 걸을 거예요.')
    expect(text('#pron-source')).toContain('기본 규칙')

    // 4) After the sentence ends, 말하기 auto-ends and the lens is back to 듣는 중.
    await expect.poll(() => text('#lens-preview .lens-status'), { timeout: 5000 }).toBe('듣는 중 · 탭: 말하기')
    expect(text('#mode-btn')).toBe('듣는 중 · 탭하면 말하기')
    // My block stays visible in the listening flow.
    await expect
      .poll(() => text('#lens-preview .lens-body'), { timeout: 2000 })
      .toBe("역이 어디예요?\nI'll walk for about an hour.\n▶ 아일 워크 포 어바웃 언 아워.")

    // 5) Tap to speak, tap again to end right away.
    click('#lens-preview')
    await expect.poll(() => text('#lens-preview .lens-status'), { timeout: 3000 }).toBe('● 말하세요 · 탭: 끝')
    click('#lens-preview')
    await expect.poll(() => text('#lens-preview .lens-status'), { timeout: 3000 }).toBe('듣는 중 · 탭: 말하기')

    // 6) Pause closes the stream and the phone button resumes.
    click('#pause-btn')
    await expect.poll(() => text('#status'), { timeout: 3000 }).toContain('일시정지')
    await expect.poll(() => text('#lens-preview .lens-status'), { timeout: 3000 }).toBe('일시정지 · 탭: 다시 시작')
    expect(sock.readyState).toBe(3)
    click('#pause-btn')
    await expect.poll(() => FakeWebSocket.instances.length, { timeout: 3000 }).toBe(2)
    const sock2 = FakeWebSocket.instances[1]
    sock2.open()
    await expect.poll(() => text('#status'), { timeout: 3000 }).toContain('듣는 중')
    await expect.poll(() => text('#lens-preview .lens-status'), { timeout: 3000 }).toBe('듣는 중 · 탭: 말하기')
  }, 30_000)
})
