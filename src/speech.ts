// Reads my foreign translation aloud on the phone speaker.
//
// Two voices, in this order:
//   1. The phone's own TTS (window.speechSynthesis) — free, but the Even app's
//      Android WebView has no speechSynthesis at all, and a phone/TTS engine
//      may have no voice installed for the partner language.
//   2. Soniox Text-to-Speech over REST (POST https://tts-rt.soniox.com/tts,
//      Bearer key, model tts-rt-v2, mp3) with the Soniox API key the app
//      already uses for recognition. The audio bytes are played through an
//      <audio> element. Soniox bills generated speech (about $0.70/hour), so
//      it is only used when the free system voice is not available or does
//      not start.
//
// Verified live on 2026-12-18: 200 + audio/mpeg for en, ko, vi, ja with
// CORS `access-control-allow-origin: *`, so a WebView fetch can read it.
//
// Voice gender (v0.1.4): the user picks 남자 목소리 / 여자 목소리 and every
// partner language maps to a male and a female Soniox voice. Soniox's tts-rt-v2
// catalogue (GET https://api.soniox.com/v1/shared-voices?model=tts-rt-v2)
// lists 200 voices (119 male / 81 female) and every voice is documented to
// speak all 60+ supported languages. All 18 × 2 voices below were called live
// on 2026-12-18 (HTTP 200, audio/mpeg, mp3, CORS *) — see scripts/tts-smoke.mjs.
//
// Where the catalogue has no voice of that gender with the language's native
// accent, the nearest regional voice of the same gender is used (documented in
// the comments below): Vietnamese/Thai/Tagalog male → Indonesian male (Bayu),
// Russian/Ukrainian female → the only Slavic-accent female (Yana, Bulgarian),
// Thai female → Indonesian female (Sari), Turkish male/female → Daniel/Emma
// (no Turkish-accent voice in the catalogue).

import { languageInfo, type PartnerLang } from './languages'

export const SONIOX_TTS_URL = 'https://tts-rt.soniox.com/tts'
export const SONIOX_TTS_MODEL = 'tts-rt-v2'

export type VoiceGender = 'male' | 'female'

/** Voice used when nothing else is chosen (the app's user is male). */
export const DEFAULT_TTS_GENDER: VoiceGender = 'male'

/** Male Soniox voice per partner language. */
export const MALE_TTS_VOICE: Record<PartnerLang, string> = {
  en: 'Daniel', // British male, clear low baritone
  vi: 'Bayu', // no Vietnamese male voice → Indonesian male fallback
  ja: 'Kenji', // Japanese male, polite and everyday
  zh: 'Wei', // Mandarin male
  ru: 'Andrei', // neutral Russian male
  uk: 'Taras', // Ukrainian male
  tl: 'Bayu', // no Filipino male voice → Indonesian male fallback
  th: 'Bayu', // no Thai voice → Indonesian male fallback
  id: 'Bayu', // Indonesian male
  ms: 'Aiman', // Malay male
  es: 'Alonso', // Spanish (Latin American) male
  fr: 'Mathieu', // French male
  de: 'Jonas', // German male
  it: 'Riccardo', // Italian male
  pt: 'Thiago', // Brazilian Portuguese male
  ar: 'Faisal', // Arabic male
  hi: 'Aarav', // Hindi male
  tr: 'Daniel', // no Turkish-accent voice → clear British male fallback
}

/** Female Soniox voice per partner language. */
export const FEMALE_TTS_VOICE: Record<PartnerLang, string> = {
  en: 'Emma', // British female
  vi: 'Huong', // Vietnamese female
  ja: 'Aoi', // Japanese female
  zh: 'Meilin', // Mandarin female
  ru: 'Yana', // no Russian female voice → only Slavic female (Bulgarian)
  uk: 'Yana', // no Ukrainian female voice → only Slavic female (Bulgarian)
  tl: 'Reyna', // Filipino female
  th: 'Sari', // no Thai voice → Indonesian female fallback
  id: 'Sari', // Indonesian female
  ms: 'Nurul', // Malay female
  es: 'Lucia', // Spanish female
  fr: 'Celine', // French female
  de: 'Annika', // German female
  it: 'Giulia', // Italian female
  pt: 'Juliana', // Brazilian Portuguese female
  ar: 'Rania', // Modern Standard Arabic female
  hi: 'Priya', // Indian English female
  tr: 'Emma', // no Turkish-accent voice → British female fallback
}

/** How long to wait for the system voice to actually start before falling back. */
const SYSTEM_START_TIMEOUT_MS = 1500
/** Soniox speed accepts 0.7–1.3. */
const SPEED_MIN = 0.7
const SPEED_MAX = 1.3
const CACHE_LIMIT = 12

export type TtsVia = 'system' | 'soniox'

export interface TtsResult {
  ok: boolean
  via?: TtsVia
  /** Korean explanation when ok is false (safe to show on the phone). */
  message?: string
}

export interface SpeakOptions {
  /** Soniox API key for the fallback voice. Empty → fallback unavailable. */
  apiKey?: string
  /** Soniox voice name; empty → the language's voice for `voiceGender`. */
  voice?: string
  /** 남자 목소리 / 여자 목소리 when `voice` is empty. Default male. */
  voiceGender?: VoiceGender
  /** Injection points for tests. */
  fetchFn?: typeof fetch
  createAudio?: (src: string) => HTMLAudioElement
}

export function speechAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
}

function voiceFor(lang: PartnerLang): SpeechSynthesisVoice | undefined {
  if (!speechAvailable()) return undefined
  const prefix = languageInfo(lang).ttsLang.split('-')[0].toLowerCase()
  const voices = window.speechSynthesis.getVoices()
  return voices.find((v) => v.lang.toLowerCase().startsWith(prefix + '-')) ?? voices.find((v) => v.lang.toLowerCase().startsWith(prefix))
}

export function hasVoiceFor(lang: PartnerLang): boolean {
  return !!voiceFor(lang)
}

export function ttsVoiceFor(lang: PartnerLang, voice?: string, gender: VoiceGender = DEFAULT_TTS_GENDER): string {
  const custom = (voice ?? '').trim()
  if (custom) return custom
  return gender === 'female' ? FEMALE_TTS_VOICE[lang] : MALE_TTS_VOICE[lang]
}

// ── Playback state ──────────────────────────────────────────────────────────

let currentAudio: HTMLAudioElement | null = null
let sharedAudio: HTMLAudioElement | null = null
let silentUrl: string | null = null
let unlockInstalled = false
const audioCache = new Map<string, string>()
const cacheOrder: string[] = []

function rememberAudio(key: string, url: string): void {
  const old = audioCache.get(key)
  if (old) return
  audioCache.set(key, url)
  cacheOrder.push(key)
  while (cacheOrder.length > CACHE_LIMIT) {
    const drop = cacheOrder.shift()
    if (!drop) break
    const gone = audioCache.get(drop)
    audioCache.delete(drop)
    if (gone) {
      try {
        URL.revokeObjectURL(gone)
      } catch {
        /* ignore */
      }
    }
  }
}

function stopAudio(): void {
  const audio = currentAudio
  currentAudio = null
  if (!audio) return
  try {
    audio.pause()
    audio.currentTime = 0
  } catch {
    /* ignore */
  }
}

/**
 * The one <audio> element all Soniox playback goes through. Keeping a single
 * element matters for the Android WebView autoplay rule: an element that was
 * started by a real tap stays allowed, so 자동 읽어주기 (which has no gesture
 * of its own) can play through it later.
 */
function audioElement(): HTMLAudioElement {
  if (!sharedAudio) {
    sharedAudio = new Audio()
    sharedAudio.preload = 'auto'
  }
  return sharedAudio
}

/** 10 ms of silent wav, made in memory (no asset, no network). */
function silentDataUrl(): string {
  if (silentUrl) return silentUrl
  const rate = 8000
  const samples = 80
  const bytes = new ArrayBuffer(44 + samples * 2)
  const view = new DataView(bytes)
  const tag = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i))
  }
  tag(0, 'RIFF')
  view.setUint32(4, 36 + samples * 2, true)
  tag(8, 'WAVE')
  tag(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  tag(36, 'data')
  view.setUint32(40, samples * 2, true)
  silentUrl = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }))
  return silentUrl
}

/**
 * Starts the shared element with silence inside a real tap, so the WebView
 * marks it as user-started. Safe to call on every tap and every read.
 */
export function primeSpeech(): void {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return
  try {
    const audio = audioElement()
    if (!audio.paused) return // already reading; do not cut it
    audio.src = silentDataUrl()
    audio.volume = 1
    const started = audio.play()
    if (started && typeof started.then === 'function') void started.catch(() => undefined)
  } catch {
    /* the read itself will explain if playback is refused */
  }
}

/**
 * Unlocks playback on the first touch/click anywhere in the app (읽어주기,
 * 말하기, 저장하고 다시 연결 — any button). Called once from main.ts.
 */
export function installSpeechUnlock(): void {
  if (typeof document === 'undefined' || unlockInstalled) return
  unlockInstalled = true
  const unlock = () => primeSpeech()
  for (const type of ['pointerdown', 'touchstart', 'click']) {
    document.addEventListener(type, unlock, { once: true, capture: true, passive: true })
  }
}

/** Stops whichever voice is speaking (system or Soniox). */
export function stopSpeaking(): void {
  if (speechAvailable()) {
    try {
      window.speechSynthesis.cancel()
    } catch {
      /* ignore */
    }
  }
  stopAudio()
}

// ── System voice ────────────────────────────────────────────────────────────

/** Speaks with the phone's own TTS. Resolves false when it never starts. */
function speakSystem(text: string, lang: PartnerLang, rate: number): Promise<boolean> {
  if (!speechAvailable()) return Promise.resolve(false)
  const voice = voiceFor(lang)
  if (!voice) return Promise.resolve(false) // no installed voice → Soniox
  return new Promise<boolean>((resolve) => {
    const synth = window.speechSynthesis
    let settled = false
    const done = (ok: boolean) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(ok)
    }
    const timer = setTimeout(() => {
      // No start event: the engine is silently missing. Take it back and let
      // the Soniox voice read instead.
      try {
        synth.cancel()
      } catch {
        /* ignore */
      }
      done(false)
    }, SYSTEM_START_TIMEOUT_MS)
    try {
      const u = new SpeechSynthesisUtterance(text)
      u.lang = languageInfo(lang).ttsLang
      u.rate = rate
      u.voice = voice
      u.onstart = () => done(true)
      u.onerror = () => done(false)
      synth.speak(u)
    } catch {
      done(false)
    }
  })
}

// ── Soniox voice ────────────────────────────────────────────────────────────

function clampSpeed(rate: number): number {
  const r = Number.isFinite(rate) ? rate : 1
  return Math.min(SPEED_MAX, Math.max(SPEED_MIN, r))
}

async function sonioxError(res: Response): Promise<string> {
  let detail = ''
  try {
    const body = (await res.json()) as { error_type?: string; error_message?: string }
    detail = body.error_message ?? body.error_type ?? ''
  } catch {
    /* not JSON */
  }
  if (res.status === 401 || res.status === 403) return 'Soniox API 키가 올바르지 않아 음성을 만들지 못했습니다. 설정에서 키를 확인하세요.'
  if (res.status === 402) return 'Soniox 잔액이 부족해 음성을 만들지 못했습니다. console.soniox.com에서 충전하세요.'
  if (res.status === 429) return 'Soniox 음성 요청이 너무 많습니다. 잠시 후 다시 시도하세요.'
  return `Soniox 음성을 만들지 못했습니다 (${res.status}${detail ? `: ${detail}` : ''}).`
}

async function playSoniox(
  text: string,
  lang: PartnerLang,
  rate: number,
  apiKey: string,
  opts: SpeakOptions,
): Promise<TtsResult> {
  const voice = ttsVoiceFor(lang, opts.voice, opts.voiceGender)
  const speed = clampSpeed(rate)
  const key = `${lang}\u0000${voice}\u0000${speed}\u0000${text}`
  let url = audioCache.get(key)
  if (!url) {
    const fetchFn = opts.fetchFn ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init))
    let res: Response
    try {
      res = await fetchFn(SONIOX_TTS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: SONIOX_TTS_MODEL,
          language: lang,
          voice,
          audio_format: 'mp3',
          sample_rate: 24000,
          speed,
          text,
        }),
      })
    } catch {
      return { ok: false, message: 'Soniox 음성 서버에 연결하지 못했습니다. 네트워크를 확인하세요.' }
    }
    if (!res.ok) return { ok: false, message: await sonioxError(res) }
    let blob: Blob
    try {
      blob = await res.blob()
    } catch {
      return { ok: false, message: 'Soniox 음성 데이터를 받지 못했습니다.' }
    }
    if (!blob.size) return { ok: false, message: 'Soniox가 빈 음성을 보냈습니다. 다시 시도하세요.' }
    try {
      url = URL.createObjectURL(blob)
    } catch {
      return { ok: false, message: '이 화면에서는 음성을 재생할 수 없습니다.' }
    }
    rememberAudio(key, url)
  }

  stopAudio()
  let audio: HTMLAudioElement
  try {
    if (opts.createAudio) {
      audio = opts.createAudio(url)
    } else {
      // Reuse the element that was unlocked by an earlier tap.
      audio = audioElement()
      audio.src = url
      audio.volume = 1
    }
  } catch {
    return { ok: false, message: '이 화면에서는 음성을 재생할 수 없습니다.' }
  }
  currentAudio = audio
  try {
    await audio.play()
  } catch {
    currentAudio = null
    return {
      ok: false,
      message: '휴대폰이 소리 재생을 막았습니다. 화면을 한 번 누른 뒤 읽어주기를 다시 눌러 주세요.',
    }
  }
  return { ok: true, via: 'soniox' }
}

// ── Entry point ─────────────────────────────────────────────────────────────

/**
 * Reads `text` in `lang` aloud. Uses the free system voice when the phone has
 * one, and the Soniox voice (paid, needs the API key) otherwise.
 */
export async function speakForeign(
  text: string,
  lang: PartnerLang,
  rate = 0.9,
  opts: SpeakOptions = {},
): Promise<TtsResult> {
  const clean = text.trim()
  if (!clean) return { ok: false }
  stopSpeaking()

  const systemUsable = speechAvailable() && hasVoiceFor(lang)
  if (systemUsable && (await speakSystem(clean, lang, rate))) return { ok: true, via: 'system' }

  const apiKey = (opts.apiKey ?? '').trim()
  if (apiKey) return playSoniox(clean, lang, rate, apiKey, opts)

  return {
    ok: false,
    message: systemUsable
      ? '휴대폰 음성으로 읽지 못했습니다. 설정에서 Soniox API 키를 넣으면 Soniox 음성으로 읽어줍니다.'
      : '이 화면에는 음성 읽기가 없습니다. 설정의 Soniox API 키를 넣으면 Soniox 음성으로 읽어줍니다.',
  }
}
