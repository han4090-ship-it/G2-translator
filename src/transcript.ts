// Turns the token stream of a Soniox two_way translation session (Korean ⇄ one
// partner language) into a list of utterances. Pure logic — no DOM or network —
// so it is unit tested.
//
// Each spoken token carries `language` ('ko' or the partner language). Each
// translated token carries `translation_status: "translation"` and
// `source_language` (the language it was translated from). Final tokens are
// sent once; non-final tokens are re-sent in full with every response, so they
// are kept apart as "interim".

import type { PartnerLang } from './languages'

export type Speaker = 'me' | 'other'

export interface SonioxToken {
  text?: string
  is_final?: boolean
  language?: string
  source_language?: string
  translation_status?: string
  speaker?: string
}

export interface Utterance {
  id: number
  /** 'me' = Korean spoken by the wearer; 'other' = the partner's language. */
  speaker: Speaker
  /** What was actually spoken. */
  original: string
  /** The translation (Korean for 'other', partner language for 'me'). */
  translation: string
  /** Set when Soniox marks the end of the sentence (<end>). */
  ended: boolean
}

export interface Interim {
  speaker: Speaker | null
  original: string
  translation: string
}

export interface TranscriptView {
  utterances: Utterance[]
  interim: Interim
}

const MAX_UTTERANCES = 200

const EMPTY_INTERIM: Interim = { speaker: null, original: '', translation: '' }

function isControl(text: string): boolean {
  return /^<[a-z_]+>$/i.test(text)
}

function isEndControl(text: string): boolean {
  return /^<(end|fin)>$/i.test(text)
}

export class Transcript {
  private list: Utterance[] = []
  private nextId = 1
  private interim: Interim = { ...EMPTY_INTERIM }

  constructor(private partnerLang: PartnerLang) {}

  setPartnerLang(lang: PartnerLang): void {
    this.partnerLang = lang
  }

  /** id the next new utterance will get (lets callers mark "from here on"). */
  peekNextId(): number {
    return this.nextId
  }

  /** Maps a Soniox language code to a speaker. Korean is me; anything else is the partner side. */
  private speakerOf(code: string | undefined, fallback: Speaker): Speaker {
    if (code === 'ko') return 'me'
    if (code === undefined || code === '') return fallback
    if (code === this.partnerLang) return 'other'
    // A third language Soniox only transcribes: still the other side of the talk.
    return 'other'
  }

  /**
   * Applies one Soniox response's tokens. Returns true when anything changed.
   *
   * Interim text is sticky: Soniox re-sends the non-final tokens with every
   * response, but one response may carry only the translation while the next
   * carries only the original (or the reverse). Rebuilding the interim from
   * scratch made the Korean line vanish for a moment and come back — on the
   * glasses that reads as "my words disappeared". A part the response does not
   * mention keeps its previous text until a final token or <end> clears it.
   */
  apply(tokens: SonioxToken[]): boolean {
    let changed = false
    /** Interim text supplied by this response; undefined = not mentioned. */
    let origPart: string | undefined
    let trPart: string | undefined
    let interimSpeaker: Speaker | null = null
    /** Whose text this response finalized, so its stale interim can be dropped. */
    let finalOrigSpeaker: Speaker | null = null
    let finalTrSpeaker: Speaker | null = null
    let ended = false

    for (const t of tokens) {
      const text = t.text ?? ''
      if (!text) continue

      if (isControl(text)) {
        if (t.is_final && isEndControl(text)) {
          const last = this.last()
          if (last && !last.ended) {
            last.ended = true
            changed = true
          }
          ended = true
        }
        continue
      }

      if (t.translation_status === 'translation') {
        const src = this.speakerOf(t.source_language, this.last()?.speaker ?? 'other')
        if (t.is_final) {
          const target = this.lastOf(src) ?? this.open(src)
          target.translation += text
          changed = true
          trPart = ''
          finalTrSpeaker = src
        } else {
          interimSpeaker ??= src
          trPart = (trPart ?? '') + text
        }
        continue
      }

      // Original speech (translation_status "original" or "none").
      const speaker = this.speakerOf(t.language, this.last()?.speaker ?? 'other')
      if (t.is_final) {
        const cur = this.last()
        const target = cur && !cur.ended && cur.speaker === speaker ? cur : this.open(speaker)
        target.original += text
        changed = true
        origPart = ''
        finalOrigSpeaker = speaker
      } else {
        interimSpeaker = speaker
        origPart = (origPart ?? '') + text
      }
    }

    const prev = this.interim
    let next: Interim
    if (ended) {
      next = { ...EMPTY_INTERIM }
    } else if (interimSpeaker) {
      const sticky = interimSpeaker === prev.speaker
      next = {
        speaker: interimSpeaker,
        original: origPart ?? (sticky ? prev.original : ''),
        translation: trPart ?? (sticky ? prev.translation : ''),
      }
    } else if (prev.speaker) {
      // No interim tokens in this response: keep what is still unfolding and
      // drop only the part this response finalized.
      const original = finalOrigSpeaker === prev.speaker ? '' : prev.original
      const translation = finalTrSpeaker === prev.speaker ? '' : prev.translation
      next = original || translation ? { speaker: prev.speaker, original, translation } : { ...EMPTY_INTERIM }
    } else {
      next = { ...EMPTY_INTERIM }
    }

    if (next.speaker !== prev.speaker || next.original !== prev.original || next.translation !== prev.translation) {
      this.interim = next
      changed = true
    }
    return changed
  }

  view(): TranscriptView {
    return { utterances: this.list, interim: this.interim }
  }

  clear(): void {
    this.list = []
    this.interim = { ...EMPTY_INTERIM }
  }

  /** Called when the stream restarts: unfinished sentences are closed. */
  closeOpen(): void {
    const last = this.last()
    if (last) last.ended = true
    this.interim = { ...EMPTY_INTERIM }
  }

  private open(speaker: Speaker): Utterance {
    const prev = this.last()
    if (prev) prev.ended = true
    const u: Utterance = { id: this.nextId++, speaker, original: '', translation: '', ended: false }
    this.list.push(u)
    if (this.list.length > MAX_UTTERANCES) this.list.splice(0, this.list.length - MAX_UTTERANCES)
    return u
  }

  private last(): Utterance | undefined {
    return this.list[this.list.length - 1]
  }

  private lastOf(speaker: Speaker): Utterance | undefined {
    for (let i = this.list.length - 1; i >= 0; i--) {
      if (this.list[i].speaker === speaker) return this.list[i]
    }
    return undefined
  }
}
