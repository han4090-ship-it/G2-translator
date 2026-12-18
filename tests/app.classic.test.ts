// @vitest-environment happy-dom
// With 듣기 자동 감지 off the app must behave exactly as before: one two_way
// session for the whole conversation, and a tap only changes the screen — it
// never reopens the WebSocket.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { FakeWebSocket, configOf } from './helpers/fake-socket'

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
    JSON.stringify({ apiKey: 'sk-test', partnerLang: 'vi', showMine: true, autoDetectListen: false }),
  )
  ;(globalThis as unknown as { WebSocket: unknown }).WebSocket = FakeWebSocket
  await import('../src/main')
})

describe('app flow (browser preview, 듣기 자동 감지 off)', () => {
  it('keeps one two_way session when tapping between 듣기 and 말하기', async () => {
    expect(FakeWebSocket.instances).toHaveLength(1)
    const sock = FakeWebSocket.instances[0]
    sock.open()
    expect(configOf(sock).translation).toEqual({ type: 'two_way', language_a: 'ko', language_b: 'vi' })

    await expect.poll(() => text('#lens-preview .lens-status'), { timeout: 3000 }).toBe('듣는 중 · 탭: 말하기')
    expect(text('#status')).toBe('듣는 중 · 베트남어 ⇄ 한국어')

    click('#lens-preview')
    await expect.poll(() => text('#lens-preview .lens-status'), { timeout: 3000 }).toBe('● 말하세요 · 탭: 끝')
    expect(FakeWebSocket.instances).toHaveLength(1)
    expect(sock.readyState).toBe(1)

    sock.message({
      tokens: [
        { text: '저는 한 시간 정도 걸을 거예요.', is_final: true, language: 'ko', translation_status: 'original' },
        { text: 'Tôi đi bộ khoảng một giờ.', is_final: true, language: 'vi', translation_status: 'translation', source_language: 'ko' },
        { text: '<end>', is_final: true, translation_status: 'none' },
      ],
    })
    await expect
      .poll(() => text('#lens-preview .lens-body'), { timeout: 3000 })
      .toContain('Tôi đi bộ khoảng một giờ.')

    // Same socket after the automatic return to 듣기.
    await expect.poll(() => text('#lens-preview .lens-status'), { timeout: 8000 }).toBe('듣는 중 · 탭: 말하기')
    expect(FakeWebSocket.instances).toHaveLength(1)
    expect(sock.readyState).toBe(1)
  }, 30_000)
})
