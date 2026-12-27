// Renders every sound without a speaker, measures it and draws it.
//
//   pnpm dev --port 5361 &
//   node test/sound.mjs [--url …] [--shot file.png]
import { parseArgs } from 'node:util'

import { chromium } from 'playwright'

const { values: args } = parseArgs({
  options: {
    url: { type: 'string', default: 'http://localhost:5361/' },
    shot: { type: 'string' },
  },
})
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1240, height: 900 } })
await page.goto(args.url)

const result = await page.evaluate(async () => {
  const { SCORE, NOTES } = await import('/src/score.ts')
  const { makeVoices } = await import('/src/sound.ts')
  // The same chance in every run.
  let seed = 7
  Math.random = () => {
    seed = (seed * 48271) % 2147483647
    return seed / 2147483647
  }
  const RATE = 44100

  /** `play` gets the voices and a function that waits on the audio clock. */
  const render = async (seconds, play, garden = 0) => {
    const ctx = new OfflineAudioContext(1, RATE * seconds, RATE)
    const voices = makeVoices(ctx)
    if (garden) voices.garden(garden, false)
    const at = (t, run) => {
      if (t === 0) return run()
      void ctx.suspend(t).then(() => {
        run()
        void ctx.resume()
      })
    }
    play(voices, at)
    return (await ctx.startRendering()).getChannelData(0)
  }

  /**
   * The picture of a moment comes one frame after the call. A contact sound
   * (`true`) must be loudest between this frame and the next one.
   */
  const list = {
    join: [3, (v) => v.join(), true],
    'join again': [
      4,
      (v, at) => {
        v.join()
        at(1, () => v.join())
      },
    ],
    open: [1.6, (v) => v.open(), true],
    step: [1.1, (v) => v.step(1), true],
    'step, wet': [1.4, (v) => v.step(1, true)],
    ripple: [2, (v) => v.ripple()],
    'step, turning': [1.1, (v) => v.step(0.5), true],
    'notch bamboo': [1.6, (v) => v.notch('lift', 1), true],
    'notch lotus': [1.6, (v) => v.notch('boat', 1), true],
    sunflower: [1.6, (v) => v.notch('sun', 1), true],
    fountain: [2.6, (v) => v.fountain()],
    stem: [2.8, (v) => v.stem()],
    cup: [2.9, (v) => v.cup(), true],
    fern: [2.4, (v) => v.fern()],
    butterfly: [3.4, (v) => v.butterfly()],
    petals: [2.4, (v) => v.petals()],
    no: [1.6, (v) => v.no(), true],
    pour: [2.8, (v) => v.pour()],
    bloom: [5, (v) => v.bloom(), true],
    breaks: [3.6, (v) => v.breaks(), true],
    button: [1.4, (v) => v.button(), true],
    near: [
      2.6,
      (v, at) => {
        for (let i = 0; i < 60; i++) at(i * 0.025, () => v.near(i / 60))
      },
    ],
    'water starts, runs, stops': [
      6,
      (v, at) => {
        for (let i = 1; i < 5; i++) at(i * 0.16, () => v.water(i))
        for (let t = 0.8; t < 3.8; t += 0.4) at(t, () => v.pump())
        at(4, () => v.water(0))
      },
    ],
  }
  const beds = {
    'dry garden': [8, (v) => v.garden(0, false)],
    'green garden': [
      8,
      (v, at) => {
        v.garden(0, true)
        for (let t = 0.4; t < 7; t += 0.4) at(t, () => v.pump())
      },
    ],
  }

  const db = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity)
  const top = (data, from = 0, to = data.length) => {
    let [best, where] = [0, from]
    for (let i = from; i < to; i++)
      if (Math.abs(data[i]) > best) [best, where] = [Math.abs(data[i]), i]
    return [best, where]
  }
  const SIZE = 1024
  const spectrum = (data, start) => {
    const re = new Float64Array(SIZE)
    const im = new Float64Array(SIZE)
    for (let i = 0, j = 0; i < SIZE; i++) {
      const hann = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE)
      re[j] = (data[start + i] ?? 0) * hann
      let bit = SIZE >> 1
      for (; j & bit; bit >>= 1) j ^= bit
      j ^= bit
    }
    for (let n = 2; n <= SIZE; n *= 2)
      for (let k = 0; k < n / 2; k++) {
        const a = (-2 * Math.PI * k) / n
        const [c, s] = [Math.cos(a), Math.sin(a)]
        for (let i = k; i < SIZE; i += n) {
          const j = i + n / 2
          const x = re[j] * c - im[j] * s
          const y = re[j] * s + im[j] * c
          re[j] = re[i] - x
          im[j] = im[i] - y
          re[i] += x
          im[i] += y
        }
      }
    return Array.from({ length: SIZE / 2 }, (_, i) => re[i] ** 2 + im[i] ** 2)
  }

  const measure = (data) => {
    const [peak, where] = top(data)
    let jump = 0
    for (let i = 2; i < data.length; i++)
      jump = Math.max(jump, Math.abs(data[i] - 2 * data[i - 1] + data[i - 2]))
    let [all, high, square] = [0, 0, 0]
    const frames = []
    for (let i = 0; i < data.length; i += SIZE / 2) {
      const s = spectrum(data, i)
      frames.push(s)
      s.forEach((e, k) => {
        all += e
        if ((k * RATE) / SIZE > 4000) high += e
      })
    }
    for (const x of data) square += x * x
    return {
      frames,
      peak: db(peak),
      peakMs: (where / RATE) * 1000,
      first: db(top(data, 0, Math.round(RATE * 0.014))[0]),
      last: db(top(data, data.length - 900)[0]),
      jump,
      high: (100 * high) / all,
      rms: db(Math.sqrt(square / data.length)),
    }
  }

  const rows = []
  const waves = {}
  for (const [name, [seconds, play, isContact]] of Object.entries({
    ...list,
    ...beds,
  })) {
    const data = await render(seconds, play)
    waves[name] = data
    rows.push({ name, data, isContact, isBed: name in beds, ...measure(data) })
  }

  const ending = await render(11, (v, at) => {
    SCORE.forEach((t, i) => at(t, () => v.phrase(i)))
  })
  rows.push({ name: 'finale', data: ending, ...measure(ending) })
  if (NOTES.length !== SCORE.length) throw Error('A petal is missing its note')
  // Subtract the same wind and chord to test each bell's decay in isolation.
  const beforeKeys = seed
  const backing = await render(6, (v) => v.garden(3, true, true))
  seed = beforeKeys
  const withKeys = await render(6, (v, at) => {
    v.garden(3, true, true)
    SCORE.forEach((_, i) => at(i * 0.32, () => v.petal(i)))
  })
  const keys = withKeys.map((sample, i) => sample - backing[i])
  for (const [i, t] of SCORE.entries()) {
    for (const [wave, start] of [
      [ending, t],
      [keys, i * 0.32],
    ]) {
      const [peak] = top(
        wave,
        Math.floor(start * RATE),
        Math.floor((start + 0.12) * RATE),
      )
      if (db(peak) < -30) throw Error(`Silent petal ${i + 1}`)
    }
  }
  rows.push({ name: 'play the petals', data: keys, ...measure(keys) })
  const dry = await render(4, (v, at) => {
    v.water(5)
    at(0.9, () => v.garden(1, false))
  })
  const wind = await render(4, (v) => v.garden(1, false))
  if (measure(dry.slice(-RATE)).rms > measure(wind.slice(-RATE)).rms + 3)
    throw Error('The previous stream is still audible')

  // The worst five together: all groups of five, then the real chain.
  const names = Object.keys(list).filter((n) => !/again|turning|near/.test(n))
  const short = names.map((n) => waves[n].subarray(0, RATE * 0.12))
  let worst = { peak: 0, group: [] }
  const search = (from, group, sum) => {
    if (group.length === 5) {
      const [peak] = top(sum)
      if (peak > worst.peak) worst = { peak, group }
      return
    }
    for (let i = from; i < names.length; i++)
      search(
        i + 1,
        [...group, i],
        sum.map((x, k) => x + (short[i][k] ?? 0)),
      )
  }
  search(0, [], new Float32Array(short[0].length))
  const group = worst.group.map((i) => names[i])
  const mix = await render(5, (v, at) => {
    for (const name of group) list[name][1](v, at)
  })
  const crowd = await render(5, (v, at) => {
    v.garden(0, true)
    for (const [name, [, play]] of Object.entries(list))
      if (names.includes(name)) play(v, at)
  })
  rows.push({ name: 'the worst five', data: mix, ...measure(mix) })
  rows.push({ name: 'all together', data: crowd, ...measure(crowd) })

  // The same step again and again, and all gardens.
  const steps = []
  for (let i = 0; i < 12; i++)
    steps.push(
      measure(
        await render(0.5, (v) => {
          for (let k = 0; k < i % 3; k++) Math.random()
          v.step(1)
        }),
      ).peak,
    )
  const joins = []
  for (let g = 1; g < window.winkwater.levels.length; g++)
    joins.push(measure(await render(1, (v) => v.join(), g)).peak)

  const canvas = document.createElement('canvas')
  const [W, H] = [400, 100]
  canvas.width = 3 * (W + 10)
  canvas.height = Math.ceil(rows.length / 3) * (H + 26)
  canvas.id = 'waves'
  canvas.style.cssText = 'position:fixed;inset:0;z-index:99'
  const g = canvas.getContext('2d')
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, canvas.width, canvas.height)
  rows.forEach(({ name, data, frames, isBed }, n) => {
    g.save()
    g.translate((n % 3) * (W + 10), Math.floor(n / 3) * (H + 26))
    g.fillStyle = '#222222'
    g.font = '12px sans-serif'
    const zoom = isBed ? 20 : 2
    g.fillText(`${name} · ${data.length / RATE} s · wave ×${zoom}`, 4, 14)
    g.fillStyle = '#f2f4f8'
    g.fillRect(0, 20, W, 46)
    g.fillStyle = '#2b6cb0'
    for (let x = 0; x < W; x++) {
      const step = data.length / W
      let [lo, hi] = [0, 0]
      for (let i = Math.floor(x * step); i < (x + 1) * step; i++) {
        lo = Math.min(lo, data[i])
        hi = Math.max(hi, data[i])
      }
      const y = (v) => 43 - Math.max(-1, Math.min(1, v * zoom)) * 23
      g.fillRect(x, y(hi), 1, Math.max(1, y(lo) - y(hi)))
    }
    // 60 Hz to 16 kHz, from the bottom to the top.
    for (let x = 0; x < W; x += 2) {
      const s = frames[Math.floor((x / W) * frames.length)]
      for (let y = 0; y < 54; y += 2) {
        const hz = 60 * (16000 / 60) ** (1 - y / 54)
        const e = s[Math.min(SIZE / 2 - 1, Math.round((hz * SIZE) / RATE))]
        const k = Math.max(
          0,
          Math.min(1, (10 * Math.log10(e + 1e-9) + 50) / 80),
        )
        g.fillStyle = `hsl(${260 - 220 * k} 80% ${8 + 60 * k}%)`
        g.fillRect(x, 68 + y, 2, 2)
      }
    }
    g.restore()
  })
  document.body.append(canvas)
  return {
    rows: rows.map(({ data: _, frames: __, ...row }) => row),
    group,
    sum: db(worst.peak),
    steps,
    joins,
  }
})
if (args.shot) await page.locator('#waves').screenshot({ path: args.shot })
await browser.close()

const problems = []
const check = (isGood, text) => isGood || problems.push(text)
const f = (x, n = 1) => x.toFixed(n).padStart(7)
console.log(
  'sound'.padEnd(27),
  'peak dB | peak ms | first dB | last dB | jump | >4 kHz % | rms dB',
)
for (const r of result.rows) {
  console.log(
    r.name.padEnd(27),
    f(r.peak),
    f(r.peakMs),
    f(r.first),
    f(r.last),
    f(r.jump, 4),
    f(r.high, 2),
    f(r.rms),
  )
  check(r.peak < -0.9, `${r.name}: too near to the limit`)
  check(r.isBed || r.first < -50, `${r.name}: a click at the start`)
  check(
    r.isBed || r.name === 'all together' || r.last < -60,
    `${r.name}: a click at the end`,
  )
  check(r.jump < 0.06, `${r.name}: a jump in the wave`)
  check(r.high < 2, `${r.name}: too sharp`)
  check(
    !r.isContact || (r.peakMs > 16.6 && r.peakMs < 33.4),
    `${r.name}: the peak is not in the frame after the picture`,
  )
  check(!r.isBed || r.rms < -45, `${r.name}: too loud for a background`)
}
const range = (list) =>
  `${Math.min(...list).toFixed(1)} … ${Math.max(...list).toFixed(1)} dB`
console.log(`worst five: ${result.group.join(', ')}`)
console.log(`  plain sum ${result.sum.toFixed(1)} dB`)
console.log(`twelve steps: ${range(result.steps)}`)
console.log(`join in the other gardens: ${range(result.joins)}`)
for (const problem of problems) console.log(`✖ ${problem}`)
if (!problems.length) console.log('✔ all sounds')
process.exit(problems.length ? 1 : 0)
