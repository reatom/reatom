/**
 * Every sound is made here, from wood, drops and air. No files.
 *
 * `makeVoices` works on any audio context, so a test can render it without a
 * speaker. The rest of the file is the living sound of the page.
 */

import { NOTES } from './score.ts'

/** Five notes that fit together in any order. */
const SCALE = [0, 2, 4, 7, 9]
/** The lowest note of each garden. The last one comes home to the first. */
const ROOTS = [60, 62, 65, 58, 63, 60, 55, 57, 62, 55, 60]
/**
 * A sound starts a little later than now. The picture of the moment is on the
 * screen only one frame after the call, and the sound must not come before it.
 */
const SOON = 0.014
/** Wind, bubbles and quiet notes are planned so far ahead. */
const AHEAD = 0.9
const PUMP_MS = 400
const FADE = 0.03

const hertz = (note: number) => 440 * 2 ** ((note - 69) / 12)
const between = (a: number, b: number) => a + Math.random() * (b - a)
const vary = (x: number, by: number) => x * between(1 - by, 1 + by)

interface Tone {
  at?: number
  loud: number
  long: number
  attack?: number
  type?: OscillatorType
  /** The tone starts here, in half steps from the note, and slides to it. */
  from?: number
  slide?: number
  /** How much of it goes into the room. */
  room?: number
}

export const makeVoices = (ctx: BaseAudioContext) => {
  let root = ROOTS[0]
  let isGreen = false
  let flow = 0
  let nextBubble = 0
  let nextNote = 0
  let lastJoin = -Infinity
  let lastStop = -Infinity
  let lastStep = 0
  let lastRipple = -Infinity
  let lastPetal = -Infinity
  let inFinale = false

  const gain = (value: number, to: AudioNode) => {
    const node = ctx.createGain()
    node.gain.value = value
    node.connect(to)
    return node
  }
  const filter = (type: BiquadFilterType, hz: number, q: number) => {
    const node = ctx.createBiquadFilter()
    node.type = type
    node.frequency.value = hz
    node.Q.value = q
    return node
  }

  // All sounds meet here. Quiet sums pass unchanged, loud ones bend softly and
  // never go over 0.9.
  const master = gain(1, ctx.destination)
  const soft = ctx.createWaveShaper()
  soft.curve = Float32Array.from({ length: 4097 }, (_, i) => {
    const x = (i / 2048 - 1) * 2
    const over = Math.max(0, Math.abs(x) - 0.6)
    return Math.sign(x) * (Math.abs(x) - over + 0.3 * Math.tanh(over / 0.3))
  })
  soft.connect(master)
  const warm = filter('lowpass', 4200, 0.5)
  warm.connect(gain(0.5, soft))
  const bus = gain(1, warm)

  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const grains = noise.getChannelData(0)
  for (let i = 0; i < grains.length; i++) grains[i] = Math.random() * 2 - 1

  // A small wooden room.
  const space = ctx.createConvolver()
  const echo = ctx.createBuffer(1, ctx.sampleRate * 0.9, ctx.sampleRate)
  const tail = echo.getChannelData(0)
  for (let i = 0, last = 0; i < tail.length; i++) {
    const t = i / tail.length
    last += (Math.random() * 2 - 1 - last) * 0.18
    tail[i] = last * Math.min(1, t * 60) * Math.exp(-t * 5) * (1 - t) ** 2
  }
  space.buffer = echo
  space.connect(gain(0.5, bus))

  const start = (at: number) => ctx.currentTime + SOON + at
  const degree = (n: number) =>
    root + SCALE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)

  /** Begins and ends at zero, so nothing clicks. */
  const envelope = (
    t: number,
    loud: number,
    attack: number,
    long: number,
    room: number,
    to: AudioNode,
  ) => {
    const node = gain(0, to)
    node.gain.setValueAtTime(0, t)
    node.gain.linearRampToValueAtTime(loud, t + attack)
    node.gain.exponentialRampToValueAtTime(loud / 1000, t + long - 0.01)
    node.gain.linearRampToValueAtTime(0, t + long)
    if (room) node.connect(gain(room, space))
    return node
  }

  const tone = (
    note: number,
    {
      at = 0,
      loud,
      long,
      attack = 0.004,
      type = 'sine',
      from = 0,
      slide = 0.05,
      room = 0.3,
    }: Tone,
    to: AudioNode = bus,
  ) => {
    const t = start(at)
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(hertz(note + from), t)
    if (from) osc.frequency.exponentialRampToValueAtTime(hertz(note), t + slide)
    osc.connect(envelope(t, loud, attack, long, room, to))
    osc.start(t)
    osc.stop(t + long)
  }

  /** Noise through a narrow door: a knock, a leaf, a breath. */
  const air = (
    [from, to]: [number, number],
    { at = 0, loud, long, attack = long / 2, room = 0.2 }: Tone,
    q = 1.2,
  ) => {
    const t = start(at)
    const source = ctx.createBufferSource()
    source.buffer = noise
    source.loop = true
    const band = filter('bandpass', from, q)
    band.frequency.setValueAtTime(from, t)
    band.frequency.exponentialRampToValueAtTime(to, t + long)
    source.connect(band)
    band.connect(envelope(t, loud, attack, long, room, bus))
    source.start(t, between(0, 2))
    source.stop(t + long)
  }

  /** A wooden bar: the note, and a short partial far above it. */
  const wood = (note: number, loud: number, at = 0, long = 0.5) => {
    tone(note, { at, loud, long })
    tone(note + 23.7, { at, loud: loud * 0.16, long: 0.07, room: 0.1 })
  }
  /** A hollow bell with a bright attack and a much softer sustained octave. */
  const bell = (note: number, loud: number, at = 0, long = 1.7) => {
    tone(note, { at, loud, long, attack: 0.012, room: 0.62 })
    tone(note + 12.04, {
      at,
      loud: loud * 0.29,
      long: long * 0.58,
      attack: 0.016,
    })
    tone(note + 19.1, { at, loud: loud * 0.13, long: 0.23, room: 0.48 })
  }
  /** Two things of wood touch. */
  const knock = (loud: number, at = 0) => {
    tone(root - 12, { at, loud, long: 0.16, from: 5, slide: 0.03, room: 0.2 })
    air([700, 380], { at, loud: loud * 0.8, long: 0.045, attack: 0.003 })
  }
  /** A drop closes its bubble, so its note goes up. */
  const drop = (note: number, loud: number, at = 0, to: AudioNode = bus) =>
    tone(note, { at, loud, long: 0.17, from: -9, slide: 0.055, room: 0.35 }, to)
  /** A soft chord that comes and goes. */
  const breath = (notes: number[], loud: number, at: number, long: number) => {
    for (const n of notes)
      for (const off of [-0.05, 0.05])
        tone(degree(n) + off, {
          at,
          loud,
          long,
          attack: long * 0.25,
          room: 0.4,
        })
  }

  // ---------------------------------------------------- sounds without an end

  const loop = (hz: number, q: number, to: AudioNode) => {
    const source = ctx.createBufferSource()
    source.buffer = noise
    source.loop = true
    const band = filter('bandpass', hz, q)
    source.connect(band)
    band.connect(to)
    source.start(0, between(0, 2))
    return band
  }
  const sway = (hz: number, by: number, to: AudioParam) => {
    const osc = ctx.createOscillator()
    osc.frequency.value = hz
    const depth = ctx.createGain()
    depth.gain.value = by
    osc.connect(depth)
    depth.connect(to)
    osc.start()
  }
  const wind = gain(0, bus)
  sway(0.09, 90, loop(330, 1.2, wind).frequency)
  const stream = gain(0, bus)
  sway(0.6, 120, loop(620, 0.9, gain(0.3, stream)).frequency)
  const meadow = gain(0, bus)
  const chord = [0, 3, 5].map((n, i) => {
    const osc = ctx.createOscillator()
    osc.detune.value = i * 4 - 4
    const level = gain(0.5, meadow)
    sway(0.05 + i * 0.03, 0.3, level.gain)
    osc.connect(level)
    osc.start()
    return { osc, n }
  })
  const search = ctx.createOscillator()
  const searching = gain(0, bus)
  search.connect(searching)
  search.start()

  const glide = (param: AudioParam, to: number, slow: number, at = 0) =>
    param.setTargetAtTime(to, ctx.currentTime + at, slow)

  return {
    master,

    /** The air of a garden: pale wind when it is dry, a warm chord when green. */
    garden(index: number, green: boolean, finale = false) {
      inFinale = finale
      if (finale || !green) {
        flow = 0
        glide(stream.gain, 0, 0.16)
        lastPetal = -Infinity
      }
      root = finale ? ROOTS[0] : ROOTS[index % ROOTS.length]
      isGreen = green
      nextNote = ctx.currentTime + (finale ? 9 : 2.5)
      for (const { osc, n } of chord)
        glide(osc.frequency, hertz(degree(n)), 0.3)
      glide(wind.gain, green ? 0.008 : 0.022, 0.8)
      glide(meadow.gain, green ? 0.005 : 0, 0.8)
    },
    /** Plans the bubbles and the notes that come by chance. */
    pump(until = ctx.currentTime + AHEAD) {
      const now = ctx.currentTime
      for (; nextBubble < until; nextBubble += between(0.14, 0.5)) {
        if (!flow || nextBubble < now) nextBubble = Math.max(nextBubble, now)
        if (flow)
          drop(
            degree(Math.floor(between(5, 10))),
            between(0.1, 0.3),
            nextBubble - now,
            stream,
          )
      }
      for (; nextNote < until; nextNote += between(2.5, 6)) {
        nextNote = Math.max(nextNote, now)
        if (isGreen)
          tone(degree(Math.floor(between(3, 9))), {
            at: nextNote - now,
            loud: between(0.01, 0.018),
            long: 1.4,
            attack: 0.02,
            room: 0.8,
          })
      }
    },
    /** `tiles` is how much of the way has water now. */
    water(tiles: number, before = flow) {
      flow = tiles
      glide(stream.gain, tiles ? 0.05 + 0.012 * Math.min(5, tiles) : 0, 0.15)
      if (tiles > before) drop(degree(2 + (tiles % 8)), vary(0.075, 0.15))
      else if (tiles < before && ctx.currentTime - lastStop > 0.5) {
        lastStop = ctx.currentTime
        drop(degree(3), 0.08)
        drop(degree(1), 0.06, 0.11)
        drop(degree(0), 0.04, 0.25)
      }
    },
    /** One tone that climbs the scale. It lives only while the finger moves. */
    near(warmth: number) {
      const now = ctx.currentTime
      searching.gain.cancelScheduledValues(now)
      glide(search.frequency, hertz(degree(Math.round(warmth * 5))), 0.035)
      glide(searching.gain, 0.034 * warmth ** 1.5, 0.05)
      glide(searching.gain, 0, 0.07, 0.12)
    },

    /** The best sound of the game: two pieces of wood become one, and sing. */
    join() {
      const isAgain = ctx.currentTime - lastJoin < 1.5
      lastJoin = ctx.currentTime
      knock(isAgain ? 0.13 : 0.2)
      wood(degree(5), isAgain ? 0.1 : 0.17, 0, 0.9)
      if (isAgain) return
      wood(degree(3), 0.09, 0, 0.9)
      wood(degree(7), 0.12, 0.09, 1)
      wood(degree(8), 0.1, 0.18, 1.1)
      wood(degree(10), 0.085, 0.29, 1.5)
      breath([0, 3, 5], 0.014, 0.06, 1.9)
    },
    open() {
      knock(0.07)
      wood(degree(3), vary(0.065, 0.1), 0, 0.3)
      wood(degree(1), 0.045, 0.08, 0.35)
    },
    /** Never the same note twice. `force` is small when Wink only turns. */
    step(force = 1, wet = false) {
      lastStep = (lastStep + (Math.random() < 0.5 ? 1 : 2)) % 3
      const loud = vary(0.057, 0.15) * force
      if (wet) {
        drop(degree(3 + lastStep), loud * 0.75)
        air([1200, 560], { loud: loud * 0.85, long: 0.14, attack: 0.006 })
        return
      }
      const note = degree([3, 5, 4][lastStep]) + between(-0.15, 0.15)
      tone(note, { loud, long: 0.11, from: 3, slide: 0.02, room: 0.15 })
      const hz = between(650, 950)
      air([hz, hz * 0.6], { loud: loud * 0.7, long: 0.035, attack: 0.003 })
    },
    /** The tap and a quiet answer from the far rim. */
    ripple() {
      if (ctx.currentTime - lastRipple < 0.11) return
      lastRipple = ctx.currentTime
      drop(degree(3), 0.12)
      air([550, 1100], { loud: 0.033, long: 0.42, attack: 0.024 })
      bell(degree(8), 0.046, 0.14, 0.72)
      drop(degree(10), 0.027, 0.31)
    },
    fountain() {
      drop(degree(0), 0.13)
      air([260, 900], { loud: 0.09, long: 0.8, attack: 0.09 })
      for (let i = 1; i < 6; i++)
        drop(degree(i + 1), 0.09 - i * 0.008, 0.02 + i * 0.06 + i * i * 0.006)
      breath([0, 3], 0.018, 0.05, 1.3)
    },
    /** It needs 0.9 seconds to the other side, and then it touches. */
    stem() {
      for (let i = 0; i < 6; i++)
        tone(degree(i), {
          at: 0.9 * (1 - Math.sqrt(1 - i / 6.5)),
          loud: 0.045 + i * 0.006,
          long: 0.3,
          type: 'triangle',
          from: -2,
          attack: 0.012,
        })
      wood(degree(7), 0.11, 0.9, 0.7)
      drop(degree(5), 0.06, 0.9)
    },
    cup() {
      for (let i = 0; i < 6; i++)
        drop(degree(i + 2), 0.12 - i * 0.012, i * 0.075 + i * i * 0.008)
      tone(degree(10), { at: 0.6, loud: 0.05, long: 1.1, room: 0.6 })
    },
    /** It rolls out in 0.6 seconds and lies down. */
    fern() {
      for (let i = 0; i < 5; i++) {
        const at = 0.6 * (1 - Math.sqrt(1 - i / 5))
        wood(degree(i + 1), 0.075, at, 0.22)
        air([900, 1300], { at, loud: 0.05, long: 0.06, attack: 0.004 })
      }
      knock(0.09, 0.6)
      wood(degree(5), 0.08, 0.6, 0.6)
    },
    /** A part comes to its next place: bamboo, lotus or sunflower. */
    notch(kind: string, value: number) {
      const n = ((value % 4) + 4) % 4
      if (kind === 'lift') {
        // A tube sounds hollow.
        const note = degree(n * 3 - 2)
        tone(note, { loud: 0.17, long: 0.3, from: 2, slide: 0.02 })
        tone(note + 19, { loud: 0.04, long: 0.12 })
        air([620, 420], { loud: 0.1, long: 0.04, attack: 0.003 })
      } else if (kind === 'boat') {
        wood(degree(n), 0.11, 0, 0.35)
        drop(degree(n + 3), 0.07)
      } else {
        // The stalk creaks quickly, then slower, as it turns.
        for (const [i, at] of [0, 0.03, 0.075, 0.15, 0.27].entries())
          wood(degree(1 + i) + between(-0.1, 0.1), 0.085 - i * 0.012, at, 0.13)
      }
    },
    /** The wings beat, and a small tune flies in a bow. */
    butterfly() {
      for (let i = 0; i < 5; i++)
        air([500, 850], { at: i * 0.419, loud: 0.05, long: 0.16, attack: 0.05 })
      const tune = [5, 7, 8, 10, 9, 8, 7]
      for (const [i, n] of tune.entries())
        wood(degree(n), 0.085 - i * 0.006, i * 0.21, 0.7)
    },
    /** The closed flower in the path opens and is a floor. */
    petals() {
      for (const [i, n] of [0, 2, 3, 5].entries())
        tone(degree(n), {
          at: i * 0.12,
          loud: 0.075,
          long: 0.8,
          type: 'triangle',
          attack: 0.015,
        })
      air([400, 800], { loud: 0.04, long: 0.7, attack: 0.2 })
      knock(0.07, 0.7)
    },
    /** "Not yet." Two small soft notes, like a shake of the head. */
    no() {
      tone(degree(2), { loud: 0.085, long: 0.18, attack: 0.008, from: 0.6 })
      tone(degree(1), {
        at: 0.15,
        loud: 0.075,
        long: 0.26,
        attack: 0.01,
        from: 0.6,
      })
    },
    /** The first drop leaves the spout after 0.26 seconds. */
    pour() {
      air([800, 520], { at: 0.26, loud: 0.07, long: 1.1, attack: 0.12 })
      for (let i = 0; i < 12; i++)
        drop(
          degree(Math.floor(between(3, 9))),
          between(0.03, 0.06),
          0.27 + i * 0.075 + between(0, 0.03),
        )
    },
    /** The flower opens at once. Then green runs to the end of the garden. */
    bloom() {
      knock(0.17)
      bell(degree(3), 0.09, 0, 1.2)
      for (const [i, n] of [0, 2, 5, 9, 8, 7].entries())
        bell(degree(n), 0.105 - i * 0.009, i * 0.125, 1.55)
      air([440, 1300], { at: 0.2, loud: 0.036, long: 1.6, attack: 0.54 })
      breath([0, 2, 3, 5], 0.018, 0.1, 3.6)
      for (const [i, n] of [8, 10, 9, 8, 5].entries())
        drop(degree(n), 0.042 * (1 - i / 6), 0.92 + i * 0.21)
    },
    /** The score runs on the picture clock. Leaving the scene stops the phrase. */
    phrase(i: number) {
      if (i === 0) nextNote = ctx.currentTime + 9
      const end = i === NOTES.length - 1
      bell(degree(NOTES[i]), end ? 0.135 : 0.105, 0, end ? 3.2 : 1.65)
      if (i === 0 || i === 3 || i === 6 || end) {
        const chord =
          i === 3 ? [-3, 0, 4] : i === 6 ? [-2, 1, 3] : [-5, 0, 2, 3]
        breath(chord, 0.018, 0, end ? 4.2 : 2.45)
        tone(degree(chord[0]), {
          loud: 0.082,
          long: 2,
          attack: 0.055,
          room: 0.55,
        })
      }
      // A low pluck answers in the spaces between the longer notes.
      if ([2, 3, 5, 7, 8, 9].includes(i)) {
        const answer = i === 3 ? 4 : i === 7 || i === 9 ? 1 : 2
        bell(degree(answer), 0.044, 0.22, 1.1)
        tone(degree(answer - 5), {
          at: 0.22,
          loud: 0.034,
          long: 1.45,
          attack: 0.03,
        })
      }
      if (end) {
        air([540, 1550], { loud: 0.038, long: 1.8, attack: 0.4 })
        bell(degree(10), 0.038, 0.06, 2.3)
      }
    },
    petal(i: number) {
      if (!inFinale || ctx.currentTime - lastPetal < 0.065) return
      lastPetal = ctx.currentTime
      bell(degree(NOTES[i]), 0.12)
      drop(degree(NOTES[i] + 5), 0.037, 0.04)
    },
    /** The title comes apart and falls asleep. */
    breaks() {
      knock(0.18)
      knock(0.1, 0.09)
      for (const [i, n] of [7, 5, 3, 2, 0].entries())
        tone(degree(n), {
          at: 0.05 + i * 0.3 + i * i * 0.02,
          loud: 0.08 - i * 0.011,
          long: 0.9,
          attack: 0.02,
          room: 0.6,
        })
      air([700, 260], { at: 0.05, loud: 0.05, long: 2, attack: 0.3 })
    },
    button() {
      drop(degree(5), 0.09)
      wood(degree(3), 0.06, 0, 0.16)
    },
  }
}
export type Voices = ReturnType<typeof makeVoices>

// ------------------------------------------------------------ the living sound

let context: AudioContext | null = null
let voices: Voices | null = null
let isOn = true
/** Until this time a sound may wait for a context that is waking up. */
let waking = 0
let timer: ReturnType<typeof setInterval> | undefined
let rest: ReturnType<typeof setTimeout> | undefined
/** What the garden is now. A new context starts from it. */
const now = { index: 0, isGreen: true, tiles: 0, finale: false }

const fade = (to: number) =>
  voices?.master.gain.setTargetAtTime(to, context!.currentTime, FADE / 3)

/** Goes silent first, then stops the clock. */
const sleepSound = () => {
  clearInterval(timer)
  clearTimeout(rest)
  timer = undefined
  waking = 0
  fade(0)
  const sleeper = context
  rest = setTimeout(() => void sleeper?.suspend(), FADE * 3000)
}

/** Call it in every touch: a browser allows sound only then. */
export const wakeSound = () => {
  if (!isOn || document.hidden) return
  if (context?.state === 'running' && timer) return
  if (!context) {
    context = new AudioContext()
    voices = makeVoices(context)
    voices.garden(now.index, now.isGreen, now.finale)
    document.addEventListener('visibilitychange', onVisible)
  }
  clearTimeout(rest)
  waking = performance.now() + 500
  void context.resume().catch(() => {})
  fade(1)
  voices!.water(now.tiles, now.tiles)
  timer ??= setInterval(() => {
    if (context?.state === 'running') voices?.pump()
  }, PUMP_MS)
}
const onVisible = () => (document.hidden ? sleepSound() : wakeSound())

/** The game leaves the page. */
export const stopSound = () => {
  sleepSound()
  clearTimeout(rest)
  document.removeEventListener('visibilitychange', onVisible)
  const old = context
  setTimeout(() => void old?.close(), FADE * 3000)
  context = voices = null
}

/** Turning it on must happen in a touch. Before the first touch it only notes. */
export const setSound = (value: boolean) => {
  if (value === isOn) return
  isOn = value
  if (value) wakeSound()
  // A note cut short by mute must not resume halfway through another song.
  else if (context) stopSound()
}

export const setGarden = (index: number, isGreen: boolean, finale = false) => {
  // A dry garden is a new one. Its water begins again.
  if (!isGreen || finale) now.tiles = 0
  Object.assign(now, { index, isGreen, finale })
  voices?.garden(index, isGreen, finale)
}

/** A sound that comes too late is worse than none. */
const live = () =>
  timer && (context?.state === 'running' || performance.now() < waking)
    ? voices
    : null

/** One function for each moment of the game. The stage calls them. */
export const sounds = {
  near: (warmth: number) => live()?.near(warmth),
  join: () => live()?.join(),
  open: () => live()?.open(),
  step: (force: number, wet: boolean) => live()?.step(force, wet),
  ripple: () => live()?.ripple(),
  phrase: (i: number) => live()?.phrase(i),
  petal: (i: number) => live()?.petal(i),
  water: (tiles: number) => {
    if (tiles === now.tiles) return
    const before = now.tiles
    now.tiles = tiles
    live()?.water(tiles, before)
  },
  fountain: () => live()?.fountain(),
  stem: () => live()?.stem(),
  cup: () => live()?.cup(),
  fern: () => live()?.fern(),
  notch: (kind: string, value: number) => live()?.notch(kind, value),
  butterfly: () => live()?.butterfly(),
  petals: () => live()?.petals(),
  no: () => live()?.no(),
  pour: () => live()?.pour(),
  bloom: () => live()?.bloom(),
  breaks: () => live()?.breaks(),
  button: () => live()?.button(),
}
