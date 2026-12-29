// Phone screen (Even app WebView):
//   status + mode button, the "show to the other person" card, the conversation
//   log, settings and the lens preview.

import { languageInfo, type PartnerLang } from './languages'
import { buildBlocks, type LensBlock, type LensMode } from './lens'
import type { PronResult } from './pronounce'
import type { MicSource, Settings } from './settings'
import {
  hasVoiceFor,
  speechAvailable,
  ttsVoiceFor,
  voiceProfileInfo,
  type VoiceProfileId,
} from './speech'
import type { TranscriptView } from './transcript'

export type StatusKind = 'idle' | 'connecting' | 'live' | 'paused' | 'error'

export interface UiHandlers {
  onSave: (s: Settings) => void
  onTogglePause: () => void
  onToggleMode: () => void
  onClear: () => void
  onSpeak: (text: string) => void
  /** 목소리 선택을 바꿨을 때 즉시 반영(설정 저장). 스트림은 다시 연결하지 않음. */
  onVoiceChange?: (profile: VoiceProfileId) => void
  /** 목소리 미리 듣기: 고른 목소리로 짧은 문장을 읽어 줌 (Soniox 캐시). */
  onPreviewVoice?: (profile: VoiceProfileId, manualVoice: string) => void
}

export interface UiContext {
  lang: PartnerLang
  /** Pronunciation for one of my blocks; null while it is not ready yet. */
  pronFor: (b: LensBlock) => PronResult | null
}

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T

let handlers: UiHandlers
let current: Settings
let latestMeText = ''
let latestMePron = ''

export function mountUi(settings: Settings, isReal: boolean, h: UiHandlers): void {
  handlers = h
  current = settings

  const micSel = $<HTMLSelectElement>('#set-mic')
  if (!isReal) {
    micSel.innerHTML = '<option value="browser">이 컴퓨터의 마이크 (미리보기)</option>'
    $('#preview-note').hidden = false
    $<HTMLDetailsElement>('#lens-box').open = true
  }
  fillSettings(settings, isReal)
  setMode('listen')

  $('#pause-btn').addEventListener('click', () => handlers.onTogglePause())
  $('#mode-btn').addEventListener('click', () => handlers.onToggleMode())
  $('#clear-btn').addEventListener('click', () => handlers.onClear())
  $('#speak-btn').addEventListener('click', () => handlers.onSpeak(latestMeText))
  $('#big-btn').addEventListener('click', () => openBig())
  $('#big-view').addEventListener('click', () => ($('#big-view').hidden = true))
  document.querySelectorAll<HTMLButtonElement>('.key-toggle').forEach((btn) =>
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.for ?? '') as HTMLInputElement
      input.type = input.type === 'password' ? 'text' : 'password'
    }),
  )
  $('#settings-form').addEventListener('submit', (e) => {
    e.preventDefault()
    const next: Settings = {
      ...current,
      partnerLang: $<HTMLSelectElement>('#set-lang').value as PartnerLang,
      apiKey: $<HTMLInputElement>('#set-key').value.trim(),
      geminiKey: $<HTMLInputElement>('#set-gkey').value.trim(),
      geminiModel: $<HTMLInputElement>('#set-gmodel').value.trim() || current.geminiModel,
      showMine: $<HTMLInputElement>('#set-mine').checked,
      autoDetectListen: $<HTMLInputElement>('#set-auto').checked,
      autoSpeak: $<HTMLInputElement>('#set-speak').checked,
      speechRate: Number($<HTMLInputElement>('#set-rate').value) || current.speechRate,
      voiceProfile: $<HTMLSelectElement>('#set-profile').value as VoiceProfileId,
      ttsVoice: $<HTMLInputElement>('#set-voice').value.trim(),
      silenceGate: $<HTMLInputElement>('#set-vad').checked,
      micSource: micSel.value as MicSource,
      model: $<HTMLInputElement>('#set-model').value.trim() || current.model,
    }
    current = next
    updateTtsNote(next)
    updateVoiceHint(next)
    handlers.onSave(next)
    flash('#save-note', '저장했습니다. 다시 연결합니다.')
  })
  $<HTMLSelectElement>('#set-lang').addEventListener('change', () => {
    const lang = $<HTMLSelectElement>('#set-lang').value as PartnerLang
    updateTtsNote({ ...current, partnerLang: lang })
    updateVoiceHint({ ...current, partnerLang: lang })
  })
  $<HTMLSelectElement>('#set-profile').addEventListener('change', () => {
    const profile = $<HTMLSelectElement>('#set-profile').value as VoiceProfileId
    const next: Settings = { ...current, voiceProfile: profile }
    current = next
    updateTtsNote(next)
    updateVoiceHint(next)
    handlers.onVoiceChange?.(profile)
  })
  $('#preview-voice-btn').addEventListener('click', () => {
    handlers.onPreviewVoice?.($<HTMLSelectElement>('#set-profile').value as VoiceProfileId, $<HTMLInputElement>('#set-voice').value.trim())
  })
  $<HTMLInputElement>('#set-voice').addEventListener('input', () => {
    updateVoiceHint({ ...current, ttsVoice: $<HTMLInputElement>('#set-voice').value.trim() })
  })
  if (speechAvailable()) {
    window.speechSynthesis.addEventListener?.('voiceschanged', () => {
      updateTtsNote({ ...current, partnerLang: $<HTMLSelectElement>('#set-lang').value as PartnerLang })
    })
  }
  updateTtsNote(settings)
  updateVoiceHint(settings)
  if (!settings.apiKey) $<HTMLDetailsElement>('#settings-box').open = true
}

function voiceLabel(s: Settings): string {
  const name = ttsVoiceFor(s.partnerLang, s.ttsVoice, s.voiceProfile)
  if (s.ttsVoice.trim()) return `직접 지정 ${name}`
  return `${voiceProfileInfo(s.voiceProfile).label} · ${name}`
}

/** Shows which Soniox voice the chosen profile/language actually uses. */
function updateVoiceHint(s: Settings): void {
  const el = $('#voice-hint')
  if (!el) return
  const info = voiceProfileInfo(s.voiceProfile)
  const voice = ttsVoiceFor(s.partnerLang, s.ttsVoice, s.voiceProfile)
  const lang = languageInfo(s.partnerLang).koreanName
  el.textContent = s.ttsVoice.trim()
    ? `고급 설정에서 직접 지정한 Soniox 음성: ${voice} (${lang})`
    : `${lang} → Soniox 음성 ${voice} · ${info.summary}`
}

/**
 * Says which voice reads my translation: the phone's own (free) or Soniox
 * (paid, about $0.70 per generated hour). The Even app's Android WebView has
 * no speechSynthesis, so there the Soniox voice is the path that sounds.
 */
function updateTtsNote(s: Settings): void {
  const note = $('#tts-note')
  if (!note) return
  if (speechAvailable() && hasVoiceFor(s.partnerLang)) {
    note.textContent = '휴대폰에 설치된 음성으로 읽어줍니다 (무료).'
    return
  }
  if (!speechAvailable()) {
    note.textContent = s.apiKey
      ? `이 화면에는 휴대폰 내장 음성이 없어 Soniox 음성(${voiceLabel(s)})으로 읽어줍니다. 생성한 음성 기준 약 $0.70/시간이 본인 Soniox 계정에 청구됩니다.`
      : '이 화면에는 휴대폰 내장 음성이 없습니다. 설정의 Soniox API 키를 넣으면 Soniox 음성으로 읽어줍니다.'
    return
  }
  note.textContent = s.apiKey
    ? `${languageInfo(s.partnerLang).koreanName} 내장 음성이 없어 Soniox 음성(${voiceLabel(s)})으로 읽어줍니다. 생성한 음성 기준 약 $0.70/시간이 본인 Soniox 계정에 청구됩니다.`
    : `${languageInfo(s.partnerLang).koreanName} 음성이 휴대폰에 설치되어 있지 않습니다. 설정의 Soniox API 키를 넣으면 Soniox 음성으로 읽어줍니다.`
}

export function fillSettings(s: Settings, isReal: boolean): void {
  $<HTMLSelectElement>('#set-lang').value = s.partnerLang
  $<HTMLInputElement>('#set-key').value = s.apiKey
  $<HTMLInputElement>('#set-gkey').value = s.geminiKey
  $<HTMLInputElement>('#set-gmodel').value = s.geminiModel
  $<HTMLInputElement>('#set-model').value = s.model
  $<HTMLInputElement>('#set-mine').checked = s.showMine
  $<HTMLInputElement>('#set-auto').checked = s.autoDetectListen
  $<HTMLInputElement>('#set-speak').checked = s.autoSpeak
  $<HTMLInputElement>('#set-rate').value = String(s.speechRate)
  $<HTMLSelectElement>('#set-profile').value = s.voiceProfile
  $<HTMLInputElement>('#set-voice').value = s.ttsVoice
  $<HTMLInputElement>('#set-vad').checked = s.silenceGate
  $<HTMLSelectElement>('#set-mic').value = isReal ? (s.micSource === 'phone' ? 'phone' : 'glasses') : 'browser'
}

function flash(sel: string, text: string): void {
  const el = $(sel)
  el.textContent = text
  setTimeout(() => {
    if (el.textContent === text) el.textContent = ''
  }, 3000)
}

export function setStatus(kind: StatusKind, text: string): void {
  const chip = $('#status')
  chip.dataset.kind = kind
  chip.textContent = text
}

export function setPaused(paused: boolean): void {
  $('#pause-btn').textContent = paused ? '다시 시작' : '일시정지'
}

export function setMode(mode: LensMode): void {
  const btn = $('#mode-btn')
  if (!btn) return
  if (mode === 'speak') {
    btn.textContent = '■ 말하기 끝 (듣기로 돌아가기)'
    btn.classList.remove('listen')
    btn.classList.add('speak')
  } else {
    btn.textContent = '듣는 중 · 탭하면 말하기'
    btn.classList.remove('speak')
    btn.classList.add('listen')
  }
}

export function showPronNote(text: string): void {
  const el = $('#pron-note')
  if (!el) return
  el.textContent = text
  el.hidden = false
  setTimeout(() => {
    if (el.textContent === text) el.hidden = true
  }, 6000)
}

function openBig(): void {
  if (!latestMeText) return
  $('#big-text').textContent = latestMeText
  const pron = $('#big-pron')
  pron.textContent = latestMePron ? `▶ ${latestMePron}` : ''
  pron.hidden = !latestMePron
  $('#big-view').hidden = false
}

function pronLabel(pron: PronResult | null): string {
  if (!pron) return '▶ …'
  if (pron.value) return `▶ ${pron.value}`
  return pron.loading ? '▶ …' : '▶ (한글 발음 없음)'
}

function sourceLabel(pron: PronResult | null): string {
  if (!pron) return ''
  if (pron.loading && pron.source !== 'gemini') return '한글 발음 만드는 중…'
  if (pron.source === 'gemini') return '한글 발음: Gemini'
  if (pron.source === 'local') return '한글 발음: 기본 규칙 (Gemini 키를 넣으면 더 자연스러워집니다)'
  if (pron.loading) return '한글 발음 만드는 중…'
  return ''
}

function bubble(b: LensBlock, ctx: UiContext): HTMLElement {
  const info = languageInfo(ctx.lang)
  const el = document.createElement('div')
  el.className = `bubble ${b.speaker === 'other' ? 'them' : 'me'}${b.pending ? ' pending' : ''}`
  const who = document.createElement('div')
  who.className = 'who'
  const main = document.createElement('div')
  main.className = 'main'
  const sub = document.createElement('div')
  sub.className = 'sub'

  if (b.speaker === 'other') {
    who.textContent = `상대 (${info.nativeName})`
    main.textContent = b.translation.trim() || '…'
    sub.textContent = b.original.trim()
    if (sub.textContent) sub.lang = info.code
    el.append(who, main)
    if (sub.textContent) el.append(sub)
    return el
  }

  who.textContent = '나 (한국어)'
  const foreign = b.translation.trim()
  if (foreign) {
    main.textContent = foreign
    main.lang = info.code
    const pron = document.createElement('div')
    pron.className = 'pron-line'
    pron.textContent = pronLabel(ctx.pronFor(b))
    el.append(who, main, pron)
  } else {
    main.textContent = b.original.trim() || '…'
    el.append(who, main)
  }
  sub.textContent = b.original.trim()
  if (sub.textContent && foreign) el.append(sub)
  return el
}

export function renderConversation(view: TranscriptView, ctx: UiContext): void {
  const log = $('#log')
  const nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 80
  const blocks = buildBlocks(view)

  const frag = document.createDocumentFragment()
  for (const b of blocks.slice(-60)) frag.append(bubble(b, ctx))
  if (!frag.childNodes.length) {
    const empty = document.createElement('p')
    empty.className = 'empty'
    empty.textContent = '한 번 탭하고 상대에게 말하거나, 상대의 말을 들으면 여기에 대화가 쌓입니다.'
    frag.append(empty)
  }
  log.replaceChildren(frag)
  if (nearBottom) log.scrollTop = log.scrollHeight

  // "Show to the other person" card: my latest translated sentence.
  const info = languageInfo(ctx.lang)
  let latest: LensBlock | undefined
  for (let i = blocks.length - 1; i >= 0; i--) {
    if (blocks[i].speaker === 'me' && blocks[i].translation.trim()) {
      latest = blocks[i]
      break
    }
  }
  const foreign = latest?.translation.trim() ?? ''
  const showForeign = $('#show-foreign')
  showForeign.textContent = foreign || info.cardPlaceholder
  showForeign.classList.toggle('placeholder', !foreign)
  showForeign.lang = info.code

  const pron = latest ? ctx.pronFor(latest) : null
  const showPron = $('#show-pron')
  showPron.hidden = !foreign
  showPron.textContent = foreign ? pronLabel(pron) : ''
  $('#show-ko').textContent = latest?.original.trim() ?? ''
  $('#pron-source').textContent = foreign ? sourceLabel(pron) : ''
  const speakBtn = $<HTMLButtonElement>('#speak-btn')
  const bigBtn = $<HTMLButtonElement>('#big-btn')
  speakBtn.disabled = !foreign
  bigBtn.disabled = !foreign

  latestMeText = foreign
  latestMePron = pron?.value ?? ''
  if (!$('#big-view').hidden && foreign) {
    $('#big-text').textContent = foreign
    $('#big-pron').textContent = latestMePron ? `▶ ${latestMePron}` : ''
  }
}
