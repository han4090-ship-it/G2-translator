import { isPartnerLang, type PartnerLang } from './languages'
import { DEFAULT_GEMINI_MODEL } from './gemini'
import type { VoiceGender } from './speech'

export const DEFAULT_SONIOX_MODEL = 'stt-rt-v6'
export { DEFAULT_GEMINI_MODEL }

export type MicSource = 'glasses' | 'phone' | 'browser'

export interface Settings {
  /** The other person's language (Soniox language_b; Korean is always language_a). */
  partnerLang: PartnerLang
  /** Soniox API key. Stored only in this device's app storage. */
  apiKey: string
  /** Optional free Google Gemini API key, used only to write 한글 발음 lines. */
  geminiKey: string
  geminiModel: string
  /** Show my speech (foreign translation + ▶ 한글 발음) on the glasses lens too. */
  showMine: boolean
  /**
   * 듣기 자동 감지: while listening, translate every language the partner speaks
   * (English, the local language, …) into Korean. Tapping to speak always
   * translates my Korean into `partnerLang`.
   */
  autoDetectListen: boolean
  /** Read my foreign translation aloud automatically on the phone. */
  autoSpeak: boolean
  speechRate: number
  /** 읽어주기 목소리 성별 (Soniox TTS). Default: 남자 목소리. */
  voiceGender: VoiceGender
  /** Soniox TTS voice name; empty → the language's voice for `voiceGender`. */
  ttsVoice: string
  micSource: MicSource
  model: string
}

export const SETTINGS_KEY = 'g2-translator.settings.v1'

export const DEFAULT_SETTINGS: Settings = {
  partnerLang: 'en',
  apiKey: '',
  geminiKey: '',
  geminiModel: DEFAULT_GEMINI_MODEL,
  showMine: true,
  autoDetectListen: true,
  autoSpeak: false,
  speechRate: 0.9,
  voiceGender: 'male',
  ttsVoice: '',
  micSource: 'glasses',
  model: DEFAULT_SONIOX_MODEL,
}

export function parseSettings(raw: string | null | undefined): Settings {
  if (!raw) return { ...DEFAULT_SETTINGS }
  try {
    const obj = JSON.parse(raw) as Partial<Settings>
    const s: Settings = { ...DEFAULT_SETTINGS, ...obj }
    if (!isPartnerLang(s.partnerLang)) s.partnerLang = DEFAULT_SETTINGS.partnerLang
    if (!['glasses', 'phone', 'browser'].includes(s.micSource)) s.micSource = DEFAULT_SETTINGS.micSource
    s.apiKey = typeof s.apiKey === 'string' ? s.apiKey.trim() : ''
    s.geminiKey = typeof s.geminiKey === 'string' ? s.geminiKey.trim() : ''
    if (typeof s.geminiModel !== 'string' || !s.geminiModel.trim()) s.geminiModel = DEFAULT_GEMINI_MODEL
    if (typeof s.model !== 'string' || !s.model.trim()) s.model = DEFAULT_SONIOX_MODEL
    s.showMine = !!s.showMine
    if (typeof s.autoDetectListen !== 'boolean') s.autoDetectListen = DEFAULT_SETTINGS.autoDetectListen
    s.autoSpeak = !!s.autoSpeak
    if (s.voiceGender !== 'male' && s.voiceGender !== 'female') s.voiceGender = DEFAULT_SETTINGS.voiceGender
    s.ttsVoice = typeof s.ttsVoice === 'string' ? s.ttsVoice.trim() : ''
    if (typeof s.speechRate !== 'number' || !(s.speechRate >= 0.5 && s.speechRate <= 1.5)) {
      s.speechRate = DEFAULT_SETTINGS.speechRate
    }
    return s
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}
