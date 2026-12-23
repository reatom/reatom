export type Cue =
  /** On a stair, one step for each tread: 1 is up, -1 is down. */
  | { type: 'step'; joint: boolean; stair?: 1 | -1 }
  | { type: 'move'; pose: number }
  | { type: 'detent'; pose: number }
  | { type: 'join' }
  /** The reward when a figure closes. It contains the sound of the join. */
  | { type: 'close'; level: number }
  /** Water runs until the figure opens. */
  | { type: 'ring'; falls: number }
  /** A figure opens: its water and the rest of its reward end. */
  | { type: 'open' }
  | { type: 'pad'; down: boolean }
  | { type: 'refused' }
  | { type: 'water' }
  | { type: 'flower'; petals: number; level: number }
  | { type: 'button' }
  | { type: 'finale' }

const D3 = 146.83
const A3 = 220
const D4 = 293.66
const E4 = 329.63
const G4 = 392
const A4 = 440
const B4 = 493.88
const D5 = 587.33
const F5 = 739.99 // F sharp, for flowers only

const E5 = 2 * E4

const rain = [D4, E4, G4, A4, B4, D5]
const treads = [D4, E4, G4, A4]
const detents = [D4, G4, A4, B4]
const chords = [
  [D4, G4, A4],
  [E4, G4, B4],
  [D4, A4, B4],
  [G4, B4, D5],
  [E4, A4, D5],
  [D4, G4, B4],
  [G4, A4, D5],
  [D4, A4, F5],
]

/** The sound of a figure starts after the detent and the flash of the join. */
const CLOSE_DELAY = 0.26
const FADE = 0.3
/** Longer than the time between two calls of `advance`. */
const LOOKAHEAD = 2.5

const between = (low: number, high: number) =>
  low + Math.random() * (high - low)
const pick = <T>(list: readonly T[]) =>
  list[Math.floor(Math.random() * list.length)]!

/**
 * All voices, scheduled on the clock of any audio context. It has no timers, so
 * an `OfflineAudioContext` can render it.
 */
export function createSynth(ctx: BaseAudioContext) {
  // The compressor adds make-up gain. The master gain after it keeps headroom.
  const master = ctx.createGain()
  master.gain.value = 0.7
  master.connect(ctx.destination)
  const compressor = ctx.createDynamicsCompressor()
  compressor.threshold.value = -12
  compressor.ratio.value = 4
  compressor.connect(master)

  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1

  function level(value: number, to: AudioNode) {
    const gain = ctx.createGain()
    gain.gain.value = value
    gain.connect(to)
    return gain
  }

  function filter(type: BiquadFilterType, frequency: number, q: number) {
    const node = ctx.createBiquadFilter()
    node.type = type
    node.frequency.value = frequency
    node.Q.value = q
    return node
  }

  // Every envelope starts and ends at zero, so no voice can click.
  function strike(t: number, peak: number, attack: number, length: number) {
    const node = ctx.createGain()
    node.gain.setValueAtTime(0, t)
    node.gain.linearRampToValueAtTime(peak, t + attack)
    node.gain.exponentialRampToValueAtTime(peak / 1000, t + length - 0.01)
    node.gain.linearRampToValueAtTime(0, t + length)
    return node
  }

  function oscillator(
    type: OscillatorType,
    frequency: number,
    t: number,
    end: number,
  ) {
    const node = ctx.createOscillator()
    node.type = type
    node.frequency.setValueAtTime(frequency, t)
    node.start(t)
    node.stop(end)
    return node
  }

  function tick(
    t: number,
    frequency: number,
    q: number,
    peak: number,
    length: number,
    to: AudioNode,
  ) {
    const source = ctx.createBufferSource()
    source.buffer = noise
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(peak, t + length / 4)
    gain.gain.linearRampToValueAtTime(0, t + length)
    source
      .connect(filter('bandpass', frequency, q))
      .connect(gain)
      .connect(to)
    source.start(t, between(0, 2), length + 0.01)
  }

  function tine(
    t: number,
    frequency: number,
    peak: number,
    to: AudioNode = compressor,
    attack = 0.004,
  ) {
    const length = attack + 0.7
    const carrier = oscillator('sine', frequency, t, t + length)
    const modulator = oscillator('sine', frequency * 3.5, t, t + length)
    const index = ctx.createGain()
    index.gain.setValueAtTime(2.2 * frequency * 3.5, t)
    index.gain.linearRampToValueAtTime(0, t + attack + 0.18)
    modulator.connect(index).connect(carrier.frequency)
    carrier.connect(strike(t, peak, attack, length)).connect(to)
  }

  function tineBackwards(t: number, frequency: number, peak: number) {
    const carrier = oscillator('sine', frequency, t, t + 0.45)
    const modulator = oscillator('sine', frequency * 3.5, t, t + 0.45)
    const index = ctx.createGain()
    index.gain.setValueAtTime(0, t + 0.2)
    index.gain.linearRampToValueAtTime(1.2 * frequency * 3.5, t + 0.42)
    modulator.connect(index).connect(carrier.frequency)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(peak * 0.1, t + 0.1)
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.4)
    gain.gain.linearRampToValueAtTime(0, t + 0.45)
    carrier.connect(gain).connect(compressor)
  }

  function drip(
    t: number,
    frequency: number,
    peak: number,
    to: AudioNode = compressor,
  ) {
    const length = 0.13
    const voice = oscillator('sine', frequency, t, t + length)
    voice.frequency.exponentialRampToValueAtTime(frequency * 1.9, t + 0.045)
    voice.connect(strike(t, peak, 0.003, length)).connect(to)
    tick(t, frequency * 5, 2, peak * 0.5, 0.006, to)
  }

  function breath(
    t: number,
    frequency: number,
    peak: number,
    attack: number,
    hold: number,
    release: number,
    to: AudioNode = compressor,
  ) {
    const end = t + attack + hold + release
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(peak / 2, t + attack)
    gain.gain.setValueAtTime(peak / 2, t + attack + hold)
    gain.gain.linearRampToValueAtTime(0, end)
    const soft = filter('lowpass', 700, 0.5)
    soft.connect(gain).connect(to)
    for (const cents of [-4, 4]) {
      const voice = oscillator('triangle', frequency, t, end + 0.02)
      voice.detune.value = cents
      voice.connect(soft)
    }
  }

  /** A looped noise band that stops at the end of its fade. */
  function stream(t: number, frequency: number, q: number, to: AudioNode) {
    const source = ctx.createBufferSource()
    source.buffer = noise
    source.loop = true
    const band = filter('bandpass', frequency, q)
    source.connect(band).connect(to)
    source.start(t, between(0, 2))
    return { source, band }
  }

  /** A group of voices that one fade can end. */
  function group() {
    const out = level(1, compressor)
    return {
      out,
      end(t: number) {
        out.gain.setValueAtTime(1, t)
        out.gain.linearRampToValueAtTime(0, t + FADE)
      },
    }
  }

  let reward: ReturnType<typeof group> | undefined
  let flower: ReturnType<typeof group> | undefined
  let ring: ReturnType<typeof createRing> | undefined

  function createRing(t: number, falls: number) {
    const { out, end } = group()
    const fade = level(0, out)
    fade.gain.setValueAtTime(0, t)
    fade.gain.linearRampToValueAtTime(1, t + 0.6)
    const sources = [stream(t, 900, 1.2, level(0.05, fade)).source]
    for (let i = 0; i < falls; i++)
      sources.push(stream(t, 400, 1.2, level(0.04, fade)).source)
    let next = t
    return {
      advance(until: number, now: number) {
        for (; next < until; next += between(0.15, 0.51))
          if (next >= now) drip(next, pick(rain) * pick([1, 2]), 0.035, fade)
      },
      end(at: number) {
        end(at)
        for (const source of sources) source.stop(at + FADE)
      },
    }
  }

  function open(t: number) {
    reward?.end(t)
    ring?.end(t)
    reward = ring = undefined
  }

  /** The run comes first. The trail stays below it and ends with the lights. */
  function close(n: number, t: number) {
    const { out } = (reward = group())
    // The upper run fades out while the lower one fades in, and the last note
    // is the first one again. So the run seems to climb for ever.
    const run = [D4, E4, G4, A4, B4, D5, E5, 2 * G4]
    run.forEach((note, i) => {
      const share = i / (run.length - 1)
      tine(t + i * 0.06, note, 0.15 - 0.12 * share, out)
      tine(t + i * 0.06, note / 2, 0.03 + 0.12 * share, out)
    })
    const end = t + run.length * 0.06
    tine(end, D4, 0.1, out)
    for (const note of [D4, A4, E5]) breath(end, note, 0.08, 0.9, 0.4, 2.5, out)

    const lights = (at: number, notes: readonly number[], gap: number) =>
      notes.forEach((note, i) => tine(at + i * gap, note, 0.1, out))
    if (n === 5) {
      // Water fills the hose, then the apples turn red.
      const swell = ctx.createGain()
      swell.gain.setValueAtTime(0, t)
      swell.gain.linearRampToValueAtTime(0.09, t + 0.7)
      swell.gain.linearRampToValueAtTime(0, t + 0.95)
      swell.connect(out)
      const { source, band } = stream(t, 300, 1.2, swell)
      band.frequency.setValueAtTime(300, t)
      band.frequency.exponentialRampToValueAtTime(1400, t + 0.9)
      source.stop(t + 1)
      lights(t + 1, [G4, B4, A4, D5, B4, E5], 0.09)
    } else if (n === 6) {
      // A slow train: two wheels, a gap, two wheels.
      for (let i = 0; i < 8; i++)
        tick(t + i * 0.12 + (i % 2) * -0.035, 1800, 6, 0.22, 0.008, out)
      lights(t + 1, [D4, G4, A4, D5], 0.13)
    } else if (n === 7) {
      for (const note of [D4, G4]) breath(t, note, 0.07, 1, 0.2, 1.5, out)
      for (let i = 0; i < 6; i++)
        drip(t + 0.55 + i * 0.13, pick(rain) * 2, 0.07, out)
    } else if (n === 8) {
      const rise = oscillator('triangle', D4, t, t + 1.4)
      rise.frequency.exponentialRampToValueAtTime(D5, t + 1.2)
      const soft = ctx.createGain()
      soft.gain.setValueAtTime(0, t)
      soft.gain.linearRampToValueAtTime(0.05, t + 0.8)
      soft.gain.linearRampToValueAtTime(0, t + 1.4)
      rise
        .connect(filter('lowpass', 700, 0.5))
        .connect(soft)
        .connect(out)
      lights(t + 1, [D4, G4, B4, D5], 0.13)
      for (const note of [D4, A4, F5])
        breath(t + 1.5, note, 0.1, 0.6, 0.5, 2.5, out)
    }
  }

  let lastStep = 0
  let tread = 0
  let finaleAt = -Infinity

  function cue(cue: Cue, t = ctx.currentTime) {
    if (cue.type === 'step') {
      const { stair } = cue
      const note = stair
        ? treads.at(stair > 0 ? tread % 4 : -1 - (tread % 4))!
        : pick([D4, E4, G4].filter((n) => n !== lastStep))
      tread = stair ? tread + 1 : 0
      lastStep = note
      drip(t, note, stair ? 0.13 : 0.15)
      if (cue.joint) drip(t + 0.012, note * 2, 0.08)
    } else if (cue.type === 'move') {
      for (let i = 0; i < 5; i++)
        tick(t + i * 0.068, 1800, 6, 0.5, 0.008, compressor)
    } else if (cue.type === 'detent') {
      tine(t, detents[cue.pose % detents.length]!, 0.22)
    } else if (cue.type === 'join') {
      tine(t, A4, 0.2)
      tine(t + 0.07, D5, 0.2)
    } else if (cue.type === 'close') {
      close(cue.level, t + CLOSE_DELAY)
    } else if (cue.type === 'ring') {
      ring?.end(t)
      ring = createRing(t + CLOSE_DELAY, cue.falls)
      ring.advance(t + LOOKAHEAD, t)
    } else if (cue.type === 'open') {
      open(t)
    } else if (cue.type === 'pad') {
      if (cue.down) tine(t, A3, 0.26, compressor, 0.25)
      else tineBackwards(t, A3, 0.26)
    } else if (cue.type === 'refused') {
      drip(t, E4, 0.12)
      drip(t + 0.14, D4, 0.12)
    } else if (cue.type === 'water') {
      rain.slice(0, 5).forEach((note, i) => drip(t + i * 0.1, note, 0.16))
    } else if (cue.type === 'flower') {
      const { out } = (flower = group())
      for (const note of [D4, A4, F5]) breath(t, note, 0.12, 0.9, 0.5, 3, out)
      const scale = [...rain, F5]
      let step = cue.level % 4
      for (let i = 0; i < cue.petals; i++) {
        tine(t + i * 0.06, scale[step]!, 0.13, out)
        const next = step + pick([-2, -1, 1, 2])
        step =
          next < 0 || next >= scale.length ? step + (step < 3 ? 1 : -1) : next
      }
    } else if (cue.type === 'button') {
      drip(t, D5, 0.1)
    } else {
      // The view and the interface can both announce the finale.
      if (t - finaleAt < 5) return
      finaleAt = t
      chords.forEach((chord, i) => {
        for (const note of chord) breath(t + i * 0.35, note, 0.05, 1.5, 1.2, 3)
      })
      for (let at = 0; at < 4; at += 1 / (2 + at * 3))
        drip(t + at + between(0, 0.05), pick(rain) * pick([1, 2]), 0.06)
      bed.setLevel(0)
    }
  }

  const bed = createBed()

  function createBed() {
    const bus = level(0.12, compressor)
    const low = level(0, bus)
    const air = level(0, bus)
    const echo = ctx.createDelay(1)
    echo.delayTime.value = 0.42
    const echoSend = level(0, echo)
    const echoLoop = level(0.45, echo)
    const echoTone = filter('lowpass', 1400, 0.5)
    echo.connect(echoTone)
    echoTone.connect(echoLoop)
    echoTone.connect(bus)

    let current = 1
    let started = false
    const slots = [D4, G4, A4]
    // Each slot is one long breath. Only one slot changes at a time.
    let nextChord = 0
    let nextTine = 0
    let nextDrip = 0
    let releases: ((t: number) => void)[] = []

    function hold(t: number, frequency: number) {
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(1 / 6, t + 1.5)
      const soft = filter('lowpass', 700, 0.5)
      soft.connect(gain).connect(bus)
      const voices = [-4, 4].map((cents) => {
        const voice = ctx.createOscillator()
        voice.type = 'triangle'
        voice.frequency.value = frequency
        voice.detune.value = cents
        voice.connect(soft)
        voice.start(t)
        return voice
      })
      return (at: number) => {
        gain.gain.setValueAtTime(1 / 6, at)
        gain.gain.linearRampToValueAtTime(0, at + 3)
        for (const voice of voices) voice.stop(at + 3.05)
      }
    }

    function start(t: number) {
      started = true
      const drone = ctx.createOscillator()
      drone.type = 'triangle'
      drone.frequency.value = D3
      drone.connect(low)
      drone.start(t)
      const wind = ctx.createBufferSource()
      wind.buffer = noise
      wind.loop = true
      const band = filter('bandpass', 520, 0.7)
      const sway = ctx.createOscillator()
      sway.frequency.value = 0.07
      const depth = ctx.createGain()
      depth.gain.value = 220
      sway.connect(depth).connect(band.frequency)
      sway.start(t)
      wind.connect(band).connect(air)
      wind.start(t)
      releases = slots.map((note, i) => hold(t + i * 0.6, note))
      nextChord = t + between(8, 12)
      nextTine = t + between(2, 5)
      nextDrip = t + 0.5
    }

    function setLevel(n: number, t = ctx.currentTime) {
      current = n
      low.gain.setTargetAtTime(n >= 2 ? 0.3 : 0, t, 0.8)
      echoSend.gain.setTargetAtTime(n >= 4 ? 0.6 : 0, t, 0.4)
      air.gain.setTargetAtTime(n >= 5 ? 0.35 : 0, t, 0.8)
    }

    function advance(until: number, now: number) {
      if (!started) start(now)
      while (nextChord < until) {
        const at = Math.max(nextChord, now)
        const slot = Math.floor(Math.random() * 3)
        const scale = current === 8 || current === 0 ? [...rain, F5] : rain
        const note = pick(scale.filter((n) => !slots.includes(n)))
        releases[slot]!(at)
        slots[slot] = note
        releases[slot] = hold(at, note)
        nextChord = at + between(8, 12)
      }
      while (nextTine < until) {
        const at = Math.max(nextTine, now)
        if (current >= 3) {
          const voice = level(1, bus)
          voice.connect(echoSend)
          tine(at, pick(current === 8 ? [...rain, F5] : rain), 0.4, voice)
        }
        nextTine = at + between(2.5, 6)
      }
      while (nextDrip < until) {
        const at = Math.max(nextDrip, now)
        if (current >= 6)
          drip(at, pick(rain) * pick([1, 2]), between(0.15, 0.4), bus)
        // Random gaps keep the bed free of a beat.
        nextDrip = at + between(0.4, 1.6) / (current >= 7 ? 4 : 2)
      }
    }

    return { setLevel, advance }
  }

  return {
    cue,
    /** A new level or screen does not keep the flower of the last one. */
    setLevel(n: number, t = ctx.currentTime) {
      flower?.end(t)
      flower = undefined
      bed.setLevel(n, t)
    },
    /** Schedules the voices without an end up to a time. */
    advance(until: number, now = ctx.currentTime) {
      bed.advance(until, now)
      ring?.advance(until, now)
    },
  }
}

/** The live engine. It is silent until `unlock` runs in a trusted tap. */
export function createAudio() {
  let ctx: AudioContext | undefined
  let synth: ReturnType<typeof createSynth> | undefined
  let timer = 0
  let level = 1
  let muted = false
  let active = !document.hidden
  let disposed = false
  let pending: Cue | undefined
  let water: Extract<Cue, { type: 'ring' }> | undefined

  function pump() {
    if (ctx?.state === 'running') synth?.advance(ctx.currentTime + LOOKAHEAD)
  }

  function sync() {
    if (!ctx || disposed) return
    clearInterval(timer)
    if (muted || !active) {
      pending = undefined
      synth?.cue({ type: 'open' })
      void ctx.suspend().catch(() => {})
      return
    }
    timer = window.setInterval(pump, 1000)
    void ctx
      .resume()
      .then(() => {
        if (muted || !active) return
        pump()
        if (water) synth?.cue(water)
        const cue = pending
        pending = undefined
        if (cue) synth?.cue(cue)
      })
      .catch(() => {})
  }

  return {
    unlock() {
      if (disposed || !active || ctx?.state === 'running') return
      if (!ctx) {
        try {
          ctx = new AudioContext()
        } catch {
          return // The game stays playable without sound.
        }
        synth = createSynth(ctx)
        synth.setLevel(level)
      }
      sync()
    },
    cue(cue: Cue) {
      // Water is a state. It comes back with the sound.
      if (cue.type === 'ring') water = cue
      if (cue.type === 'open') water = undefined
      if (!ctx || muted || !active) return
      if (ctx.state === 'running') synth?.cue(cue)
      // A stopped clock would pile up cues. Keep the last one for the start.
      else if (cue.type !== 'ring' && cue.type !== 'open') pending = cue
    },
    setLevel(n: number) {
      level = n
      synth?.setLevel(n)
    },
    setMuted(value: boolean) {
      muted = value
      sync()
    },
    setActive(value: boolean) {
      active = value
      sync()
    },
    dispose() {
      disposed = true
      clearInterval(timer)
      void ctx?.close().catch(() => {})
    },
  }
}

export type AudioEngine = ReturnType<typeof createAudio>
