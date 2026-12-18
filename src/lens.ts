// Builds the text shown on the glasses lens from the transcript.
// Pure logic: text measurement is passed in, so it is unit tested with a fake.
//
// Layout (576×288 canvas, 2 containers):
//   status container: 듣는 중 · 탭: 말하기  /  ● 말하세요 · 탭: 끝
//   body container (9 lines):
//     듣기: partner's Korean subtitles accumulate; my blocks read
//           "<foreign sentence>" + "▶ <한글 발음>"
//     말하기: only my current block (foreign sentence + ▶ 한글 발음)

import type { PartnerLang } from './languages'
import type { Speaker, TranscriptView } from './transcript'

export type LensMode = 'listen' | 'speak'

export interface LensBlock {
  /** Utterance id; -1 for an interim-only utterance. */
  id: number
  speaker: Speaker
  original: string
  translation: string
  ended: boolean
  pending: boolean
}

export interface LensRenderOptions {
  maxWidth: number
  maxLines: number
  showMine: boolean
  partnerLang: PartnerLang
  mode: LensMode
  /** In speak mode, "me" blocks from before this id are ignored. */
  meMinId?: number
  measure: (text: string) => number
  /** Pronunciation line for a "me" block (empty/undefined → still being made). */
  pronunciationOf?: (block: LensBlock) => string | undefined
  /** Text shown when there is nothing to display. */
  placeholder?: string
}

export const PRON_PREFIX = '▶ '

export function buildBlocks(view: TranscriptView): LensBlock[] {
  const out: LensBlock[] = []
  const { utterances, interim } = view
  const last = utterances[utterances.length - 1]
  const joins = !!(interim.speaker && last && !last.ended && last.speaker === interim.speaker)

  for (const u of utterances) {
    if (u === last && joins) {
      out.push({
        id: u.id,
        speaker: u.speaker,
        original: u.original + interim.original,
        translation: u.translation + interim.translation,
        ended: false,
        pending: true,
      })
    } else if (u.original.trim() || u.translation.trim()) {
      out.push({
        id: u.id,
        speaker: u.speaker,
        original: u.original,
        translation: u.translation,
        ended: u.ended,
        pending: false,
      })
    }
  }
  if (interim.speaker && !joins && (interim.original.trim() || interim.translation.trim())) {
    out.push({
      id: -1,
      speaker: interim.speaker,
      original: interim.original,
      translation: interim.translation,
      ended: false,
      pending: true,
    })
  }
  return out
}

/** Splits one paragraph into lines no wider than maxWidth. */
export function wrap(text: string, maxWidth: number, measure: (t: string) => number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    if (!word) continue
    const cand = line ? `${line} ${word}` : word
    if (measure(cand) <= maxWidth) {
      line = cand
      continue
    }
    if (line) lines.push(line)
    if (measure(word) <= maxWidth) {
      line = word
      continue
    }
    // A single word wider than the lens: break it by character.
    let chunk = ''
    for (const ch of word) {
      if (measure(chunk + ch) <= maxWidth) chunk += ch
      else {
        if (chunk) lines.push(chunk)
        chunk = ch
      }
    }
    line = chunk
  }
  if (line) lines.push(line)
  return lines
}

function wrapParagraphs(text: string, maxWidth: number, measure: (t: string) => number): string[] {
  const out: string[] = []
  for (const para of text.replace(/\r/g, '').split('\n')) {
    const p = para.replace(/\s+/g, ' ').trim()
    if (p) out.push(...wrap(p, maxWidth, measure))
  }
  return out
}

/** Lines for one block. Returns [] when the block has nothing to show. */
export function blockLines(block: LensBlock, opts: LensRenderOptions): string[] {
  const { maxWidth, measure } = opts
  if (block.speaker === 'other') {
    const text = block.translation.trim() ? block.translation : block.pending ? '…' : ''
    if (!text) return []
    return wrapParagraphs(text, maxWidth, measure)
  }
  // My speech: foreign sentence on top, ▶ 한글 발음 right below it.
  if (!opts.showMine) return []
  const lines: string[] = []
  const foreign = block.translation.trim()
  if (foreign) {
    lines.push(...wrapParagraphs(foreign, maxWidth, measure))
    const pron = (opts.pronunciationOf?.(block) ?? '').trim()
    lines.push(...wrapParagraphs(PRON_PREFIX + (pron || '…'), maxWidth, measure))
    return lines
  }
  const spoken = block.original.trim()
  if (spoken) return wrapParagraphs(spoken, maxWidth, measure)
  return block.pending ? ['…'] : []
}

/** Returns the lens body text (newest lines that fit) for the given mode. */
export function renderLens(view: TranscriptView, opts: LensRenderOptions): string {
  const blocks = buildBlocks(view)
  const lines: string[] = []

  if (opts.mode === 'speak') {
    const mine = blocks.filter(
      (b) => b.speaker === 'me' && (b.id === -1 || opts.meMinId === undefined || b.id >= opts.meMinId),
    )
    const current = mine[mine.length - 1]
    if (current) lines.push(...blockLines(current, opts))
    if (!lines.length) {
      const hint = !opts.showMine ? '안경 표시가 꺼져 있습니다 · 휴대폰 화면을 보세요' : (opts.placeholder ?? '한국어로 말하세요…')
      return hint
    }
    return lines.slice(-opts.maxLines).join('\n')
  }

  for (const b of blocks) lines.push(...blockLines(b, opts))
  if (!lines.length) return opts.placeholder ?? ''
  return lines.slice(-opts.maxLines).join('\n')
}
