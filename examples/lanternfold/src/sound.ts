/** Every sound is made here, from a few oscillators. No files. */

const SCALE = [0, 2, 4, 7, 9]
const CHORDS = [
  [0, 7, 16],
  [-3, 4, 12],
  [-7, 5, 9],
  [-5, 2, 11],
]

let context: AudioContext | null = null
let master: GainNode
let echo: DelayNode
let root = 60
let on = true
let bar = 0
let nextBar = 0
let timer: ReturnType<typeof setInterval> | undefined

const hertz = (note: number) => 440 * 2 ** ((note - 69) / 12)

/** Browsers allow sound only after a touch. */
export const wakeSound = () => {
  if (!context) {
    context = new AudioContext()
    master = context.createGain()
    master.gain.value = on ? 0.85 : 0
    const soft = context.createDynamicsCompressor()
    master.connect(soft).connect(context.destination)
    echo = context.createDelay(1)
    echo.delayTime.value = 0.34
    const back = context.createGain()
    back.gain.value = 0.36
    const dark = context.createBiquadFilter()
    dark.type = 'lowpass'
    dark.frequency.value = 1800
    echo.connect(dark).connect(back).connect(echo)
    dark.connect(master)
    nextBar = context.currentTime + 0.3
    timer ??= setInterval(music, 400)
  }
  if (context.state !== 'running' && !document.hidden) void context.resume()
}

/** The end of the music, when the game leaves the page. */
export const stopSound = () => {
  clearInterval(timer)
  timer = undefined
  void context?.close()
  context = null
  bar = 0
}

export const setSound = (value: boolean) => {
  on = value
  if (context)
    master.gain.setTargetAtTime(value ? 0.85 : 0, context.currentTime, 0.08)
}

export const setKey = (key: number) => {
  root = 57 + key
  while (root > 63) root -= 12
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!context) return
    if (document.hidden) void context.suspend()
    else {
      nextBar = Math.max(nextBar, context.currentTime + 0.2)
      void context.resume()
    }
  })
}

interface Tone {
  note: number
  at?: number
  long?: number
  loud?: number
  type?: OscillatorType
  attack?: number
  wet?: number
  slide?: number
}

const tone = ({
  note,
  at = 0,
  long = 0.6,
  loud = 0.2,
  type = 'sine',
  attack = 0.006,
  wet = 0.35,
  slide = 0,
}: Tone) => {
  if (!context || !on) return
  const start = context.currentTime + at
  const osc = context.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(hertz(note), start)
  if (slide) {
    osc.frequency.exponentialRampToValueAtTime(
      hertz(note + slide),
      start + long,
    )
  }
  const gain = context.createGain()
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(loud, start + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + long)
  osc.connect(gain)
  gain.connect(master)
  if (wet) {
    const send = context.createGain()
    send.gain.value = wet
    gain.connect(send).connect(echo)
  }
  osc.start(start)
  osc.stop(start + long + 0.05)
}

/** A plucked note of a music box: a tone and a short high partial. */
const pluck = (note: number, loud = 0.16, at = 0) => {
  tone({ note, loud, long: 1.3, at })
  tone({ note: note + 24, loud: loud * 0.22, long: 0.35, at })
  tone({ note: note + 12, loud: loud * 0.3, long: 0.7, type: 'triangle', at })
}

const degree = (n: number) =>
  root + SCALE[((n % 5) + 5) % 5]! + 12 * Math.floor(n / 5)

const music = () => {
  if (!context || context.state !== 'running' || !on) return
  if (context.currentTime < nextBar - 0.5) return
  const at = nextBar - context.currentTime
  const chord = CHORDS[bar % CHORDS.length]!
  for (const [i, step] of chord.entries()) {
    for (const off of [-0.06, 0.06]) {
      tone({
        note: root - 12 + step + off,
        at,
        long: 8.6,
        attack: 2.6,
        loud: i === 0 ? 0.05 : 0.032,
        type: i === 0 ? 'triangle' : 'sine',
        wet: 0.2,
      })
    }
  }
  for (let beat = 0; beat < 8; beat++) {
    if (Math.random() < 0.42) {
      const step = chord[Math.floor(Math.random() * 3)]!
      pluck(root + 12 + step, 0.028 + Math.random() * 0.02, at + beat * 0.86)
    }
  }
  bar++
  nextBar += 6.9
}

export const play = {
  step(height: number) {
    tone({
      note: degree(Math.round(height)) - 12 + (Math.random() < 0.5 ? 0 : 7),
      loud: 0.11,
      long: 0.12,
      type: 'triangle',
      wet: 0.1,
    })
    tone({
      note: 96 + Math.random() * 4,
      loud: 0.022,
      long: 0.03,
      type: 'square',
      wet: 0,
    })
  },
  notch(value: number) {
    pluck(degree(5 + value), 0.17)
  },
  snap() {
    tone({
      note: root - 12,
      loud: 0.16,
      long: 0.25,
      type: 'triangle',
      wet: 0.1,
    })
  },
  joined() {
    for (const [i, n] of [5, 7, 9, 12].entries())
      pluck(degree(n), 0.13, i * 0.07)
  },
  no() {
    tone({ note: root + 3, loud: 0.09, long: 0.14, type: 'triangle' })
    tone({ note: root, loud: 0.09, long: 0.2, at: 0.15, type: 'triangle' })
  },
  hello() {
    tone({ note: root + 24, loud: 0.07, long: 0.13, slide: 7, wet: 0.2 })
    tone({
      note: root + 28,
      loud: 0.07,
      long: 0.16,
      at: 0.16,
      slide: 5,
      wet: 0.2,
    })
  },
  spark() {
    for (const [i, n] of [10, 12, 14, 17].entries())
      pluck(degree(n), 0.08, i * 0.06)
  },
  plate() {
    tone({ note: root - 5, loud: 0.2, long: 0.3, type: 'triangle' })
    pluck(degree(7), 0.12, 0.1)
  },
  win() {
    for (const [i, n] of [0, 2, 4, 5, 7, 9, 10, 12, 14, 15].entries()) {
      pluck(degree(n), 0.15, i * 0.11)
    }
    for (const n of [0, 7, 12, 16]) {
      tone({ note: root + n, at: 1.1, long: 4.5, attack: 0.5, loud: 0.06 })
    }
  },
  tap() {
    pluck(degree(7), 0.07)
  },
}
