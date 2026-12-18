// Live protocol check against Soniox (no glasses needed).
//
//   SONIOX_API_KEY=... node scripts/soniox-smoke.mjs
//
// For each partner language it opens the real-time WebSocket with the key in
// the protocols list (the way the app does), sends the two_way ko⇄X start
// request plus ~0.4 s of silence, and reports whether the request was accepted.
// It also checks that a wrong key comes back as a 401 error frame after open.
// The key is read from the environment and never printed.

const WS_URL = 'wss://stt-rt.soniox.com/transcribe-websocket'
const MODEL = 'stt-rt-v6'
const LANGS = ['en', 'vi', 'ja', 'zh', 'ru', 'uk', 'tl', 'th', 'id', 'ms', 'es', 'fr', 'de', 'it', 'pt', 'ar', 'hi', 'tr']
const key = process.env.SONIOX_API_KEY

if (!key) {
  console.error('SONIOX_API_KEY is not set')
  process.exit(2)
}

function config(lang) {
  return JSON.stringify({
    model: MODEL,
    audio_format: 'pcm_s16le',
    sample_rate: 16000,
    num_channels: 1,
    language_hints: ['ko', lang],
    enable_language_identification: true,
    enable_endpoint_detection: true,
    translation: { type: 'two_way', language_a: 'ko', language_b: lang },
  })
}

function probe(lang, apiKey, { silenceChunks = 3, waitMs = 1500 } = {}) {
  return new Promise((resolve) => {
    const out = { lang, open: false, responses: 0, tokens: 0, finished: false, error: null, sampleTokens: [] }
    let ws
    try {
      ws = new WebSocket(WS_URL, ['soniox-api-key', apiKey])
    } catch (err) {
      resolve({ ...out, error: { code: 'socket', message: String(err) } })
      return
    }
    ws.binaryType = 'arraybuffer'
    let settled = false
    const finish = (extra = {}) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      clearTimeout(endTimer)
      try {
        ws.close()
      } catch {
        /* ignore */
      }
      resolve({ ...out, ...extra })
    }
    const timer = setTimeout(() => finish({ timeout: true }), 8000)
    let endTimer = null

    ws.addEventListener('open', () => {
      out.open = true
      ws.send(config(lang))
      for (let i = 0; i < silenceChunks; i++) ws.send(new Uint8Array(3200))
      endTimer = setTimeout(() => {
        try {
          ws.send('')
        } catch {
          /* ignore */
        }
      }, waitMs)
    })
    ws.addEventListener('message', (ev) => {
      const raw = typeof ev.data === 'string' ? ev.data : new TextDecoder().decode(ev.data)
      let res
      try {
        res = JSON.parse(raw)
      } catch {
        return
      }
      out.responses += 1
      if (res.error_code) {
        out.error = { code: res.error_code, type: res.error_type, message: res.error_message }
      }
      if (Array.isArray(res.tokens)) {
        out.tokens += res.tokens.length
        if (out.sampleTokens.length < 8) out.sampleTokens.push(...res.tokens.map((t) => t.text ?? ''))
      }
      if (res.finished) {
        out.finished = true
        setTimeout(() => finish(), 50)
      }
    })
    ws.addEventListener('close', (ev) => finish({ closeCode: ev.code }))
    ws.addEventListener('error', () => {
      out.socketError = true
    })
  })
}

const results = []
for (const lang of LANGS) {
  const r = await probe(lang, key)
  results.push(r)
  console.log(JSON.stringify(r))
}

const bad = await probe('en', 'sk-invalid-smoke-test-key', { silenceChunks: 0, waitMs: 500 })
console.log(JSON.stringify({ badKeyCheck: bad }))

const ok = results.every((r) => r.open && !r.error && !r.socketError)
process.exit(ok && bad.error?.code === 401 ? 0 : 1)
