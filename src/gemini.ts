// Google Gemini (free API key, optional): turns a foreign sentence that Soniox
// already translated into a natural Korean reading (한글 발음) line.
// Only the translated text is sent — never audio. The plain generateContent
// REST call works from a browser/WebView with a key from aistudio.google.com.

import { languageInfo, type PartnerLang } from './languages'

export const DEFAULT_GEMINI_MODEL = 'gemini-flash-lite-latest'
export const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models'

export class GeminiError extends Error {
  constructor(
    message: string,
    readonly fatal: boolean,
  ) {
    super(message)
  }
}

export function buildPronunciationPrompt(lang: PartnerLang, text: string): string {
  const info = languageInfo(lang)
  return [
    'You write Korean pronunciation guides (한글 발음) for a Korean traveler who will read a sentence aloud to a native speaker.',
    `Language: ${info.koreanName} (${info.nativeName}, code ${lang})`,
    `Sentence: ${text}`,
    '',
    'Write how this sentence sounds in Hangul, as naturally as possible for reading aloud.',
    'Rules:',
    '- Output Hangul syllables only, with spaces and the same basic punctuation. No Latin letters, no original-language text, no quotes, no explanation.',
    '- For Japanese, write long vowels as "-" (e.g. コーヒー → 코-히-, こんしゅう → 콘슈-).',
    '- Keep it short enough to read at a glance.',
    'Return JSON: {"pronunciation": "..."}',
  ].join('\n')
}

export function buildPronunciationRequest(lang: PartnerLang, text: string): Record<string, unknown> {
  return {
    contents: [{ role: 'user', parts: [{ text: buildPronunciationPrompt(lang, text) }] }],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: { pronunciation: { type: 'STRING' } },
        required: ['pronunciation'],
      },
    },
  }
}

export function sanitizePronunciation(raw: string): string {
  return raw
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s"'“”«»▶>•]+/, '')
    .replace(/[\s"'“”]+$/, '')
    .trim()
    .slice(0, 240)
}

export function parsePronunciationResponse(json: unknown): string {
  type Part = { text?: string; thought?: boolean }
  const parts =
    (json as { candidates?: { content?: { parts?: Part[] } }[] })?.candidates?.[0]?.content?.parts ?? []
  const text = parts
    .filter((p) => !p.thought)
    .map((p) => p.text ?? '')
    .join('')
  if (!text) return ''
  const parse = (raw: string): string => {
    try {
      const r = JSON.parse(raw) as { pronunciation?: unknown }
      return sanitizePronunciation(String(r.pronunciation ?? ''))
    } catch {
      return ''
    }
  }
  const direct = parse(text)
  if (direct) return direct
  const m = /\{[\s\S]*\}/.exec(text)
  return m ? parse(m[0]) : ''
}

export function describeGeminiError(status: number, message: string): GeminiError {
  if (/API key not valid|API_KEY_INVALID/i.test(message) || status === 401 || status === 403) {
    return new GeminiError('Gemini API 키가 올바르지 않습니다. 설정에서 확인하세요.', true)
  }
  if (status === 429) {
    return new GeminiError('Gemini 무료 사용량 한도에 걸렸습니다. 기본 발음으로 표시합니다.', false)
  }
  if (status === 404) {
    return new GeminiError('Gemini 모델을 찾을 수 없습니다. 고급 설정의 모델 이름을 확인하세요.', true)
  }
  return new GeminiError(`Gemini 오류 ${status}: ${message}`, false)
}

export interface GeminiPronounceOptions {
  apiKey: string
  model?: string
  lang: PartnerLang
  text: string
  fetchFn?: typeof fetch
}

export async function fetchGeminiPronunciation(opts: GeminiPronounceOptions): Promise<string> {
  const fetchFn = opts.fetchFn ?? fetch
  const model = opts.model?.trim() || DEFAULT_GEMINI_MODEL
  let res: Response
  try {
    res = await fetchFn(`${GEMINI_ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': opts.apiKey },
      body: JSON.stringify(buildPronunciationRequest(opts.lang, opts.text)),
    })
  } catch {
    throw new GeminiError('인터넷 연결을 확인하세요.', false)
  }
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg = (json as { error?: { message?: string } })?.error?.message ?? res.statusText
    throw describeGeminiError(res.status, msg)
  }
  const result = parsePronunciationResponse(json)
  if (!result) throw new GeminiError('Gemini가 한글 발음을 만들지 못했습니다.', false)
  return result
}
