// Live Text-to-Speech check against Soniox (no glasses, no phone needed).
//
//   SONIOX_API_KEY=... node scripts/tts-smoke.mjs
//
// Sends exactly what src/speech.ts sends from the Even app's WebView:
//   POST https://tts-rt.soniox.com/tts
//   Authorization: Bearer <key>, Content-Type: application/json
//   { model: tts-rt-v2, language, voice, audio_format: 'mp3', sample_rate,
//     speed, text }
// and checks that real mp3 bytes come back for every partner language, for both
// the male and the female voice (MALE_TTS_VOICE / FEMALE_TTS_VOICE are read
// from src/speech.ts so this script always tests the app's real mapping). It
// also checks that a wrong key is refused with 401 and that the response
// carries the CORS header a WebView needs. The key is read from the environment
// and never printed.

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const TTS_URL = 'https://tts-rt.soniox.com/tts'
const MODEL = 'tts-rt-v2'
const ORIGIN = 'https://han4090-ship-it.github.io'
const key = process.env.SONIOX_API_KEY

if (!key) {
  console.error('SONIOX_API_KEY is not set')
  process.exit(2)
}

/** Reads `export const NAME: Record<PartnerLang, string> = { en: '...' }` from src/speech.ts. */
function readVoiceMap(source, name) {
  const start = source.indexOf(`export const ${name}`)
  if (start < 0) throw new Error(`${name} not found in src/speech.ts`)
  const open = source.indexOf('{', start)
  const close = source.indexOf('}', open)
  const body = source.slice(open + 1, close)
  const map = {}
  for (const line of body.split('\n')) {
    const m = /^\s*([a-z]{2})\s*:\s*'([^']+)'/.exec(line)
    if (m) map[m[1]] = m[2]
  }
  return map
}

const here = dirname(fileURLToPath(import.meta.url))
const speechSource = readFileSync(resolve(here, '../src/speech.ts'), 'utf8')
const MALE = readVoiceMap(speechSource, 'MALE_TTS_VOICE')
const FEMALE = readVoiceMap(speechSource, 'FEMALE_TTS_VOICE')

const CASES = [
  ['en', "I'll walk for about an hour."],
  ['vi', 'Tôi sẽ đi bộ khoảng một giờ.'],
  ['ja', '一時間ほど歩きます。'],
  ['zh', '我打算走一个小时左右。'],
  ['ru', 'Я буду идти около часа.'],
  ['uk', 'Я йтиму близько години.'],
  ['tl', 'Maglalakad ako ng mga isang oras.'],
  ['th', 'ฉันจะเดินประมาณหนึ่งชั่วโมง'],
  ['id', 'Saya akan berjalan sekitar satu jam.'],
  ['ms', 'Saya akan berjalan kira-kira satu jam.'],
  ['es', 'Voy a caminar como una hora.'],
  ['fr', 'Je vais marcher pendant environ une heure.'],
  ['de', 'Ich gehe etwa eine Stunde zu Fuß.'],
  ['it', 'Camminerò per circa un\'ora.'],
  ['pt', 'Vou caminhar por cerca de uma hora.'],
  ['ar', 'سأمشي لمدة ساعة تقريبًا.'],
  ['hi', 'मैं लगभग एक घंटे चलूँगा।'],
  ['tr', 'Yaklaşık bir saat yürüyeceğim.'],
]

async function speak(lang, voice, text, apiKey, speed = 0.9) {
  const out = { lang, voice, status: 0, type: null, bytes: 0, cors: null, error: null }
  try {
    const res = await fetch(TTS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        Origin: ORIGIN,
      },
      body: JSON.stringify({ model: MODEL, language: lang, voice, audio_format: 'mp3', sample_rate: 24000, speed, text }),
    })
    out.status = res.status
    out.type = res.headers.get('content-type')
    out.cors = res.headers.get('access-control-allow-origin')
    const buf = new Uint8Array(await res.arrayBuffer())
    out.bytes = buf.byteLength
    if (!res.ok) {
      out.error = new TextDecoder().decode(buf).slice(0, 300)
    } else {
      // mp3 starts with "ID3" or a 0xFF frame sync.
      out.mp3 = buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33 ? true : buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0
    }
    return out
  } catch (err) {
    out.error = String(err)
    return out
  }
}

let ok = true
let checked = 0
for (const [lang, text] of CASES) {
  for (const [gender, map] of [['male', MALE], ['female', FEMALE]]) {
    const voice = map[lang]
    if (!voice) {
      ok = false
      console.log(JSON.stringify({ lang, gender, ok: false, error: 'no voice mapped' }))
      continue
    }
    const r = await speak(lang, voice, text, key)
    const good = r.status === 200 && r.type?.startsWith('audio/') && r.bytes > 1000 && r.mp3 === true && r.cors === '*'
    if (!good) ok = false
    checked++
    console.log(JSON.stringify({ ...r, gender, ok: good }))
  }
}

const bad = await speak('en', MALE.en, 'Hello.', 'sk-invalid-smoke-test-key')
const badOk = bad.status === 401
if (!badOk) ok = false
console.log(JSON.stringify({ badKeyCheck: { status: bad.status, ok: badOk } }))
console.log(JSON.stringify({ summary: { checked, ok } }))

process.exit(ok ? 0 : 1)
