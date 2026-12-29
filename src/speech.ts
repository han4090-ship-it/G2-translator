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
// Voices (v0.1.5): v0.1.4's male voices were all middle-aged narrator types
// (the default English Daniel is described by Soniox as "Low British baritone
// ... documentaries"), and the user said it sounded too old. The picker now
// offers four male profiles plus the female profile, with a young/bright male
// profile as the default.
//
// Catalogue metadata (GET https://api.soniox.com/v1/shared-voices?model=tts-rt-v2,
// 200 voices = 119 male / 81 female, checked 2026-12-29) — every voice is
// documented to speak all 60+ supported languages (docs.soniox.com/tts/concepts/voices),
// so each profile maps all 18 partner languages to a voice of that accent group
// (preferring Soniox's `age: young` voices with bright/energetic/friendly style).
// Where the catalogue has no male voice with the language's native accent
// (Vietnamese, Filipino, Thai, Turkish, Malay pool is small, …) the nearest
// regional male voice is used, as documented on each line below.
//
// The v0.1.4 names stay valid for compatibility: `MALE_TTS_VOICE` is now the
// default (male-bright) profile and `FEMALE_TTS_VOICE` is unchanged.

import { languageInfo, type PartnerLang } from './languages'

export const SONIOX_TTS_URL = 'https://tts-rt.soniox.com/tts'
export const SONIOX_TTS_MODEL = 'tts-rt-v2'

export type VoiceGender = 'male' | 'female'

/** One selectable voice profile in 설정 → 목소리. */
export type VoiceProfileId = 'male-bright' | 'male-calm' | 'male-energetic' | 'male-deep' | 'female'

/** Voice used when nothing else is chosen. */
export const DEFAULT_TTS_GENDER: VoiceGender = 'male'
/** Default profile: young, bright male voice (v0.1.5). */
export const DEFAULT_VOICE_PROFILE: VoiceProfileId = 'male-bright'

/** 남자 1 (기본) — young & bright. */
export const MALE_BRIGHT_TTS_VOICE: Record<PartnerLang, string> = {
  en: 'Bryce', // young American, confident/soft/bright (was Daniel, middle-aged baritone)
  vi: 'Rizky', // no Vietnamese male voice → young Indonesian (energetic/bright) fallback
  ja: 'Haruto', // young Japanese, friendly/energetic/bright
  zh: 'Wei', // young Mandarin, calm/friendly/soft
  ru: 'Vadim', // low Russian, bright/friendly/good-humoured (no young Russian male)
  uk: 'Bohdan', // warm Ukrainian, friendly/calm/confident (no young Ukrainian male)
  tl: 'Rizky', // no Filipino male voice → young Indonesian fallback
  th: 'Rizky', // no Thai male voice → young Indonesian fallback
  id: 'Rizky', // young Indonesian, energetic/bright
  ms: 'Aiman', // young Malay, expressive/energetic/bright
  es: 'Emilio', // young Mexican Spanish, energetic/friendly/bright
  fr: 'Julien', // bright French, warm/quick in conversation
  de: 'Stefan', // buoyant German, energetic/friendly/playful/bright
  it: 'Marco', // young Italian, friendly/energetic/expressive
  pt: 'Diogo', // young Portuguese, friendly/calm
  ar: 'Yousef', // young Saudi Arabic, calm/soft (only young Arabic male)
  hi: 'Nikhil', // young Hindi, energetic/bright/confident
  tr: 'Bryce', // no Turkish-accent voice → young American fallback
}

/** 남자 2 — calm & soft. */
export const MALE_CALM_TTS_VOICE: Record<PartnerLang, string> = {
  en: 'Shane', // young American, soft-spoken/calm/friendly
  vi: 'Bayu', // no Vietnamese male voice → soft Indonesian fallback
  ja: 'Sota', // young Japanese, calm/smooth/neutral
  zh: 'Haoran', // young Mandarin, calm/smooth/neutral
  ru: 'Andrei', // neutral Russian, calm
  uk: 'Taras', // Ukrainian, steady/formal composure
  tl: 'Bayu', // no Filipino male voice → soft Indonesian fallback
  th: 'Bayu', // no Thai male voice → soft Indonesian fallback
  id: 'Bayu', // Indonesian, soft/smooth
  ms: 'Bayu', // Malay pool has no calm male → soft Indonesian fallback
  es: 'Sergio', // relaxed Castilian, friendly/warm/calm/soft
  fr: 'Mathieu', // friendly/calm French
  de: 'Jonas', // even-tempered German, warm/soft
  it: 'Riccardo', // Italian, formal/soft/neutral
  pt: 'Bernardo', // young Portuguese, confident/calm
  ar: 'Faisal', // Arabic, friendly/soft/calm/smooth
  hi: 'Aman', // young Hindi, soft/expressive/calm/warm
  tr: 'Shane', // no Turkish-accent voice → young American fallback
}

/** 남자 3 — lively & energetic. */
export const MALE_ENERGETIC_TTS_VOICE: Record<PartnerLang, string> = {
  en: 'Rohan', // young Indian-English, energetic/expressive/playful/bright
  vi: 'Aiman', // no Vietnamese male voice → animated young Malay fallback
  ja: 'Yuto', // young Japanese, smooth/soft (bright young Japanese are limited)
  zh: 'Zihan', // young Mandarin, friendly/calm
  ru: 'Kirill', // Russian, unhurried/even tempo (only 3 Russian male voices)
  uk: 'Bohdan', // warm Ukrainian (only 2 Ukrainian male voices)
  tl: 'Aiman', // no Filipino male voice → animated young Malay fallback
  th: 'Aiman', // no Thai male voice → animated young Malay fallback
  id: 'Aiman', // young Malay, energetic/expressive/bright (also speaks Indonesian)
  ms: 'Rizky', // young Indonesian, energetic/bright
  es: 'Damian', // Latin American Spanish, confident/energetic
  fr: 'Baptiste', // smooth/calm French (no young French male in catalogue)
  de: 'Matthias', // forceful German, confident/expressive/energetic
  it: 'Alessandro', // vivid Italian, energetic/expressive/bright
  pt: 'Thiago', // Brazilian Portuguese, friendly/soft
  ar: 'Karim', // Egyptian Arabic, dramatic/friendly/expressive/bright
  hi: 'Kabir', // young Hindi, energetic/expressive/friendly
  tr: 'Rohan', // no Turkish-accent voice → young Indian-English fallback
}

/** 남자 4 — deep & steady. */
export const MALE_DEEP_TTS_VOICE: Record<PartnerLang, string> = {
  en: 'Freddie', // young British, deeper than expected/friendly/smooth/calm
  vi: 'Gilang', // no Vietnamese male voice → soft confident Indonesian fallback
  ja: 'Riku', // young Japanese, deep/soft
  zh: 'Haoran', // young Mandarin, calm/smooth (only 3 Mandarin male voices)
  ru: 'Vadim', // low Russian, deep/bright/friendly (same as male 1; only 3 Russian male)
  uk: 'Taras', // Ukrainian, confident/steady (same as male 2; only 2 Ukrainian male)
  tl: 'Gilang', // no Filipino male voice → soft confident Indonesian fallback
  th: 'Gilang', // no Thai male voice → soft confident Indonesian fallback
  id: 'Gilang', // Indonesian, confident/soft
  ms: 'Gilang', // Malay pool has no deep male → Indonesian fallback
  es: 'Guillermo', // rich Castilian, calm/deep/warm/formal
  fr: 'Antoine', // low, tranquil French-Canadian, calm/deep
  de: 'Tobias', // reassuring German, warm/soft/confident
  it: 'Massimo', // Italian, confident/calm/soft
  pt: 'Rui', // deep laid-back European Portuguese, calm/friendly
  ar: 'Faisal', // low, easy Arabic (same as male 2; only 3 Arabic male)
  hi: 'Aarav', // young Hindi, deep/smooth/calm/confident/formal
  tr: 'Freddie', // no Turkish-accent voice → young British fallback
}

/** Backward-compatible name: the default male (young/bright) voice per language. */
export const MALE_TTS_VOICE: Record<PartnerLang, string> = MALE_BRIGHT_TTS_VOICE

/** Female Soniox voice per partner language (unchanged from v0.1.4). */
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

export interface VoiceProfileInfo {
  id: VoiceProfileId
  gender: VoiceGender
  /** Picker label (Korean, describes age/tone from Soniox metadata). */
  label: string
  /** One-line Korean hint shown under the picker. */
  summary: string
}

export const VOICE_PROFILES: VoiceProfileInfo[] = [
  {
    id: 'male-bright',
    gender: 'male',
    label: '남자 1 (젊고 밝음 · 기본)',
    summary: '젊은 남성 목소리 · 밝고 또렷한 톤',
  },
  {
    id: 'male-calm',
    gender: 'male',
    label: '남자 2 (차분하고 부드러움)',
    summary: '차분하고 부드러운 톤 · 설명하듯 편안한 말투',
  },
  {
    id: 'male-energetic',
    gender: 'male',
    label: '남자 3 (경쾌하고 활기찬)',
    summary: '활기차고 표현력 있는 톤 · 리듬감 있는 말투',
  },
  {
    id: 'male-deep',
    gender: 'male',
    label: '남자 4 (깊고 안정적)',
    summary: '깊고 안정적인 톤 · 낮고 차분하게 이어지는 말투',
  },
  {
    id: 'female',
    gender: 'female',
    label: '여자 목소리 (밝고 친근함)',
    summary: '밝고 친근한 여성 목소리',
  },
]

const PROFILE_IDS = new Set<string>(VOICE_PROFILES.map((p) => p.id))

export function isVoiceProfileId(value: unknown): value is VoiceProfileId {
  return typeof value === 'string' && PROFILE_IDS.has(value)
}

export function voiceProfileInfo(profile?: VoiceProfileId | VoiceGender): VoiceProfileInfo {
  if (profile === 'female') return VOICE_PROFILES[4]
  if (profile && profile !== 'male' && isVoiceProfileId(profile)) {
    return VOICE_PROFILES.find((p) => p.id === profile) ?? VOICE_PROFILES[0]
  }
  return VOICE_PROFILES[0]
}

/** The Soniox voice name for a profile + partner language (no manual override). */
export function voiceProfileFor(lang: PartnerLang, profile: VoiceProfileId = DEFAULT_VOICE_PROFILE): string {
  switch (profile) {
    case 'male-calm':
      return MALE_CALM_TTS_VOICE[lang]
    case 'male-energetic':
      return MALE_ENERGETIC_TTS_VOICE[lang]
    case 'male-deep':
      return MALE_DEEP_TTS_VOICE[lang]
    case 'female':
      return FEMALE_TTS_VOICE[lang]
    case 'male-bright':
    default:
      return MALE_BRIGHT_TTS_VOICE[lang]
  }
}

/**
 * Short sample sentence for 목소리 미리 듣기. It goes through the same Soniox
 * TTS path and cache (key = lang + voice + speed + text), so hearing the same
 * voice again never pays twice.
 */
export const VOICE_PREVIEW_TEXT: Record<PartnerLang, string> = {
  en: 'Hello, nice to meet you.',
  vi: 'Xin chào, rất vui được gặp bạn.',
  ja: 'こんにちは、お会いできてうれしいです。',
  zh: '你好，很高兴认识你。',
  ru: 'Здравствуйте, приятно познакомиться.',
  uk: 'Вітаю, приємно познайомитися.',
  tl: 'Kumusta, ikinagagalak kitang makilala.',
  th: 'สวัสดี ยินดีที่ได้รู้จัก',
  id: 'Halo, senang bertemu dengan Anda.',
  ms: 'Helo, gembira dapat berjumpa dengan anda.',
  es: 'Hola, mucho gusto.',
  fr: 'Bonjour, comment allez-vous ?',
  de: 'Hallo, schön, Sie kennenzulernen.',
  it: 'Ciao, piacere di conoscerti.',
  pt: 'Olá, prazer em conhecer você.',
  ar: 'مرحبًا، كيف حالك؟',
  hi: 'नमस्ते, आपसे मिलकर खुशी हुई।',
  tr: 'Merhaba, tanıştığımıza memnun oldum.',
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
  /** Soniox voice name (고급 설정 manual override); empty → the profile's voice. */
  voice?: string
  /** v0.1.5 voice profile when `voice` is empty. Default male-bright. */
  voiceProfile?: VoiceProfileId
  /** v0.1.4 compatibility: 'female' → female profile, 'male' → default male profile. */
  voiceGender?: VoiceGender
  /** Use the Soniox voice even when the phone has a free system voice (미리 듣기). */
  forceSoniox?: boolean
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

export function ttsVoiceFor(
  lang: PartnerLang,
  voice?: string,
  profile: VoiceProfileId | VoiceGender = DEFAULT_VOICE_PROFILE,
): string {
  const custom = (voice ?? '').trim()
  if (custom) return custom
  const id: VoiceProfileId = profile === 'female' ? 'female' : profile === 'male' ? DEFAULT_VOICE_PROFILE : isVoiceProfileId(profile) ? profile : DEFAULT_VOICE_PROFILE
  return voiceProfileFor(lang, id)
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
  const profile: VoiceProfileId = opts.voiceProfile ?? (opts.voiceGender === 'female' ? 'female' : DEFAULT_VOICE_PROFILE)
  const voice = ttsVoiceFor(lang, opts.voice, profile)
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
  if (!opts.forceSoniox && systemUsable && (await speakSystem(clean, lang, rate))) return { ok: true, via: 'system' }

  const apiKey = (opts.apiKey ?? '').trim()
  if (apiKey) return playSoniox(clean, lang, rate, apiKey, opts)

  return {
    ok: false,
    message: systemUsable
      ? '휴대폰 음성으로 읽지 못했습니다. 설정에서 Soniox API 키를 넣으면 Soniox 음성으로 읽어줍니다.'
      : '이 화면에는 음성 읽기가 없습니다. 설정의 Soniox API 키를 넣으면 Soniox 음성으로 읽어줍니다.',
  }
}
