// G2 양방향 통역 — entry point.
// Wires the Even Hub glasses (or the browser preview), the phone UI, the Soniox
// two_way translation stream, and the ▶ 한글 발음 lines.

import { getTextWidth } from '@evenrealities/pretext'
import './styles.css'
import { bodyGeometry, connectGlasses } from './glasses'
import { languageInfo } from './languages'
import { renderLens, type LensBlock, type LensMode } from './lens'
import { Pronouncer, type PronResult } from './pronounce'
import { SETTINGS_KEY, parseSettings, type Settings } from './settings'
import { startTranslationStream, type StreamStatus, type TranslationStream } from './soniox'
import { speakForeign, stopSpeaking } from './speech'
import { Transcript, type TranscriptView, type Utterance } from './transcript'
import { mountUi, renderConversation, setMode, setPaused, setStatus as setPhoneStatus, showPronNote } from './ui'

const RENDER_INTERVAL_MS = 150
const PRON_SETTLE_MS = 700
const AUTO_END_MS = 2000
const PRON_MAX_WAIT_MS = 5000
const AUTO_SPEAK_SETTLE_MS = 900

const LENS_HEARING = '듣는 중 · 탭: 말하기'
const LENS_SPEAK = '● 말하세요 · 탭: 끝'
const AUTO_LISTEN_HINT = '상대 말을 언어 구분 없이 한국어로 번역합니다…'

const glasses = await connectGlasses()
let settings: Settings = parseSettings(await glasses.getItem(SETTINGS_KEY))

const transcript = new Transcript(settings.partnerLang)
const geo = bodyGeometry()

let stream: TranslationStream | null = null
let paused = false
let micOn = false
let shuttingDown = false
let liveState: 'idle' | 'connecting' | 'live' | 'paused' | 'error' = 'idle'
let mode: LensMode = 'listen'
let speakSessionStartId = 0

let lensStatus = ''
let lensBody = ''

let speakTimer: ReturnType<typeof setTimeout> | null = null
let settleTimer: ReturnType<typeof setTimeout> | null = null
let renderTimer: ReturnType<typeof setTimeout> | null = null
let renderQueued = false

/** When each finished "me" translation was last seen, so we wait for it to settle. */
const meSettle = new Map<number, { text: string; at: number }>()

const pronouncer = new Pronouncer({
  onUpdate: () => scheduleRender(),
  onGeminiError: (msg) => showPronNote(msg),
})
pronouncer.configure(settings.geminiKey, settings.geminiModel)

// ── Lens ────────────────────────────────────────────────────────────────────

async function showLensStatus(text: string): Promise<void> {
  if (text === lensStatus) return
  lensStatus = text
  await glasses.setStatus(text)
}

// ── Pronunciation ───────────────────────────────────────────────────────────

function pronForBlock(b: LensBlock): PronResult | null {
  if (b.speaker !== 'me') return null
  const text = b.translation.trim()
  if (!text || b.pending || !b.ended) return null
  const settled = meSettle.get(b.id)
  if (!settled || settled.text !== text) return null
  if (Date.now() - settled.at < PRON_SETTLE_MS) return null
  return pronouncer.get(settings.partnerLang, text)
}

function syncMeSettle(view: TranscriptView): void {
  for (const u of view.utterances) {
    if (u.speaker !== 'me') continue
    const text = u.translation.trim()
    if (!u.ended || !text) continue
    const cur = meSettle.get(u.id)
    if (!cur || cur.text !== text) {
      meSettle.set(u.id, { text, at: Date.now() })
      if (settleTimer) clearTimeout(settleTimer)
      settleTimer = setTimeout(() => {
        settleTimer = null
        scheduleRender()
      }, PRON_SETTLE_MS + 40)
    }
  }
}

// ── Auto speak: read my finished sentence aloud in the partner language ─────

let spokenId = 0
let autoSpeakTimer: ReturnType<typeof setTimeout> | null = null
let autoSpeakCandidate = { id: 0, text: '' }

function maybeAutoSpeak(view: TranscriptView): void {
  if (!settings.autoSpeak) return
  let found: Utterance | undefined
  for (let i = view.utterances.length - 1; i >= 0; i--) {
    const u = view.utterances[i]
    if (u.speaker === 'me' && u.ended && u.translation.trim()) {
      found = u
      break
    }
  }
  if (!found || found.id <= spokenId) return
  const target = found
  const text = target.translation.trim()
  const settled = meSettle.get(target.id)
  if (!settled || settled.text !== text || Date.now() - settled.at < PRON_SETTLE_MS) return
  if (autoSpeakCandidate.id === target.id && autoSpeakCandidate.text === text) return
  autoSpeakCandidate = { id: target.id, text }
  if (autoSpeakTimer) clearTimeout(autoSpeakTimer)
  autoSpeakTimer = setTimeout(() => {
    spokenId = target.id
    speakForeign(text, settings.partnerLang, settings.speechRate)
  }, AUTO_SPEAK_SETTLE_MS)
}

// ── Render (debounced ~150 ms; BLE text writes are slow) ────────────────────

function scheduleRender(): void {
  renderQueued = true
  if (renderTimer) return
  renderTimer = setTimeout(async () => {
    renderTimer = null
    if (!renderQueued) return
    renderQueued = false
    await doRender()
  }, RENDER_INTERVAL_MS)
}

function buildLensBody(view: TranscriptView): string {
  const info = languageInfo(settings.partnerLang)
  const listenHint = settings.autoDetectListen ? AUTO_LISTEN_HINT : info.listenHint
  const placeholder = mode === 'speak' ? '한국어로 말하세요…' : listenHint
  const body = renderLens(view, {
    maxWidth: geo.maxWidth,
    maxLines: geo.maxLines,
    showMine: settings.showMine,
    partnerLang: settings.partnerLang,
    mode,
    meMinId: mode === 'speak' ? speakSessionStartId : undefined,
    measure: getTextWidth,
    pronunciationOf: (b) => pronForBlock(b)?.value,
    placeholder,
  })
  return body || placeholder
}

async function doRender(): Promise<void> {
  const view = transcript.view()
  syncMeSettle(view)
  renderConversation(view, { lang: settings.partnerLang, pronFor: pronForBlock })
  const body = buildLensBody(view)
  if (body !== lensBody) {
    lensBody = body
    await glasses.setBody(body)
  }
  maybeAutoSpeak(view)
}

// ── 듣기 ⇄ 말하기 mode ──────────────────────────────────────────────────────

function clearSpeakTimer(): void {
  if (speakTimer) {
    clearTimeout(speakTimer)
    speakTimer = null
  }
}

function lastMeInSession(view: TranscriptView): Utterance | undefined {
  for (let i = view.utterances.length - 1; i >= 0; i--) {
    const u = view.utterances[i]
    if (u.id < speakSessionStartId) break
    if (u.speaker === 'me') return u
  }
  return undefined
}

function refreshLiveUi(): void {
  if (paused) return
  const info = languageInfo(settings.partnerLang)
  if (mode === 'speak') {
    setPhoneStatus('live', '말하세요 · 탭: 끝')
    void showLensStatus(LENS_SPEAK)
  } else {
    const listenLabel = settings.autoDetectListen
      ? `듣는 중 · 모든 언어 → 한국어 (말할 땐 ${info.koreanName})`
      : `듣는 중 · ${info.koreanName} ⇄ 한국어`
    setPhoneStatus('live', listenLabel)
    void showLensStatus(LENS_HEARING)
  }
}

/** 듣기(auto: 모든 언어 → 한국어) ⇄ 말하기(내 말 → 선택한 상대 언어) 전환. */
function switchPhase(phase: 'listen' | 'speak'): void {
  stream?.setMode(phase)
}

function enterSpeak(): void {
  if (paused || liveState !== 'live') return
  mode = 'speak'
  speakSessionStartId = transcript.peekNextId()
  clearSpeakTimer()
  setMode('speak')
  refreshLiveUi()
  switchPhase('speak')
  scheduleRender()
}

function exitSpeak(): void {
  mode = 'listen'
  clearSpeakTimer()
  setMode('listen')
  refreshLiveUi()
  switchPhase('listen')
  scheduleRender()
}

function toggleMode(): void {
  if (shuttingDown) return
  if (paused) {
    void resume()
    return
  }
  if (!stream) {
    void start()
    return
  }
  if (liveState !== 'live') return
  if (mode === 'listen') enterSpeak()
  else exitSpeak()
}

/** In 말하기 mode: after my sentence ends (and its pronunciation is ready), go back to 듣기. */
function onTranscriptChanged(view: TranscriptView): void {
  if (mode !== 'speak' || paused || liveState !== 'live') return
  // The partner started talking: the conversation is theirs again, so listen.
  const interimOther =
    view.interim.speaker === 'other' && (view.interim.original.trim() !== '' || view.interim.translation.trim() !== '')
  if (interimOther) {
    exitSpeak()
    return
  }
  clearSpeakTimer()
  const interimMe =
    view.interim.speaker === 'me' && (view.interim.original.trim() !== '' || view.interim.translation.trim() !== '')
  if (interimMe) return
  const me = lastMeInSession(view)
  if (!me || !me.ended || !me.translation.trim()) return

  const startedAt = Date.now()
  const tryEnd = () => {
    speakTimer = null
    if (mode !== 'speak' || paused || liveState !== 'live') return
    const cur = lastMeInSession(transcript.view())
    if (!cur || !cur.ended || !cur.translation.trim()) return
    const now = Date.now()
    const settled = meSettle.get(cur.id)
    if (!settled || settled.text !== cur.translation.trim() || now - settled.at < PRON_SETTLE_MS) {
      if (now - startedAt < PRON_SETTLE_MS + 1500) {
        speakTimer = setTimeout(tryEnd, 200)
        return
      }
    }
    const pron = pronForBlock({
      id: cur.id,
      speaker: 'me',
      original: cur.original,
      translation: cur.translation,
      ended: true,
      pending: false,
    })
    if (settings.geminiKey && (!pron || pron.loading) && now - startedAt < PRON_MAX_WAIT_MS) {
      speakTimer = setTimeout(tryEnd, 250)
      return
    }
    exitSpeak()
  }
  speakTimer = setTimeout(tryEnd, AUTO_END_MS)
}

// ── Soniox stream & microphone ──────────────────────────────────────────────

function stopStream(): void {
  // Drop the reference first so late callbacks from the old socket are ignored.
  const old = stream
  stream = null
  old?.close()
}

async function startMic(): Promise<boolean> {
  micOn = await glasses.startMic(settings.micSource)
  if (!micOn) {
    const which = settings.micSource === 'phone' ? '휴대폰' : glasses.isReal ? '안경' : '이 컴퓨터의'
    setPhoneStatus('error', `${which} 마이크를 켜지 못했습니다. 권한과 연결 상태를 확인하세요.`)
    void showLensStatus('마이크를 켜지 못했습니다')
  }
  return micOn
}

async function stopMic(): Promise<void> {
  if (!micOn) return
  micOn = false
  await glasses.stopMic()
}

function onStreamStatus(status: StreamStatus, detail?: string): void {
  switch (status) {
    case 'connecting':
      liveState = 'connecting'
      setPhoneStatus('connecting', '연결 중…')
      void showLensStatus('연결 중…')
      break
    case 'reconnecting':
      liveState = 'connecting'
      setPhoneStatus('connecting', '다시 연결 중…')
      void showLensStatus('다시 연결 중…')
      break
    case 'switching':
      // 듣기 ⇄ 말하기 전환은 소켓을 다시 여는 짧은 순간이다. 화면은 그대로 두고
      // 그 사이 들어온 마이크 소리는 버퍼에 쌓였다가 새 세션이 열리면 전송된다.
      liveState = 'live'
      if (!paused) refreshLiveUi()
      break
    case 'live':
      liveState = 'live'
      if (!paused) refreshLiveUi()
      break
    case 'error':
      liveState = 'error'
      setPhoneStatus('error', detail ?? '오류')
      void showLensStatus('오류 · 휴대폰 화면 확인')
      break
    case 'closed':
      liveState = 'idle'
      setPhoneStatus('idle', '멈춤')
      void showLensStatus('멈춤')
      break
  }
}

async function start(): Promise<void> {
  stopStream()
  clearSpeakTimer()
  stopSpeaking()
  paused = false
  setPaused(false)
  mode = 'listen'
  setMode('listen')

  if (!settings.apiKey.trim()) {
    liveState = 'error'
    setPhoneStatus('error', 'Soniox API 키를 입력하세요 (아래 설정).')
    await showLensStatus('휴대폰에서 API 키를 입력하세요')
    return
  }

  liveState = 'connecting'
  setPhoneStatus('connecting', '연결 중…')
  await showLensStatus('연결 중…')
  const holder: { ref: TranslationStream | null } = { ref: null }
  const next = startTranslationStream(
    {
      apiKey: settings.apiKey.trim(),
      partnerLang: settings.partnerLang,
      model: settings.model,
      autoDetect: settings.autoDetectListen,
      phase: 'listen',
    },
    {
      onTokens: (tokens) => {
        if (holder.ref !== stream) return
        if (transcript.apply(tokens)) {
          scheduleRender()
          onTranscriptChanged(transcript.view())
        }
      },
      onStatus: (status, detail) => {
        if (holder.ref !== stream) return
        onStreamStatus(status, detail)
      },
      onRestart: () => {
        if (holder.ref !== stream) return
        transcript.closeOpen()
        scheduleRender()
      },
    },
  )
  holder.ref = next
  stream = next
  if (!micOn) await startMic()
}

async function pause(): Promise<void> {
  paused = true
  clearSpeakTimer()
  stopSpeaking()
  stopStream()
  await stopMic()
  liveState = 'paused'
  setPaused(true)
  setPhoneStatus('paused', '일시정지됨 · 탭이나 버튼으로 다시 시작')
  await showLensStatus('일시정지 · 탭: 다시 시작')
}

async function resume(): Promise<void> {
  await start()
}

function togglePause(): void {
  if (shuttingDown) return
  if (paused) void resume()
  else if (!stream) void start()
  else void pause()
}

async function shutdown(): Promise<void> {
  shuttingDown = true
  clearSpeakTimer()
  stopSpeaking()
  stopStream()
  await stopMic()
  await glasses.exit()
}

function cleanup(): void {
  shuttingDown = true
  clearSpeakTimer()
  stopSpeaking()
  stopStream()
  void stopMic()
}

async function handleForegroundEnter(): Promise<void> {
  if (shuttingDown || paused) return
  if (!settings.apiKey.trim()) return
  if (!stream || liveState === 'idle' || liveState === 'error') {
    await start()
    return
  }
  // The host may have interrupted capture while backgrounded: ask again.
  micOn = await glasses.startMic(settings.micSource)
  scheduleRender()
}

// ── Wiring ──────────────────────────────────────────────────────────────────

glasses.onAudio((pcm) => stream?.sendPcm(pcm))
glasses.onInput((input) => {
  if (input === 'tap') toggleMode()
  else if (input === 'doubleTap') void shutdown()
  else if (input === 'foregroundEnter') void handleForegroundEnter()
  else if (input === 'exit') cleanup()
})

mountUi(settings, glasses.isReal, {
  onSave: async (next) => {
    const prevLang = settings.partnerLang
    const prevGemini = `${settings.geminiKey}\u0000${settings.geminiModel}`
    settings = next
    try {
      await glasses.setItem(SETTINGS_KEY, JSON.stringify(next))
    } catch (err) {
      console.warn('[settings] save failed', err)
    }
    pronouncer.configure(settings.geminiKey, settings.geminiModel)
    if (next.partnerLang !== prevLang) {
      transcript.setPartnerLang(next.partnerLang)
      transcript.clear()
    }
    if (`${next.geminiKey}\u0000${next.geminiModel}` !== prevGemini) meSettle.clear()
    lensBody = ''
    lensStatus = ''
    await stopMic()
    scheduleRender()
    await start()
  },
  onTogglePause: () => togglePause(),
  onToggleMode: () => toggleMode(),
  onClear: () => {
    transcript.clear()
    meSettle.clear()
    scheduleRender()
  },
  onSpeak: (text) => {
    if (!speakForeign(text, settings.partnerLang, settings.speechRate)) {
      setPhoneStatus('error', '음성 읽기를 쓸 수 없습니다.')
    }
  },
})

// The glasses page must exist before the glasses mic can be opened.
const created = await glasses.createPage(LENS_HEARING, languageInfo(settings.partnerLang).listenHint)
if (!created) setPhoneStatus('error', '안경 화면을 만들지 못했습니다. 안경 연결을 확인하세요.')
scheduleRender()
await start()
