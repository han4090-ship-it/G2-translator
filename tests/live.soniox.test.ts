// Optional live check against the real Soniox two_way stream.
// Skipped unless SONIOX_API_KEY and SONIOX_SMOKE_DIR are set:
//
//   SONIOX_API_KEY=... SONIOX_SMOKE_DIR=/abs/dir npx vitest run tests/live.soniox.test.ts
//
// The directory must hold 16 kHz s16le mono PCM files (en.pcm, ko.pcm, …).
// It runs the app's real client + Transcript + local pronunciation code.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { getTextWidth } from '@evenrealities/pretext'
import { startTranslationStream } from '../src/soniox'
import { Transcript, type SonioxToken } from '../src/transcript'
import { localPronunciation } from '../src/pronounce'
import { renderLens, type LensRenderOptions } from '../src/lens'
import type { PartnerLang } from '../src/languages'

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {}
const apiKey = env.SONIOX_API_KEY ?? ''
const dir = env.SONIOX_SMOKE_DIR ?? ''

function streamPcm(pcm: Uint8Array, lang: PartnerLang, feed: 'all' | 'ko') {
  return new Promise<{ tokens: SonioxToken[]; statuses: string[]; errors: string[] }>((resolve) => {
    const tokens: SonioxToken[] = []
    const statuses: string[] = []
    const errors: string[] = []
    const stream = startTranslationStream(
      { apiKey, partnerLang: lang },
      {
        onTokens: (t) => tokens.push(...t),
        onStatus: (s, d) => {
          statuses.push(s)
          if (s === 'error' && d) errors.push(d)
        },
      },
    )
    let offset = 0
    const chunk = 3200 // 100 ms
    const pcmMs = Math.ceil(pcm.length / 32) // 32 bytes per ms
    const silenceMs = 3500
    const silenceChunk = new Uint8Array(chunk)
    const startedAt = Date.now()
    const feedTimer = setInterval(() => {
      const t = Date.now() - startedAt
      if (offset < pcm.length) {
        stream.sendPcm(pcm.subarray(offset, offset + chunk))
        offset += chunk
      } else if (t < pcmMs + silenceMs) {
        stream.sendPcm(silenceChunk)
      } else {
        clearInterval(feedTimer)
        setTimeout(() => {
          stream.close()
          resolve({ tokens, statuses, errors })
        }, 500)
      }
    }, 100)
    void feed
  })
}

describe.skipIf(!apiKey || !dir)('live Soniox two_way', () => {
  it(
    'English speech → Korean subtitle → Korean speech → English + ▶ 한글 발음',
    async () => {
      const t = new Transcript('en')
      const en = await streamPcm(new Uint8Array(readFileSync(join(dir, 'en.pcm'))), 'en', 'all')
      for (const tok of en.tokens) t.apply([tok])
      t.closeOpen()

      const partner = t.view().utterances.filter((u) => u.speaker === 'other')
      console.log('EN→KO tokens:', en.tokens.map((x) => x.text).join('|'))
      console.log('EN→KO raw sample:', JSON.stringify(en.tokens.slice(-12)))
      console.log('EN→KO utterances:', JSON.stringify(partner, null, 1))
      expect(partner.length).toBeGreaterThan(0)
      expect(partner[0].translation.length).toBeGreaterThan(0)

      const ko = await streamPcm(new Uint8Array(readFileSync(join(dir, 'ko.pcm'))), 'en', 'all')
      const before = t.view().utterances.length
      for (const tok of ko.tokens) t.apply([tok])
      t.closeOpen()
      const mine = t.view().utterances.slice(before).filter((u) => u.speaker === 'me')
      console.log('KO→EN tokens:', ko.tokens.map((x) => x.text).join('|'))
      console.log('KO→EN raw sample:', JSON.stringify(ko.tokens.slice(-12)))
      console.log('KO→EN utterances:', JSON.stringify(mine, null, 1))
      expect(mine.length).toBeGreaterThan(0)
      expect(mine[0].original.length).toBeGreaterThan(0)
      expect(mine[0].translation.length).toBeGreaterThan(0)

      const foreign = mine[mine.length - 1].translation
      const pron = localPronunciation('en', foreign)
      console.log('foreign:', foreign)
      console.log('▶ local pronunciation:', pron)

      const lensOpts: LensRenderOptions = {
        maxWidth: 552,
        maxLines: 9,
        showMine: true,
        partnerLang: 'en',
        mode: 'listen',
        measure: getTextWidth,
        pronunciationOf: () => pron,
      }
      const lens = renderLens(t.view(), lensOpts)
      console.log('--- lens (listen) ---\n' + lens)
      console.log('lens lines:', lens.split('\n').length)
      expect(lens.split('\n').length).toBeLessThanOrEqual(9)
      expect(lens).toContain('▶ ')
    },
    40_000,
  )

  it(
    'Japanese and Vietnamese partner speech → Korean subtitles',
    async () => {
      for (const [lang, file] of [
        ['ja', 'ja.pcm'],
        ['vi', 'vi.pcm'],
      ] as const) {
        const t = new Transcript(lang)
        const r = await streamPcm(new Uint8Array(readFileSync(join(dir, file))), lang, 'all')
        for (const tok of r.tokens) t.apply([tok])
        t.closeOpen()
        const other = t.view().utterances.filter((u) => u.speaker === 'other')
        console.log(lang, '→KO:', JSON.stringify(other))
        expect(other.length).toBeGreaterThan(0)
        expect(other[0].translation.length).toBeGreaterThan(0)
      }
    },
    40_000,
  )
})
