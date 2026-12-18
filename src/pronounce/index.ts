// 한글 발음 lines for my foreign translations.
//
// Priority: Gemini (if the optional free key is set) → basic local rules.
// The local rules need no key: Japanese kana → Hangul, Vietnamese syllables →
// Hangul, common English words + letter rules → Hangul.

import type { PartnerLang } from '../languages'
import { DEFAULT_GEMINI_MODEL, GeminiError, fetchGeminiPronunciation } from '../gemini'
import { japaneseToHangul } from './ja'
import { vietnameseToHangul } from './vi'
import { englishToHangul } from './en'
import { chineseToHangul } from './zh'
import { cyrillicToHangul } from './cyrillic'
import { latinToHangul, type LatinLang } from './latin'

export type PronSource = 'gemini' | 'local' | 'none'

const LATIN_READERS: Partial<Record<PartnerLang, LatinLang>> = {
  es: 'es',
  it: 'it',
  pt: 'pt',
  tl: 'tl',
  id: 'id',
  ms: 'ms',
  tr: 'tr',
  de: 'de',
  fr: 'fr',
}

export function localPronunciation(lang: PartnerLang, text: string): string {
  const clean = text.trim()
  if (!clean) return ''
  switch (lang) {
    case 'ja':
      return japaneseToHangul(clean)
    case 'vi':
      return vietnameseToHangul(clean)
    case 'en':
      return englishToHangul(clean)
    case 'zh':
      return chineseToHangul(clean)
    case 'ru':
    case 'uk':
      return cyrillicToHangul(clean, lang)
    default: {
      const reader = LATIN_READERS[lang]
      if (reader) return latinToHangul(clean, reader)
      // 태국어·아랍어·힌디어는 글자→소리 규칙이 복잡해 기본 규칙을 두지 않습니다.
      // Gemini 키를 넣으면 그 언어도 자연스러운 한글 발음을 받습니다.
      return ''
    }
  }
}

export interface PronResult {
  value: string
  source: PronSource
  loading: boolean
}

export function pronunciationKey(lang: PartnerLang, text: string): string {
  return `${lang}\u0000${text.trim()}`
}

export interface PronouncerOptions {
  fetchFn?: typeof fetch
  onUpdate?: () => void
  onGeminiError?: (message: string) => void
}

/** Caches pronunciations and asks Gemini once per sentence when a key is set. */
export class Pronouncer {
  private cache = new Map<string, PronResult>()
  private inflight = new Set<string>()
  private attempted = new Set<string>()
  private geminiKey = ''
  private geminiModel = DEFAULT_GEMINI_MODEL
  private generation = 0
  private fetchFn: typeof fetch
  private onUpdate: () => void
  private onGeminiError: (message: string) => void

  constructor(opts: PronouncerOptions = {}) {
    this.fetchFn = opts.fetchFn ?? ((input, init) => fetch(input, init))
    this.onUpdate = opts.onUpdate ?? (() => {})
    this.onGeminiError = opts.onGeminiError ?? (() => {})
  }

  configure(geminiKey: string, geminiModel: string): void {
    const key = geminiKey.trim()
    const model = geminiModel.trim() || DEFAULT_GEMINI_MODEL
    if (key === this.geminiKey && model === this.geminiModel) return
    this.geminiKey = key
    this.geminiModel = model
    this.generation += 1
    this.inflight.clear()
    this.attempted.clear()
    for (const [k, v] of [...this.cache]) {
      if (v.source !== 'gemini') this.cache.delete(k)
    }
  }

  /** Current best pronunciation for the text; starts a Gemini request when useful. */
  get(lang: PartnerLang, text: string): PronResult {
    const clean = text.trim()
    if (!clean) return { value: '', source: 'none', loading: false }
    const key = pronunciationKey(lang, clean)
    let entry = this.cache.get(key)
    if (!entry) {
      const local = localPronunciation(lang, clean)
      entry = { value: local, source: local ? 'local' : 'none', loading: false }
      this.cache.set(key, entry)
    }
    if (this.geminiKey && entry.source !== 'gemini' && !this.inflight.has(key) && !this.attempted.has(key)) {
      this.startGemini(lang, clean, key, entry)
    }
    return entry
  }

  private startGemini(lang: PartnerLang, text: string, key: string, entry: PronResult): void {
    this.inflight.add(key)
    this.attempted.add(key)
    entry.loading = true
    const gen = this.generation
    const apiKey = this.geminiKey
    const model = this.geminiModel
    fetchGeminiPronunciation({ apiKey, model, lang, text, fetchFn: this.fetchFn })
      .then((value) => {
        this.inflight.delete(key)
        if (gen !== this.generation) return
        entry.loading = false
        const next: PronResult = { value, source: 'gemini', loading: false }
        this.cache.set(key, next)
        this.onUpdate()
      })
      .catch((err: unknown) => {
        this.inflight.delete(key)
        entry.loading = false
        if (gen !== this.generation) return
        const message = err instanceof GeminiError ? err.message : 'Gemini 한글 발음 요청에 실패했습니다.'
        this.onGeminiError(message)
        this.onUpdate()
      })
  }
}
