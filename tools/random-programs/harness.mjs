// Runs random programs in worker threads. A worker that stops to answer is a
// finding ("hang") and not a stuck run. See README.md.
import { readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Worker } from 'node:worker_threads'

export const random = (seed) => {
  let state = seed >>> 0
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    next,
    int: (max) => Math.floor(next() * max),
    chance: (p) => next() < p,
    pick: (list) => list[Math.floor(next() * list.length)],
    /** `weights` is `{ name: weight }`. */
    weighted(weights) {
      const entries = Object.entries(weights)
      let left = next() * entries.reduce((sum, [, weight]) => sum + weight, 0)
      for (const [name, weight] of entries)
        if ((left -= weight) < 0) return name
      return entries.at(-1)[0]
    },
  }
}

/** Real macrotask: all microtasks and the queues of Reatom are done after it. */
export const settle = () => new Promise((resolve) => setImmediate(resolve))

export class Mismatch extends Error {}
export const show = (value) =>
  typeof value === 'string'
    ? value
    : JSON.stringify(value, (_, v) =>
        typeof v === 'number' && !Number.isFinite(v)
          ? String(v)
          : v === undefined
            ? 'undefined'
            : v,
      )
export const same = (what, actual, expected) => {
  const [a, b] = [show(actual), show(expected)]
  if (a !== b) throw new Mismatch(`${what}: ${a}, expected ${b}`)
}

const kindOf = (message) =>
  message
    .replace(/^step \d+ [^:]*: /, '')
    .split(':')[0]
    .replace(/\d+/g, '#')

/** Runs `jobs` ({ seed } or { program }) and returns a failure or null for each. */
export const runAll = ({
  area,
  core,
  jobs,
  options,
  workers,
  limit = 4000,
  stopAfter = Infinity,
}) =>
  new Promise((resolve, reject) => {
    const results = new Array(jobs.length)
    if (jobs.length === 0) return resolve({ results, stats: {}, done: 0 })
    const stats = {}
    let next = 0
    let failed = 0
    let live = 0
    const count = Math.min(workers, jobs.length)
    const start = () => {
      live++
      const worker = new Worker(new URL('./worker.mjs', import.meta.url), {
        workerData: { area, core },
        resourceLimits: { maxOldGenerationSizeMb: 512 },
      })
      let current = -1
      let timer
      let closed = false
      const close = (restart) => {
        if (closed) return
        closed = true
        clearTimeout(timer)
        void worker.terminate()
        live--
        if (restart) start()
        else if (live === 0)
          resolve({
            results,
            stats,
            done: results.filter((r) => r !== undefined).length,
          })
      }
      const lost = (reason) => {
        if (closed) return
        if (current < 0) return (close(false), reject(new Error(reason)))
        results[current] = reason
        failed++
        close(true)
      }
      const give = () => {
        if (next >= jobs.length || failed >= stopAfter) return close(false)
        current = next++
        clearTimeout(timer)
        timer = setTimeout(() => lost('hang: the program never ends'), limit)
        worker.postMessage({ id: current, options, ...jobs[current] })
      }
      worker.on('message', (message) => {
        if (closed) return
        if (!message.ready) {
          results[message.id] = message.failure
          if (message.failure) failed++
          for (const [key, value] of Object.entries(message.stats ?? {}))
            stats[key] = (stats[key] ?? 0) + value
        }
        give()
      })
      worker.on('exit', (code) => lost(`worker: exit ${code}`))
      worker.on('error', (error) =>
        lost(
          error.code === 'ERR_WORKER_OUT_OF_MEMORY'
            ? 'hang: out of memory'
            : `worker: ${error.stack}`,
        ),
      )
    }
    for (let i = 0; i < count; i++) start()
  })

/**
 * Removes steps while the same kind of failure stays. Steps can have own
 * `steps`.
 */
export const reduce = async (setup, program, kind) => {
  const fails = async (candidates) => {
    const { results } = await runAll({
      ...setup,
      limit: 1500,
      jobs: candidates.map((candidate) => ({ program: candidate })),
    })
    return candidates.find((_, i) => results[i] && kindOf(results[i]) === kind)
  }
  for (let size = Math.ceil(program.steps.length / 2); size >= 1;) {
    const candidates = []
    for (let from = 0; from < program.steps.length; from += size)
      candidates.push({
        ...program,
        steps: program.steps.toSpliced(from, size),
      })
    for (const [i, step] of program.steps.entries())
      if (size === 1 && step.steps)
        for (const j of step.steps.keys())
          candidates.push({
            ...program,
            steps: program.steps.with(i, {
              ...step,
              steps: step.steps.toSpliced(j, 1),
            }),
          })
    if (size === 1 && program.targets)
      for (const i of program.targets.keys())
        if (program.targets.length > 1)
          candidates.push({
            ...program,
            targets: program.targets.toSpliced(i, 1),
          })
    const smaller = await fails(candidates)
    if (smaller) program = smaller
    else size = size === 1 ? 0 : Math.ceil(size / 2)
  }
  const { results } = await runAll({ ...setup, jobs: [{ program }] })
  return { program, failure: results[0] }
}

export const buildWithFault = (core, fault, name) => {
  let text = readFileSync(core, 'utf8')
  for (const [from, to] of fault.edits) {
    // Bundlers format the code in different ways, so spaces are optional.
    const pattern = from
      .trim()
      .split(/\s+/)
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('\\s*')
    if (text.match(new RegExp(pattern, 'g'))?.length !== 1)
      throw new Error(`"${fault.name}" does not match once: ${from}`)
    text = text.replace(new RegExp(pattern), () => to)
  }
  const file = join(tmpdir(), `random-programs-${process.pid}-${name}.mjs`)
  writeFileSync(file, text)
  return file
}

export const summary = async (
  setup,
  { seeds, from = 1, reduceKinds = 6, stopAfter },
) => {
  const jobs = Array.from({ length: seeds }, (_, i) => ({ seed: from + i }))
  const { results, stats, done } = await runAll({ ...setup, jobs, stopAfter })
  const kinds = new Map()
  results.forEach((failure, i) => {
    if (!failure) return
    const kind = kindOf(failure)
    const group = kinds.get(kind) ?? { count: 0, seeds: [] }
    group.count++
    group.seeds.push(from + i)
    kinds.set(kind, group)
  })
  const wrong = [...kinds.values()].reduce((sum, { count }) => sum + count, 0)
  const { default: suite } = await import(setup.area)
  const groups = []
  for (const [kind, { count, seeds: failing }] of [...kinds].sort(
    (a, b) => b[1].count - a[1].count,
  )) {
    let example
    if (groups.length < reduceKinds) {
      const programs = failing
        .slice(0, 40)
        .map((seed) => suite.generate(random(seed), setup.options))
      const shortest = programs.sort(
        (a, b) => a.steps.length - b.steps.length,
      )[0]
      example = await reduce(setup, shortest, kind)
    }
    groups.push({ kind, count, seeds: failing.slice(0, 5), example })
  }
  return { programs: done, wrong, stats, groups }
}

export const defaultWorkers = () =>
  Math.max(1, Math.min(4, availableParallelism() - 2))
export const toUrl = (path) => pathToFileURL(path).href
