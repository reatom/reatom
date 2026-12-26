/**
 * Runs the same random programs on the baseline kernel and on the current
 * sources, and compares the full trace: computes, subscribers, hooks, actions,
 * thrown errors, states and links. `node fuzz.mjs [count] [firstSeed]`
 */
import vm from 'node:vm'
import { kernel, seeds, runSeeds } from './build.mjs'

const program = (R, seed, log) => {
  let s = seed * 2654435761
  const rnd = (n) => {
    s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) | 0
    return ((s ^ (s >>> 13)) >>> 0) % n
  }
  const { atom, computed, action, effect, notify, batch, _read, context } = R
  const say = (...args) => log.push(args.join(' '))
  const attempt = (label, cb) => {
    try {
      const value = cb()
      say(
        label,
        '=',
        typeof value === 'function' ? 'fn' : JSON.stringify(value),
      )
    } catch (error) {
      say(label, '!', error?.message)
    }
  }

  const atoms = Array.from({ length: 2 + rnd(3) }, (_, i) => {
    const init = rnd(4)
    const target = rnd(3)
      ? atom(init, `a${i}`)
      : atom(() => (say('init', i), init), `a${i}`)
    if (rnd(3) === 0) {
      target.extend(
        R.withConnectHook(() => {
          say('connect', target.name)
          return () => say('disconnect', target.name)
        }),
      )
    }
    if (rnd(4) === 0)
      target.extend(
        R.withChangeHook((v, p) => say('change', target.name, v, p)),
      )
    return target
  })
  const nodes = [...atoms]
  const count = 2 + rnd(6)
  for (let i = 0; i < count; i++) {
    const deps = Array.from(
      { length: 1 + rnd(3) },
      () => nodes[rnd(nodes.length)],
    )
    const kind = rnd(8)
    const writes = kind === 1 && atoms[rnd(atoms.length)]
    const name = `c${i}`
    const target = computed((prev) => {
      say('compute', name, prev)
      let sum = 0
      if (kind === 0) sum = deps[0]() % 2 ? deps.at(-1)() : 7
      else if (kind === 2) sum = R.peek(deps[0]) + deps.at(-1)()
      else for (const dep of deps) sum += dep()
      if (kind === 3 && sum % 5 === 4) throw new Error(`${name} ${sum}`)
      if (kind === 4) return prev === undefined ? sum : Math.max(prev, sum)
      if (kind === 5) return sum % 2
      if (writes && writes() < 6) writes.set((v) => v + 1)
      return sum % 1000
    }, name)
    // The first check of an extra computed can track a dependency by itself.
    if (rnd(4) === 0) {
      const extra = nodes[rnd(nodes.length)]
      target.extend(
        R.withComputed(
          (state) => {
            say('extra', name, state)
            return (state + extra()) % 1000
          },
          { tail: rnd(2) === 0 },
        ),
      )
    }
    nodes.push(target)
  }
  // Late cycles through a dynamic dependency.
  const link = atom(null, 'link')
  const loop = computed((prev = 0) => {
    say('compute loop')
    const next = link()
    return next ? (nodes[next]() + prev) % 10 : prev
  }, 'loop')
  nodes.push(loop)

  const act = action((i, v) => {
    say('act', i, v)
    atoms[i].set(v)
    if (v === 5) throw new Error('act 5')
    return nodes[rnd(nodes.length)]()
  }, 'act')
  if (rnd(2))
    act.extend(
      R.withCallHook((payload, params) => say('call', payload, params)),
    )

  const subs = []
  const step = () => {
    const target = nodes[rnd(nodes.length)]
    const i = rnd(atoms.length)
    const v = rnd(8)
    switch (rnd(15)) {
      case 0:
      case 1:
        return attempt(`sub ${target.name}`, () => {
          const id = subs.length
          const writes = rnd(6) === 0
          const errors = rnd(2)
            ? (e) => say('sub error', id, e?.message)
            : undefined
          subs.push(
            target.subscribe((state) => {
              say('notify', id, target.name, state)
              if (writes && atoms[i]() < 5) atoms[i].set((prev) => prev + 1)
            }, errors),
          )
        })
      case 2:
        return attempt('unsub', () => subs[rnd(subs.length || 1)]?.())
      case 3:
      case 4:
      case 5:
        return attempt(`set ${i} ${v}`, () => atoms[i].set(v))
      case 6:
        return attempt(`inc ${i}`, () => atoms[i].set((prev) => prev + 1))
      case 7:
      case 8:
        return attempt(`read ${target.name}`, target)
      case 9:
        return attempt('act', () => act(i, v))
      case 10:
        return attempt('batch', () =>
          batch(() => (atoms[i].set(v), target()), true),
        )
      case 11:
        return attempt('link', () => link.set(rnd(nodes.length)))
      case 12:
        return attempt('effect', () => {
          const e = effect(() => say('effect', target()), 'effect')
          subs.push(e.unsubscribe)
        })
      case 13:
        return attempt('sub act', () => {
          subs.push(
            act.subscribe((payload, params) => say('act sub', payload, params)),
          )
        })
      default:
        return attempt('notify', notify)
    }
  }
  const dump = () => {
    for (const node of nodes) {
      const frame = _read(node)
      if (!frame) continue
      if (R.context.count > 1)
        say('store', node.name, context().state.store.get(node) === frame)
      say(
        'frame',
        node.name,
        frame.state,
        frame.error?.message,
        'pubs',
        frame.pubs.slice(1).map((pub) => pub.atom.name),
        'subs',
        frame.subs.map((sub) => (sub.__reatom ? sub.name : 'listener')),
      )
    }
  }
  const run = () => {
    for (let i = 0; i < 25; i++) {
      step()
      if (rnd(3) === 0) attempt('flush', notify)
      if (i % 8 === 7) dump()
    }
    attempt('flush', notify)
    dump()
    if (rnd(2)) {
      for (const un of subs.splice(0)) attempt('unsub', un)
      attempt('flush', notify)
      dump()
    }
  }
  run()
  // The second root and `reset` leave the single context fast path.
  if (seed % 3 === 0) {
    context.start(run)
    run()
  }
  if (seed % 4 === 0) {
    const first = context()
    const second = context.start()
    for (let i = 0; i < 3; i++) {
      second.run(run)
      first.run(run)
      if (i === 1 && rnd(2)) second.run(context.reset)
    }
  }
  if (seed % 5 === 0) {
    context.reset()
    run()
  }
}

const load = (script) => {
  const out = []
  const text = (args) =>
    args.map((arg) => arg?.message ?? String(arg)).join(' ')
  const sandbox = {
    console: {
      error: (...args) => out.push(`console ${text(args)}`),
      log: (...args) => out.push(`console ${text(args)}`),
      warn: () => {},
    },
    // Programs flush by hand, so a microtask can not mix two programs.
    queueMicrotask: () => {},
    setTimeout,
    clearTimeout,
    AbortController,
    AbortSignal,
    DOMException,
    URL,
    Event,
    EventTarget,
  }
  vm.createContext(sandbox)
  script.runInContext(sandbox)
  const run = sandbox.program
  return (seed) => {
    out.length = 0
    try {
      run(sandbox.R, seed, out)
    } catch (error) {
      out.push(`CRASH ${error?.message}`)
    }
    return [...out]
  }
}

const compile = (code) =>
  new vm.Script(`${code};globalThis.R = R;globalThis.program = ${program}`)
await runSeeds(async (check) => {
  const baseline = compile(await kernel(true))
  const current = compile(await kernel())
  const { count, first } = seeds(4000)
  let failed = 0
  let lines = 0
  let crashed = 0

  for (let seed = first; seed < first + count; seed++) {
    check(seed)
    const [a, b] = [load(baseline)(seed), load(current)(seed)]
    lines += a.length
    if (a.at(-1)?.startsWith('CRASH')) crashed++
    const at = a.findIndex((line, i) => line !== b[i])
    if (at === -1 && a.length === b.length) continue
    failed++
    if (failed > 3) continue
    const from = at === -1 ? a.length : at
    console.log(`\nseed ${seed}, line ${from}`)
    console.log(
      a
        .slice(Math.max(0, from - 6), from)
        .map((line) => `    ${line}`)
        .join('\n'),
    )
    console.log(`  - ${a[from]}\n  + ${b[from]}`)
  }
  console.log(
    `FUZZ ${failed ? 'FAIL' : 'OK'}: ${failed}/${count} differ, ${lines} trace lines, ${crashed} baseline crashes`,
  )
  process.exitCode = failed ? 1 : 0
})
