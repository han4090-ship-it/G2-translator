// Partner languages the app can translate between Korean and.
// Soniox two_way uses language_a = 'ko', language_b = one of these codes.

export type PartnerLang = 'en' | 'vi' | 'ja'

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

export const PARTNER_LANGUAGES: LanguageInfo[] = [
  {
    code: 'en',
    koreanName: '영어',
    nativeName: 'English',
    shortLabel: 'EN',
    ttsLang: 'en-US',
    cardPlaceholder: '한국어로 말하면 영어 번역이 여기에 크게 나옵니다.',
    listenHint: '상대가 영어로 말하면 한국어 번역이 여기에 표시됩니다.',
  },
  {
    code: 'vi',
    koreanName: '베트남어',
    nativeName: 'Tiếng Việt',
    shortLabel: 'VI',
    ttsLang: 'vi-VN',
    cardPlaceholder: '한국어로 말하면 베트남어 번역이 여기에 크게 나옵니다.',
    listenHint: '상대가 베트남어로 말하면 한국어 번역이 여기에 표시됩니다.',
  },
  {
    code: 'ja',
    koreanName: '일본어',
    nativeName: '日本語',
    shortLabel: 'JA',
    ttsLang: 'ja-JP',
    cardPlaceholder: '한국어로 말하면 일본어 번역이 여기에 크게 나옵니다.',
    listenHint: '상대가 일본어로 말하면 한국어 번역이 여기에 표시됩니다.',
  },
]

export function isPartnerLang(value: unknown): value is PartnerLang {
  return value === 'en' || value === 'vi' || value === 'ja'
}

export function languageInfo(code: PartnerLang): LanguageInfo {
  return PARTNER_LANGUAGES.find((l) => l.code === code) ?? PARTNER_LANGUAGES[0]
}
