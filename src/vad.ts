// Silence gate (VAD) for the Soniox real-time stream — v0.1.5.
//
// The G2 mic streams 16 kHz s16le mono audio continuously. Soniox bills the
// streamed session time, and during travel 70–90 % of that time nobody is
// talking. This gate keeps a short pre-roll ring buffer, sends nothing while
// the room is quiet (`대기 중(무음 차단)`), flushes the last ~0.7 s the moment a
// voice starts (so the first syllable is never clipped), and keeps streaming
// for a ~1.8 s hangover after the voice stops (so natural pauses stay
// seamless).
//
// Level detection is RMS dBFS per chunk against an adaptive noise floor:
//   threshold = clamp(noiseFloor + MARGIN, MIN_THRESHOLD, MAX_THRESHOLD)
// The noise floor follows quiet frames down quickly and louder background
// slowly (so a quiet room, a pocket, or steady cafe/street noise ends up
// below the threshold), while clearly louder speech freezes it.
//
// Everything is measured in stream time (chunk bytes: 32 bytes per ms at
// 16 kHz mono s16le), not wall-clock time, so unit tests are deterministic.

export const VAD_SAMPLE_RATE = 16000
/** 16 kHz * 16-bit mono = 32 bytes per millisecond. */
export const VAD_BYTES_PER_MS = (VAD_SAMPLE_RATE * 2) / 1000

export interface SilenceGateOptions {
  /** Speech must stay above the threshold this long to open the gate (ms). */
  startMs?: number
  /** Audio kept before the trigger and flushed when speech starts (ms). */
  prerollMs?: number
  /** Keep streaming this long after the voice drops below threshold (ms). */
  hangoverMs?: number
  /** Absolute minimum speech threshold (dBFS). */
  minThresholdDb?: number
  /** Highest the adaptive threshold may rise (dBFS). */
  maxThresholdDb?: number
  /** Speech must be this far above the tracked noise floor (dB). */
  marginDb?: number
  /** Clear speech margin above the threshold: freezes the noise floor (dB). */
  strongMarginDb?: number
  /** Time constant for the noise floor rising toward steady background (ms). */
  noiseRiseTauMs?: number
  /** Time constant for the noise floor dropping toward quiet (ms). */
  noiseFallTauMs?: number
  /** Starting noise floor estimate (dBFS). */
  initialNoiseDb?: number
  /** false → pass every frame through untouched (설정: 무음 자동 차단 끔). */
  enabled?: boolean
}

export const VAD_DEFAULTS = {
  startMs: 60,
  prerollMs: 700,
  hangoverMs: 1800,
  minThresholdDb: -46,
  maxThresholdDb: -30,
  marginDb: 9,
  strongMarginDb: 6,
  noiseRiseTauMs: 6000,
  noiseFallTauMs: 400,
  initialNoiseDb: -70,
} as const

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v))
}

/** RMS level of a pcm_s16le chunk in dBFS (0 dB = full scale). */
export function chunkRmsDb(chunk: Uint8Array): number {
  const bytesPerSample = 2
  const usable = chunk.byteLength - (chunk.byteLength % bytesPerSample)
  if (usable <= 0) return -120
  let sum = 0
  const samples = usable / bytesPerSample
  for (let i = 0; i < usable; i += bytesPerSample) {
    // little-endian signed 16-bit
    const s = ((chunk[i + 1] << 8) | chunk[i]) << 16 >> 16
    sum += s * s
  }
  const rms = Math.sqrt(sum / samples)
  if (rms <= 0) return -120
  return 20 * Math.log10(rms / 32768)
}

/** Duration of a pcm_s16le mono 16 kHz chunk in milliseconds. */
export function chunkDurationMs(byteLength: number, sampleRate = VAD_SAMPLE_RATE): number {
  return byteLength / ((sampleRate * 2) / 1000)
}

/**
 * Energy-based silence gate. Feed every mic chunk to `process()`; send only the
 * chunks it returns onward to Soniox.
 */
export class SilenceGate {
  private readonly opts: Required<SilenceGateOptions>
  private enabled: boolean

  /** Recently received chunks, bounded to ~prerollMs. */
  private ring: Uint8Array[] = []
  private ringMs = 0
  /** True while frames are being held back (waiting for speech). */
  private holding = true
  private speaking = false
  private aboveMs = 0
  private hangoverLeftMs = 0
  /** At least one chunk processed since the last reset. */
  private sawChunk = false
  private noiseDb: number

  constructor(options: SilenceGateOptions = {}) {
    this.opts = {
      startMs: options.startMs ?? VAD_DEFAULTS.startMs,
      prerollMs: options.prerollMs ?? VAD_DEFAULTS.prerollMs,
      hangoverMs: options.hangoverMs ?? VAD_DEFAULTS.hangoverMs,
      minThresholdDb: options.minThresholdDb ?? VAD_DEFAULTS.minThresholdDb,
      maxThresholdDb: options.maxThresholdDb ?? VAD_DEFAULTS.maxThresholdDb,
      marginDb: options.marginDb ?? VAD_DEFAULTS.marginDb,
      strongMarginDb: options.strongMarginDb ?? VAD_DEFAULTS.strongMarginDb,
      noiseRiseTauMs: options.noiseRiseTauMs ?? VAD_DEFAULTS.noiseRiseTauMs,
      noiseFallTauMs: options.noiseFallTauMs ?? VAD_DEFAULTS.noiseFallTauMs,
      initialNoiseDb: options.initialNoiseDb ?? VAD_DEFAULTS.initialNoiseDb,
      enabled: options.enabled ?? true,
    }
    this.enabled = this.opts.enabled
    this.noiseDb = this.opts.initialNoiseDb
  }

  /** True while silence is being held back (show 대기 중(무음 차단)). */
  get muted(): boolean {
    return this.enabled && this.sawChunk && this.holding
  }

  get isSpeaking(): boolean {
    return this.speaking
  }

  get isEnabled(): boolean {
    return this.enabled
  }

  get thresholdDb(): number {
    return clamp(this.noiseDb + this.opts.marginDb, this.opts.minThresholdDb, this.opts.maxThresholdDb)
  }

  get noiseFloorDb(): number {
    return this.noiseDb
  }

  setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) return
    this.enabled = enabled
    this.clearBuffers()
  }

  /** Clear the pre-roll/state (pause, resume, speak-mode switch, settings save). */
  reset(): void {
    this.clearBuffers()
    // Keep the learned noise floor: the surroundings rarely change on a pause
    // or a mode switch, and keeping it avoids re-learning a noisy room.
  }

  private clearBuffers(): void {
    this.ring = []
    this.ringMs = 0
    this.holding = true
    this.speaking = false
    this.aboveMs = 0
    this.hangoverLeftMs = 0
    this.sawChunk = false
  }

  private pushRing(chunk: Uint8Array): void {
    this.ring.push(chunk)
    this.ringMs += chunkDurationMs(chunk.byteLength)
    // Always keep the newest chunk, even if it is longer than prerollMs.
    while (this.ring.length > 1 && this.ringMs > this.opts.prerollMs) {
      const dropped = this.ring.shift()
      if (dropped) this.ringMs -= chunkDurationMs(dropped.byteLength)
    }
  }

  /**
   * Processes one PCM chunk and returns the chunks to send to Soniox, in
   * order: [] while muted, the pre-roll + current chunk when speech starts,
   * or the chunk itself while speaking / within the hangover tail.
   */
  process(chunk: Uint8Array): Uint8Array[] {
    if (!chunk.byteLength) return []
    if (!this.enabled) {
      // Clear the gated state so turning the gate back on starts from silence.
      if (!this.holding || this.sawChunk) this.clearBuffers()
      return [chunk]
    }

    this.sawChunk = true
    const dt = chunkDurationMs(chunk.byteLength)
    const db = chunkRmsDb(chunk)
    const threshold = this.thresholdDb
    const isSpeech = db >= threshold

    // Adaptive noise floor (dB domain). Clear speech leaves it untouched;
    // quiet frames pull it down fast; background-level sound raises it slowly.
    if (db >= threshold + this.opts.strongMarginDb) {
      // speech — freeze
    } else if (db < this.noiseDb) {
      const a = dt > 0 ? 1 - Math.exp(-dt / this.opts.noiseFallTauMs) : 0
      this.noiseDb += (db - this.noiseDb) * a
    } else {
      const a = dt > 0 ? 1 - Math.exp(-dt / this.opts.noiseRiseTauMs) : 0
      this.noiseDb += (db - this.noiseDb) * a
    }

    if (this.speaking) {
      if (isSpeech) {
        this.hangoverLeftMs = this.opts.hangoverMs
        this.pushRing(chunk)
        return [chunk]
      }
      this.hangoverLeftMs -= dt
      if (this.hangoverLeftMs > 0) {
        this.pushRing(chunk)
        return [chunk]
      }
      // Hangover finished: go back to holding silence.
      this.speaking = false
      this.holding = true
      this.aboveMs = 0
      this.hangoverLeftMs = 0
      this.pushRing(chunk)
      return []
    }

    // Holding: look for the start of speech.
    if (!isSpeech) {
      this.aboveMs = 0
      this.pushRing(chunk)
      return []
    }

    this.aboveMs += dt
    if (this.aboveMs < this.opts.startMs) {
      // Candidate onset: keep it in the pre-roll until it is long enough.
      this.pushRing(chunk)
      return []
    }

    // Speech confirmed — flush the pre-roll (the beginning of the syllable)
    // and the current chunk together, then stream live.
    const out = [...this.ring, chunk]
    this.ring = []
    this.ringMs = 0
    this.pushRing(chunk)
    this.speaking = true
    this.holding = false
    this.aboveMs = 0
    this.hangoverLeftMs = this.opts.hangoverMs
    return out
  }
}
