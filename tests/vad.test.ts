// 무음 자동 차단 (SilenceGate) — v0.1.5.
// Measures everything in stream time, so these tests are deterministic.

import { describe, expect, it } from 'vitest'
import { SilenceGate, chunkDurationMs, chunkRmsDb } from '../src/vad'

/** pcm_s16le mono 16 kHz constant-amplitude chunk of `ms` milliseconds. */
function pcm(ms: number, amplitude: number): Uint8Array {
  const samples = Math.round(ms * 16)
  const bytes = new Uint8Array(samples * 2)
  const view = new DataView(bytes.buffer)
  for (let i = 0; i < samples; i++) view.setInt16(i * 2, amplitude, true)
  return bytes
}

// Constant amplitudes → dBFS = 20*log10(A/32768):
//   speech 6000 → -14.7 dBFS (well above the -46 dBFS default threshold)
//   ambient 300 → -40.8 dBFS (loud cafe, between the threshold and cap)
//   quiet   80 → -52.2 dBFS (quiet room / pocket, below -46)
const SPEECH = 6000
const AMBIENT = 300
const QUIET = 80

describe('음성 dB/길이 계산', () => {
  it('computes RMS dBFS and duration from pcm_s16le 16 kHz mono bytes', () => {
    expect(chunkDurationMs(3200)).toBe(100)
    expect(chunkRmsDb(new Uint8Array(3200))).toBe(-120)
    expect(chunkRmsDb(pcm(100, 6000))).toBeCloseTo(-14.75, 1)
    expect(chunkRmsDb(pcm(100, 80))).toBeCloseTo(-52.24, 1)
  })
})

describe('SilenceGate (무음 자동 차단)', () => {
  it('drops quiet silence and reports 대기(무음 차단)', () => {
    const gate = new SilenceGate()
    for (let i = 0; i < 20; i++) {
      expect(gate.process(pcm(100, QUIET))).toEqual([])
    }
    expect(gate.muted).toBe(true)
    expect(gate.isSpeaking).toBe(false)

    // Digital silence is dropped too.
    expect(gate.process(new Uint8Array(3200))).toEqual([])
    expect(gate.muted).toBe(true)
  })

  it('flushes the 700 ms pre-roll when speech starts so the first syllable is not clipped', () => {
    const gate = new SilenceGate()
    const quiet: Uint8Array[] = []
    for (let i = 0; i < 11; i++) {
      const c = pcm(100, QUIET)
      quiet.push(c)
      expect(gate.process(c)).toEqual([])
    }

    const speech = pcm(100, SPEECH)
    const out = gate.process(speech)
    // Last 7 quiet chunks (700 ms) + the triggering speech chunk, in order.
    expect(out).toHaveLength(8)
    expect(out[0]).toBe(quiet[4])
    expect(out[6]).toBe(quiet[10])
    expect(out[7]).toBe(speech)
    expect(gate.muted).toBe(false)
    expect(gate.isSpeaking).toBe(true)

    // While speaking, frames pass through live.
    const next = pcm(100, SPEECH)
    expect(gate.process(next)).toEqual([next])
  })

  it('needs startMs (60 ms) of speech before opening: 20 ms chunks accumulate first', () => {
    const gate = new SilenceGate()
    const s1 = pcm(20, SPEECH)
    const s2 = pcm(20, SPEECH)
    const s3 = pcm(20, SPEECH)
    expect(gate.process(s1)).toEqual([]) // 20 ms < 60 ms → candidate held in pre-roll
    expect(gate.process(s2)).toEqual([]) // 40 ms
    expect(gate.muted).toBe(true)
    expect(gate.process(s3)).toEqual([s1, s2, s3]) // 60 ms → trigger, flush onset
    expect(gate.isSpeaking).toBe(true)
  })

  it('keeps a pause open during the 1.8 s hangover, then re-mutes', () => {
    const gate = new SilenceGate()
    expect(gate.process(pcm(100, SPEECH))).toHaveLength(1) // open

    // Natural pause: below threshold but inside the hangover tail → still sent.
    let passed = 0
    for (let i = 0; i < 17; i++) {
      const c = pcm(100, QUIET)
      const out = gate.process(c)
      expect(out).toEqual([c])
      passed++
    }
    expect(passed).toBe(17)
    expect(gate.isSpeaking).toBe(true)
    expect(gate.muted).toBe(false)

    // 18th quiet chunk (hangover exhausted) is dropped and the gate mutes.
    expect(gate.process(pcm(100, QUIET))).toEqual([])
    expect(gate.isSpeaking).toBe(false)
    expect(gate.muted).toBe(true)

    // Later silence stays muted.
    expect(gate.process(pcm(100, QUIET))).toEqual([])
    expect(gate.muted).toBe(true)
  })

  it('resets the hangover whenever speech resumes during a pause', () => {
    const gate = new SilenceGate()
    gate.process(pcm(100, SPEECH))
    for (let i = 0; i < 10; i++) expect(gate.process(pcm(100, QUIET))).toHaveLength(1)
    // Speech again resets the 1.8 s tail.
    expect(gate.process(pcm(100, SPEECH))).toHaveLength(1)
    for (let i = 0; i < 17; i++) expect(gate.process(pcm(100, QUIET))).toHaveLength(1)
    expect(gate.process(pcm(100, QUIET))).toEqual([])
    expect(gate.muted).toBe(true)
  })

  it('re-triggers after muting and sends the pre-roll of the new sentence', () => {
    const gate = new SilenceGate()
    gate.process(pcm(100, SPEECH))
    for (let i = 0; i < 18; i++) gate.process(pcm(100, QUIET)) // includes the muting chunk
    expect(gate.muted).toBe(true)

    // 800 ms of quiet → ring keeps the last 700 ms (7 chunks).
    const quiet: Uint8Array[] = []
    for (let i = 0; i < 8; i++) {
      const c = pcm(100, QUIET)
      quiet.push(c)
      expect(gate.process(c)).toEqual([])
    }
    const speech = pcm(100, SPEECH)
    const out = gate.process(speech)
    expect(out).toHaveLength(8)
    expect(out[0]).toBe(quiet[1])
    expect(out[7]).toBe(speech)
    expect(gate.muted).toBe(false)
  })

  it('adapts its threshold to steady cafe/street background noise and then blocks it', () => {
    const gate = new SilenceGate()
    const cafe = pcm(100, AMBIENT) // -40.8 dBFS, above the initial -46 threshold
    let firstMuteAt = -1
    for (let i = 0; i < 200; i++) {
      const out = gate.process(cafe)
      if (out.length === 0 && firstMuteAt < 0) {
        firstMuteAt = (i + 1) * 100
        break
      }
    }
    expect(firstMuteAt).toBeGreaterThan(0)
    // Steady noise raises the noise floor until its threshold sits above it.
    expect(firstMuteAt).toBeLessThanOrEqual(12_000)
    expect(gate.muted).toBe(true)
    expect(gate.thresholdDb).toBeGreaterThan(-46)

    // Speech over that adapted floor still opens the gate.
    const speech = pcm(100, SPEECH)
    const out = gate.process(speech)
    expect(out.length).toBeGreaterThan(1) // pre-roll + speech
    expect(out[out.length - 1]).toBe(speech)
    expect(gate.muted).toBe(false)
    expect(gate.isSpeaking).toBe(true)
  })

  it('passes every frame untouched when the toggle is off, and gates again when turned back on', () => {
    const gate = new SilenceGate({ enabled: false })
    const quiet = pcm(100, QUIET)
    const silence = new Uint8Array(3200)
    expect(gate.process(quiet)).toEqual([quiet])
    expect(gate.process(silence)).toEqual([silence])
    expect(gate.muted).toBe(false)

    gate.setEnabled(true)
    expect(gate.process(quiet)).toEqual([])
    expect(gate.muted).toBe(true)

    gate.setEnabled(false)
    expect(gate.muted).toBe(false)
    expect(gate.process(quiet)).toEqual([quiet])
  })

  it('reset() drops the pre-roll and speaking state cleanly (pause / speak-mode switch)', () => {
    const gate = new SilenceGate()
    for (let i = 0; i < 5; i++) gate.process(pcm(100, QUIET))
    gate.process(pcm(100, SPEECH))
    expect(gate.isSpeaking).toBe(true)

    gate.reset()
    expect(gate.isSpeaking).toBe(false)
    expect(gate.muted).toBe(false) // no audio yet after reset
    // No stale chunks from before the reset are flushed.
    const quiet = pcm(100, QUIET)
    expect(gate.process(quiet)).toEqual([])
    expect(gate.muted).toBe(true)
    const speech = pcm(100, SPEECH)
    const out = gate.process(speech)
    expect(out).toEqual([quiet, speech])
  })
})
