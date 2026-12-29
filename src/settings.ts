import { isPartnerLang, type PartnerLang } from './languages'
import { DEFAULT_GEMINI_MODEL } from './gemini'
import { DEFAULT_VOICE_PROFILE, isVoiceProfileId, type VoiceProfileId } from './speech'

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
  /** 읽어주기 목소리 (Soniox TTS). Default: 남자 1 (젊고 밝음). */
  voiceProfile: VoiceProfileId
  /** Soniox TTS voice name; empty → the language's voice for `voiceProfile`. */
  ttsVoice: string
  /** 무음 자동 차단 (VAD): hold silence back from Soniox to save credit. Default ON. */
  silenceGate: boolean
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
  voiceProfile: DEFAULT_VOICE_PROFILE,
  ttsVoice: '',
  silenceGate: true,
  micSource: 'glasses',
  model: DEFAULT_SONIOX_MODEL,
}

export function parseSettings(raw: string | null | undefined): Settings {
  if (!raw) return { ...DEFAULT_SETTINGS }
  try {
    // Old (v0.1.4) saved settings carry `voiceGender: 'male' | 'female'` instead
    // of `voiceProfile`; read it once for migration, then drop it.
    const obj = JSON.parse(raw) as Partial<Settings> & { voiceGender?: unknown }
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
    if (!isVoiceProfileId(obj.voiceProfile)) {
      // v0.1.4 여자 목소리 stays female; 남자/미설정 → new young default.
      s.voiceProfile = obj.voiceGender === 'female' ? 'female' : DEFAULT_VOICE_PROFILE
    } else {
      s.voiceProfile = obj.voiceProfile
    }
    delete (s as unknown as { voiceGender?: unknown }).voiceGender
    s.ttsVoice = typeof s.ttsVoice === 'string' ? s.ttsVoice.trim() : ''
    if (typeof s.silenceGate !== 'boolean') s.silenceGate = DEFAULT_SETTINGS.silenceGate
    if (typeof s.speechRate !== 'number' || !(s.speechRate >= 0.5 && s.speechRate <= 1.5)) {
      s.speechRate = DEFAULT_SETTINGS.speechRate
    }
    return s
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}
