/**
 * Reatom-only kernel bench for ahead-of-time compiled executables, see the
 * `bench_aot.ts` section of README.md. It has no dependencies except the core,
 * so the same file runs under a JIT and as a compiled program.
 *
 * Env: `SCENARIO=<substr>`, `BATCHES=<n>` (default 60), `JSON=1`.
 */
import { action, atom, computed, notify } from '../src/core'

type Scenario = { name: string; run: () => void }

let sink = 0
let listen = (value: number) => {
  sink += value
}

let diamond = (): Scenario => {
  let entry = atom(0, 'entry')
  let a = computed(() => entry(), 'a')
  let b = computed(() => a() + 1, 'b')
  let c = computed(() => a() + 1, 'c')
  let d = computed(() => b() + c(), 'd')
  let e = computed(() => d() + 1, 'e')
  let f = computed(() => d() + e(), 'f')
  let g = computed(() => d() + e(), 'g')
  let h = computed(() => f() + g(), 'h')
  h.subscribe(listen)
  let i = 0
  return {
    name: 'diamond update x1000',
    run() {
      for (let n = 0; n < 1000; n++) {
        entry.set(++i)
        notify()
      }
    },
  }
}

let fanOut = (): Scenario => {
  let entry = atom(0, 'entry')
  for (let n = 0; n < 100; n++) {
    computed(() => entry() + n, `fan${n}`).subscribe(listen)
  }
  let i = 0
  return {
    name: 'fan-out 1-100 x100',
    run() {
      for (let n = 0; n < 100; n++) {
        entry.set(++i)
        notify()
      }
    },
  }
}

let dynamicDeps = (): Scenario => {
  let toggle = atom(false, 'toggle')
  let left = atom(1, 'left')
  let right = atom(2, 'right')
  computed(() => (toggle() ? left() : right()), 'switch').subscribe(listen)
  let value = false
  return {
    name: 'dynamic deps x1000',
    run() {
      for (let n = 0; n < 1000; n++) {
        toggle.set((value = !value))
        notify()
      }
    },
  }
}

let unsubscribedReads = (): Scenario => {
  let entry = atom(1, 'entry')
  let double = computed(() => entry() * 2, 'double')
  let sum = computed(() => double() + entry(), 'sum')
  return {
    name: 'unsubscribed reads x10000',
    run() {
      for (let n = 0; n < 10_000; n++) sink += sum()
    },
  }
}

let atomReads = (): Scenario => {
  let entry = atom(1, 'entry')
  return {
    name: 'atom reads x10000',
    run() {
      for (let n = 0; n < 10_000; n++) sink += entry()
    },
  }
}

let objectReads = (): Scenario => {
  let entry = atom({ value: 1 }, 'entry')
  return {
    name: 'object reads x10000',
    run() {
      for (let n = 0; n < 10_000; n++) sink += entry().value
    },
  }
}

let actionCalls = (): Scenario => {
  let entry = atom(0, 'entry')
  let add = action((x: number, y: number) => entry.set(x + y), 'add')
  let i = 0
  return {
    name: 'action calls x1000',
    run() {
      for (let n = 0; n < 1000; n++) {
        sink += add(++i, 1)
        if (n % 10 === 0) notify()
      }
      notify()
    },
  }
}

let lifecycle = (): Scenario => ({
  name: 'create+sub+unsub x500',
  run() {
    for (let n = 0; n < 500; n++) {
      let entry = atom(n, 'entry')
      let double = computed(() => entry() * 2, 'double')
      double.subscribe(listen)()
      notify()
    }
  },
})

let median = (values: number[]) =>
  values.slice().sort((a, b) => a - b)[values.length >> 1]!

let batches = Number(process.env.BATCHES ?? 60)
let filter = process.env.SCENARIO ?? ''
let results: Record<string, { first: number; median: number }> = {}

for (let create of [
  diamond,
  fanOut,
  dynamicDeps,
  unsubscribedReads,
  atomReads,
  objectReads,
  actionCalls,
  lifecycle,
]) {
  let { name, run } = create()
  if (!name.includes(filter)) continue
  let times: number[] = []
  for (let n = 0; n < batches; n++) {
    let start = performance.now()
    run()
    times.push(performance.now() - start)
  }
  results[name] = { first: times[0]!, median: median(times) }
}

let rssMb = process.memoryUsage().rss / 1024 / 1024

if (process.env.JSON) {
  console.log(JSON.stringify({ results, rssMb, sink }))
} else {
  for (let [name, { first, median }] of Object.entries(results)) {
    console.log(
      `${name.padEnd(28)} first ${first.toFixed(3)} ms   median ${median.toFixed(3)} ms`,
    )
  }
  console.log(`rss ${rssMb.toFixed(1)} MB, checksum ${sink}`)
}
