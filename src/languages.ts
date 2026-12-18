// Partner languages the app can translate between Korean and.
// Soniox two_way uses language_a = 'ko', language_b = one of these codes.
//
// Every code here was accepted by a live Soniox `two_way` session with
// language_a 'ko' (probe 2026-12-18, see scripts/soniox-smoke.mjs), and by the
// TTS REST endpoint (scripts/tts-smoke.mjs). Order = the picker order: the
// languages this wearer uses most (work + travel) come first.

export type PartnerLang =
  | 'en'
  | 'vi'
  | 'ja'
  | 'zh'
  | 'ru'
  | 'uk'
  | 'tl'
  | 'th'
  | 'id'
  | 'ms'
  | 'es'
  | 'fr'
  | 'de'
  | 'it'
  | 'pt'
  | 'ar'
  | 'hi'
  | 'tr'

export interface LanguageInfo {
  code: PartnerLang
  /** Korean name, e.g. 영어 */
  koreanName: string
  /** Endonym shown in the picker, e.g. Tiếng Việt */
  nativeName: string
  /** Short Latin code for compact labels, e.g. EN */
  shortLabel: string
  /** BCP 47 tag used for SpeechSynthesis read-aloud */
  ttsLang: string
  /** Placeholder for the "show to the other person" card */
  cardPlaceholder: string
  /** Hint shown on the lens when the partner starts speaking */
  listenHint: string
}

function info(
  code: PartnerLang,
  koreanName: string,
  nativeName: string,
  shortLabel: string,
  ttsLang: string,
): LanguageInfo {
  return {
    code,
    koreanName,
    nativeName,
    shortLabel,
    ttsLang,
    cardPlaceholder: `한국어로 말하면 ${koreanName} 번역이 여기에 크게 나옵니다.`,
    listenHint: `상대가 ${koreanName}로 말하면 한국어 번역이 여기에 표시됩니다.`,
  }
}

export const PARTNER_LANGUAGES: LanguageInfo[] = [
  info('en', '영어', 'English', 'EN', 'en-US'),
  info('vi', '베트남어', 'Tiếng Việt', 'VI', 'vi-VN'),
  info('ja', '일본어', '日本語', 'JA', 'ja-JP'),
  info('zh', '중국어', '中文', 'ZH', 'zh-CN'),
  info('ru', '러시아어', 'Русский', 'RU', 'ru-RU'),
  info('uk', '우크라이나어', 'Українська', 'UK', 'uk-UA'),
  info('tl', '필리핀어', 'Tagalog', 'TL', 'tl-PH'),
  info('th', '태국어', 'ไทย', 'TH', 'th-TH'),
  info('id', '인도네시아어', 'Bahasa Indonesia', 'ID', 'id-ID'),
  info('ms', '말레이어', 'Bahasa Melayu', 'MS', 'ms-MY'),
  info('es', '스페인어', 'Español', 'ES', 'es-ES'),
  info('fr', '프랑스어', 'Français', 'FR', 'fr-FR'),
  info('de', '독일어', 'Deutsch', 'DE', 'de-DE'),
  info('it', '이탈리아어', 'Italiano', 'IT', 'it-IT'),
  info('pt', '포르투갈어', 'Português', 'PT', 'pt-PT'),
  info('ar', '아랍어', 'العربية', 'AR', 'ar-SA'),
  info('hi', '힌디어', 'हिन्दी', 'HI', 'hi-IN'),
  info('tr', '튀르키예어', 'Türkçe', 'TR', 'tr-TR'),
]

const CODES = new Set<string>(PARTNER_LANGUAGES.map((l) => l.code))

export function isPartnerLang(value: unknown): value is PartnerLang {
  return typeof value === 'string' && CODES.has(value)
}

export function languageInfo(code: PartnerLang): LanguageInfo {
  return PARTNER_LANGUAGES.find((l) => l.code === code) ?? PARTNER_LANGUAGES[0]
}
