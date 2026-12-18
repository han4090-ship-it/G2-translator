// Builds the text shown on the glasses lens from the transcript.
// Pure logic: text measurement is passed in, so it is unit tested with a fake.
//
// Layout (576×288 canvas, 2 containers):
//   status container: 듣는 중 · 탭: 말하기  /  ● 말하세요 · 탭: 끝
//   body container (9 lines):
//     듣기: partner's blocks read "<foreign original>" + "→ <한국어 번역>";
//           my blocks read "<foreign sentence>" + "▶ <한글 발음>"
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
  /** Keep my Korean original on the lens above the foreign line (default on). */
  showKorean?: boolean
  partnerLang: PartnerLang
  mode: LensMode
  /** In speak mode, "me" blocks from before this id are ignored. */
  meMinId?: number
  measure: (text: string) => number
  /** Pronunciation line for a "me" block: undefined = still coming, null = none. */
  pronunciationOf?: (block: LensBlock) => string | undefined | null
  /** Text shown when there is nothing to display. */
  placeholder?: string
}

export const PRON_PREFIX = '▶ '

/** Prefix for the Korean translation shown under the partner's original. */
export const TRANSLATION_PREFIX = '→ '

/** Lines reserved at most for my Korean original above the foreign sentence. */
export const KOREAN_MAX_LINES = 3

/** Lines reserved at most for the partner's original above the Korean translation. */
export const PARTNER_ORIGINAL_MAX_LINES = 3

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

/** My block split into its three parts, so the speak view can budget lines. */
function meParts(
  block: LensBlock,
  opts: LensRenderOptions,
): { korean: string[]; foreign: string[]; pron: string[] } {
  const { maxWidth, measure } = opts
  const korean = opts.showKorean === false ? [] : wrapParagraphs(block.original.trim(), maxWidth, measure)
  const foreign = wrapParagraphs(block.translation.trim(), maxWidth, measure)
  const pronText = opts.pronunciationOf?.(block)
  const pron =
    foreign.length && pronText !== null
      ? wrapParagraphs(PRON_PREFIX + ((pronText ?? '').trim() || '…'), maxWidth, measure)
      : []
  return { korean, foreign, pron }
}

/** Lines for one block. Returns [] when the block has nothing to show. */
export function blockLines(block: LensBlock, opts: LensRenderOptions): string[] {
  const { maxWidth, measure } = opts
  if (block.speaker === 'other') {
    // The partner's speech: their original, then "→ 한국어 번역" right below it.
    // While only one side is in yet (interim recognition, or a sentence in a
    // language Soniox only transcribes), show whichever part we have.
    const original = wrapParagraphs(block.original.trim(), maxWidth, measure)
    const translationText = block.translation.trim()
    const translation = translationText
      ? wrapParagraphs(TRANSLATION_PREFIX + translationText, maxWidth, measure)
      : []
    if (translation.length) return [...original.slice(0, PARTNER_ORIGINAL_MAX_LINES), ...translation]
    if (original.length) return original
    return block.pending ? ['…'] : []
  }
  // My speech: what I said (Korean), then the foreign sentence, then ▶ 한글 발음.
  // The Korean stays with the block instead of being replaced by the translation.
  if (!opts.showMine) return []
  const { korean, foreign, pron } = meParts(block, opts)
  if (foreign.length) return [...korean.slice(0, KOREAN_MAX_LINES), ...foreign, ...pron]
  if (korean.length) return korean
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
    if (current && opts.showMine) {
      // Keep my Korean original and the reading together; when the sentence is
      // long the reading (foreign + ▶ 발음) wins the last lines.
      const { korean, foreign, pron } = meParts(current, opts)
      const koreanBudget = Math.max(0, opts.maxLines - foreign.length - pron.length)
      lines.push(...korean.slice(0, Math.min(KOREAN_MAX_LINES, koreanBudget)), ...foreign, ...pron)
    } else if (current) {
      lines.push(...blockLines(current, opts))
    }
    if (!lines.length) {
      const hint = !opts.showMine ? '안경 표시가 꺼져 있습니다 · 휴대폰 화면을 보세요' : (opts.placeholder ?? '한국어로 말하세요…')
      return hint
    }
    return lines.slice(-opts.maxLines).join('\n')
  }

  // Blocks are separated by one blank line so each sentence stands apart on
  // the lens (the blank counts toward the 9-line body; leading/trailing blanks
  // from the window are dropped).
  for (const b of blocks) {
    const bl = blockLines(b, opts)
    if (!bl.length) continue
    if (lines.length) lines.push('')
    lines.push(...bl)
  }
  if (!lines.length) return opts.placeholder ?? ''
  const out = lines.slice(-opts.maxLines)
  while (out.length && out[0] === '') out.shift()
  while (out.length && out[out.length - 1] === '') out.pop()
  return out.join('\n')
}
