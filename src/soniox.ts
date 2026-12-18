// Soniox real-time speech recognition + two-way translation
// (Korean ⇄ English / Vietnamese / Japanese) over one WebSocket.
// Audio in: PCM s16le, 16 kHz, mono — the G2 mic's native format.
//
// Protocol (Soniox WebSocket API, docs.soniox.com — checked 2026-12-18):
//   1. open wss://stt-rt.soniox.com/transcribe-websocket with the API key in
//      the WebSocket protocols list: ['soniox-api-key', apiKey]
//      (the old `api_key` start-message field is deprecated and is refused
//      from 2027-01-15, so it is never sent here)
//   2. send one JSON start request: model, pcm_s16le/16000/1,
//      translation: { type: 'two_way', language_a: 'ko', language_b }
//   3. send binary audio frames
//   4. receive JSON { tokens: [...], finished?, error_code?, error_type?, error_message? }
//   5. ping every 5 s ({"type":"ping","id":n} → {"type":"pong","id":n}); the
//      stream ends after 20 s without a client message. "" (empty frame) finishes.

import type { PartnerLang } from './languages'
import type { SonioxToken } from './transcript'

export const SONIOX_WS_URL = 'wss://stt-rt.soniox.com/transcribe-websocket'
export const SONIOX_AUTH_SUBPROTOCOL = 'soniox-api-key'

const PING_INTERVAL_MS = 5_000
const PONG_TIMEOUT_MS = 12_000
const MAX_PENDING_BYTES = 64_000 // ~2 s of 16 kHz s16le mono while (re)connecting
const BACKPRESSURE_BYTES = 256_000 // drop audio if the network falls further behind
const RECONNECT_BASE_MS = 500
const RECONNECT_MAX_MS = 15_000

export type StreamStatus = 'connecting' | 'live' | 'reconnecting' | 'closed' | 'error'

export interface StreamOptions {
  apiKey: string
  partnerLang: PartnerLang
  model?: string
  /** Injection point for tests. */
  createSocket?: (url: string, protocols: string[]) => WebSocket
}

export interface StreamHandlers {
  onTokens: (tokens: SonioxToken[]) => void
  onStatus: (status: StreamStatus, detail?: string) => void
  /** Called before a reconnect so the caller can close unfinished sentences. */
  onRestart?: () => void
}

export interface TranslationStream {
  sendPcm(chunk: Uint8Array): void
  /** Finish the stream (empty frame) and close it. */
  close(): void
}

export function authProtocols(apiKey: string): string[] {
  return [SONIOX_AUTH_SUBPROTOCOL, apiKey]
}

export function buildConfig(opts: { partnerLang: PartnerLang; model?: string }): Record<string, unknown> {
  return {
    model: opts.model || 'stt-rt-v6',
    audio_format: 'pcm_s16le',
    sample_rate: 16000,
    num_channels: 1,
    language_hints: ['ko', opts.partnerLang],
    enable_language_identification: true,
    enable_endpoint_detection: true,
    translation: { type: 'two_way', language_a: 'ko', language_b: opts.partnerLang },
  }
}

interface SonioxResponse {
  tokens?: SonioxToken[]
  finished?: boolean
  error_code?: number
  error_type?: string
  error_message?: string
  type?: string
  id?: number
}

function isFatal(res: SonioxResponse): boolean {
  const code = res.error_code ?? 0
  const type = res.error_type ?? ''
  if (code === 400 || code === 401 || code === 402 || code === 403) return true
  return type === 'unauthenticated' || type === 'invalid_request' || type === 'model_not_available'
}

export function describeError(res: { error_code?: number; error_type?: string; error_message?: string }): string {
  const c = res.error_code
  if (c === 401 || c === 403) return 'Soniox API 키가 올바르지 않습니다. 설정에서 키를 확인하세요.'
  if (c === 402) return 'Soniox 계정 잔액이 부족합니다. console.soniox.com에서 충전하세요.'
  if (c === 400) return `요청 설정 오류: ${res.error_message ?? ''}`.trim()
  if (c === 429) return '요청이 너무 많습니다. 잠시 후 다시 연결합니다.'
  if (c === 408) return '연결이 오래 쉬어 끊어졌습니다. 다시 연결합니다.'
  return `Soniox 오류 ${c ?? ''} ${res.error_message ?? ''}`.trim()
}

export function startTranslationStream(opts: StreamOptions, h: StreamHandlers): TranslationStream {
  const createSocket = opts.createSocket ?? ((url: string, protocols: string[]) => new WebSocket(url, protocols))
  const configMessage = JSON.stringify(buildConfig(opts))

  let ws: WebSocket | null = null
  let ready = false
  let closedByUs = false
  let fatal = false
  let attempts = 0
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let pingTimer: ReturnType<typeof setInterval> | null = null
  let pongTimer: ReturnType<typeof setTimeout> | null = null
  let pingSeq = 0
  const pending: Uint8Array[] = []
  let pendingBytes = 0

  function stopTimers(): void {
    if (pingTimer !== null) clearInterval(pingTimer)
    pingTimer = null
    if (pongTimer !== null) clearTimeout(pongTimer)
    pongTimer = null
  }

  function startPingLoop(sock: WebSocket): void {
    stopTimers()
    pingTimer = setInterval(() => {
      if (ws !== sock || sock.readyState !== 1) return
      pingSeq += 1
      try {
        sock.send(JSON.stringify({ type: 'ping', id: pingSeq }))
      } catch {
        return
      }
      if (pongTimer === null) {
        pongTimer = setTimeout(() => {
          pongTimer = null
          // No pong came back: the connection is dead although no close event
          // arrived. Closing triggers the reconnect path.
          if (ws === sock && sock.readyState === 1) {
            try {
              sock.close()
            } catch {
              /* ignore */
            }
          }
        }, PONG_TIMEOUT_MS)
      }
    }, PING_INTERVAL_MS)
  }

  function connect(): void {
    if (closedByUs || fatal) return
    h.onStatus(attempts > 0 ? 'reconnecting' : 'connecting')
    ready = false
    let sock: WebSocket
    try {
      sock = createSocket(SONIOX_WS_URL, authProtocols(opts.apiKey))
    } catch {
      fatal = true
      h.onStatus('error', '통역 연결을 만들지 못했습니다.')
      return
    }
    sock.binaryType = 'arraybuffer'
    ws = sock

    sock.addEventListener('open', () => {
      if (ws !== sock) return
      try {
        sock.send(configMessage)
      } catch {
        return
      }
      ready = true
      h.onStatus('live')
      for (const chunk of pending) {
        try {
          sock.send(chunk)
        } catch {
          break
        }
      }
      pending.length = 0
      pendingBytes = 0
      startPingLoop(sock)
    })

    sock.addEventListener('message', (ev: MessageEvent) => {
      if (ws !== sock) return
      let res: SonioxResponse
      try {
        const raw = typeof ev.data === 'string' ? ev.data : new TextDecoder().decode(ev.data as ArrayBuffer)
        res = JSON.parse(raw) as SonioxResponse
      } catch {
        return
      }
      if (res.type === 'pong') {
        if (pongTimer !== null) {
          clearTimeout(pongTimer)
          pongTimer = null
        }
        return
      }
      if (res.error_code) {
        if (isFatal(res)) {
          fatal = true
          stopTimers()
          h.onStatus('error', describeError(res))
          try {
            sock.close()
          } catch {
            /* ignore */
          }
          return
        }
        h.onStatus('error', describeError(res))
        return
      }
      // A good response means the connection is healthy again.
      attempts = 0
      if (res.tokens?.length) h.onTokens(res.tokens)
    })

    sock.addEventListener('close', () => {
      if (ws !== sock) return
      ready = false
      stopTimers()
      if (closedByUs || fatal) {
        if (!fatal) h.onStatus('closed')
        return
      }
      h.onRestart?.()
      const delay = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** attempts)
      attempts += 1
      h.onStatus('reconnecting')
      if (reconnectTimer !== null) clearTimeout(reconnectTimer)
      reconnectTimer = setTimeout(connect, delay)
    })
  }

  if (!opts.apiKey) {
    fatal = true
    h.onStatus('error', 'Soniox API 키가 없습니다. 휴대폰 화면의 설정에서 입력하세요.')
  } else {
    connect()
  }

  return {
    sendPcm(chunk: Uint8Array) {
      if (closedByUs || fatal) return
      if (ws && ready && ws.readyState === 1) {
        if (ws.bufferedAmount > BACKPRESSURE_BYTES) return
        try {
          ws.send(chunk)
        } catch {
          /* socket closing */
        }
      } else {
        while (pending.length > 0 && pendingBytes + chunk.byteLength > MAX_PENDING_BYTES) {
          const dropped = pending.shift()
          if (dropped) pendingBytes -= dropped.byteLength
        }
        pending.push(chunk.slice())
        pendingBytes += chunk.byteLength
      }
    },
    close() {
      closedByUs = true
      stopTimers()
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer)
        reconnectTimer = null
      }
      pending.length = 0
      pendingBytes = 0
      try {
        if (ws && ws.readyState === 1) ws.send('')
        ws?.close()
      } catch {
        /* already closed */
      }
    },
  }
}
