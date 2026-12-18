// Reads my foreign translation aloud on the phone speaker with the system
// TTS voice. Availability depends on the phone: the matching voice data must
// be installed (Android: Google TTS / Settings, iOS: Spoken Content).

import { languageInfo, type PartnerLang } from './languages'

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

export function speakForeign(text: string, lang: PartnerLang, rate = 0.9): boolean {
  if (!speechAvailable() || !text.trim()) return false
  const synth = window.speechSynthesis
  synth.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = languageInfo(lang).ttsLang
  u.rate = rate
  const voice = voiceFor(lang)
  if (voice) u.voice = voice
  synth.speak(u)
  return true
}

export function stopSpeaking(): void {
  if (speechAvailable()) window.speechSynthesis.cancel()
}
