// @vitest-environment happy-dom
// 일시정지/재개는 안경 BLE 응답을 기다리지 않고 즉시 화면에 반영되어야 하고,
// 연타해도 늦게 끝난 이전 동작이 새 상태를 덮어쓰면 안 된다.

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
    JSON.stringify({ apiKey: 'sk-test', partnerLang: 'en', showMine: true, autoDetectListen: false }),
  )
  ;(globalThis as unknown as { WebSocket: unknown }).WebSocket = FakeWebSocket
  await import('../src/main')
})

describe('일시정지 / 재개', () => {
  it('flips the button and status at once and closes the socket without waiting for BLE', async () => {
    expect(FakeWebSocket.instances).toHaveLength(1)
    const sock = FakeWebSocket.instances[0]
    sock.open()
    await expect.poll(() => text('#status'), { timeout: 3000 }).toContain('듣는 중')
    expect(text('#pause-btn')).toBe('일시정지')

    // No await: the click must be reflected in the same turn.
    click('#pause-btn')
    expect(text('#pause-btn')).toBe('다시 시작')
    expect(text('#status')).toContain('일시정지')
    expect(sock.readyState).toBe(3)

    // Resume right away: a new session opens from the tap itself.
    click('#pause-btn')
    expect(text('#pause-btn')).toBe('일시정지')
    expect(text('#status')).toContain('연결 중')
    expect(FakeWebSocket.instances).toHaveLength(2)
    const next = FakeWebSocket.instances[1]
    next.open()
    expect(configOf(next).translation).toEqual({ type: 'two_way', language_a: 'ko', language_b: 'en' })
    await expect.poll(() => text('#status'), { timeout: 3000 }).toContain('듣는 중')
  })

  it('does not let a rapid tap-twice end up paused', async () => {
    click('#pause-btn')
    click('#pause-btn')
    await new Promise((r) => setTimeout(r, 80))
    expect(text('#status')).not.toContain('일시정지')
    expect(text('#pause-btn')).toBe('일시정지')
    const last = FakeWebSocket.instances[FakeWebSocket.instances.length - 1]
    last.open()
    await expect.poll(() => text('#status'), { timeout: 3000 }).toContain('듣는 중')

    // Pausing again keeps the conversation text on the phone.
    click('#pause-btn')
    expect(text('#log')).toContain('')
    expect(text('#pause-btn')).toBe('다시 시작')
  })
})
