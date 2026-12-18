// Minimal WebSocket stand-in for the app-level tests (happy-dom has none).

export class FakeWebSocket {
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

/** The JSON start request a socket was given first. */
export function configOf(sock: FakeWebSocket): Record<string, unknown> {
  return JSON.parse(sock.sent[0] as string) as Record<string, unknown>
}
