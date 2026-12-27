/**
 * Compares the speed with the baseline kernel, in alternating processes. The
 * ratio is current / baseline of the fastest runs. Run it on a quiet machine.
 */
import { execFileSync } from 'node:child_process'

import { kernel } from './build.mjs'

const scenarios = (R) => {
  const { atom, computed, action, notify } = R
  const diamond = () => {
    const a = atom(0)
    const b = computed(() => a() + 1)
    const c = computed(() => a() + 1)
    const d = computed(() => b() + c())
    const e = computed(() => d() + 1)
    const f = computed(() => d() + e())
    return [a, computed(() => f() + e())]
  }
  const [head, tail] = diamond()
  tail.subscribe(() => {})
  const [coldHead, coldTail] = diamond()
  const wide = atom(0)
  for (let i = 0; i < 500; i++) computed(() => wide() + i).subscribe(() => {})
  const list = Array.from({ length: 300 }, (_, i) => atom(i))
  const toggle = atom(0)
  computed(() => {
    let sum = toggle()
    for (let i = toggle() % 2; i < list.length; i++) sum += list[i]()
    return sum
  }).subscribe(() => {})
  const act = action((v) => v)
  let n = 1
  return {
    diamond: [3000, () => (head.set(n++), notify())],
    cold: [3000, () => (coldHead.set(n++), coldTail())],
    wide: [40, () => (wide.set(n++), notify())],
    dynamic: [100, () => (toggle.set(n++), notify())],
    write: [20000, () => coldHead.set(n++)],
    read: [50000, () => tail()],
    action: [5000, () => (act(n++), n % 50 || notify())],
    create: [
      2000,
      () => {
        const a = atom(n++)
        computed(() => a())()
      },
    ],
    effect: [
      200,
      () => {
        let called = false
        const target = R.effect(() => {
          called = true
        })
        target.unsubscribe()
        if (!called) throw new Error('Effect skipped its first call')
      },
    ],
    subscribe: [2000, () => computed(() => coldHead()).subscribe(() => {})()],
  }
}

const worker = `
const run = (${scenarios})(R)
const out = {}
for (const [name, [count, cb]] of Object.entries(run)) {
  let best = Infinity
  for (let round = 0; round < 40; round++) {
    const start = performance.now()
    for (let i = 0; i < count; i++) cb()
    best = Math.min(best, (performance.now() - start) / count)
    R.notify()
  }
  out[name] = best
}
console.log(JSON.stringify(out))
`
const files = { baseline: await kernel(true), current: await kernel() }

const best = { baseline: {}, current: {} }
const rounds = 6
for (let i = 0; i < rounds; i++) {
  for (const name of i % 2
    ? ['baseline', 'current']
    : ['current', 'baseline']) {
    const result = JSON.parse(
      execFileSync(process.execPath, ['--input-type=commonjs'], {
        input: files[name] + worker,
      }),
    )
    for (const key in result)
      best[name][key] = Math.min(best[name][key] ?? Infinity, result[key])
  }
}
let product = 1
let worst = 0
const keys = Object.keys(best.baseline)
for (const key of keys) {
  const ratio = best.current[key] / best.baseline[key]
  product *= ratio
  worst = Math.max(worst, ratio)
  console.log(
    `${key.padEnd(10)} ${(best.baseline[key] * 1e3).toFixed(3)} -> ${(best.current[key] * 1e3).toFixed(3)} us  x${ratio.toFixed(3)}`,
  )
}
const mean = product ** (1 / keys.length)
const ok = mean <= 1.05 && worst <= 1.15
console.log(
  `SPEED ${ok ? 'OK' : 'FAIL'}: mean x${mean.toFixed(3)} (limit 1.05), worst x${worst.toFixed(3)} (limit 1.15)`,
)
process.exitCode = ok ? 0 : 1
