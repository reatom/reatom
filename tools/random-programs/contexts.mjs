// Two contexts that share their atoms, as two requests on one server do. While a computed
// runs in one context, somebody can subscribe, unsubscribe or write in the other one.
// The values, the subscribers and the connections of each context must stay its own.
import { Mismatch, same, settle } from './model.mjs'

const totals = { steps: 0, jobs: 0, foreign: 0 }
let programs = 0

export default {
  generate(r, options = {}) {
    const sources = 2 + r.int(2)
    const computeds = Array.from({ length: 3 + r.int(3) }, (_, i) => ({
      // indexes of sources and of earlier computeds, mostly the nearest ones
      deps: [
        ...new Set(
          Array.from({ length: 1 + r.int(3) }, () =>
            Math.max(0, sources + i - 1 - r.int(4)),
          ),
        ),
      ],
      // the first dependency decides if the others are read
      isDynamic: r.chance(0.6),
      mod: 2 + r.int(8),
    }))
    const step = () => ({
      op: r.weighted({
        set: 8,
        setter: 1,
        job: 5,
        on: 4,
        off: 3,
        // #1425: v1001 keeps links after a reset, `--set reset=0` leaves it out
        reset: options.reset === '0' ? 0 : 2,
        read: 5,
        flush: 3,
      }),
      context: r.int(2),
      // a job runs in `context` and acts in the other one, or in the same one
      isForeign: options.foreign === '0' ? false : r.chance(0.8),
      act: r.weighted({ off: 5, on: 5, set: 1, batch: 1 }),
      // most jobs run at once, the others wait for the next run of the computed
      isNow: r.chance(0.7),
      a: r.int(12),
      b: r.int(12),
      v: r.int(6),
    })
    return {
      sources,
      computeds,
      steps: Array.from({ length: 6 + r.int(18) }, step),
    }
  },
  async run(core, { sources, computeds, steps }) {
    const { atom, computed, context, isConnected, notify, withConnectHook } =
      core
    await settle()
    context.reset()
    const name = `p${++programs}`
    const worlds = [0, 1].map(() => ({
      frame: context.start(),
      values: Array(sources).fill(0),
      subs: [],
      jobs: new Map(),
      open: Array(sources).fill(0),
    }))
    let current // the context that runs now
    const enter = (world, cb) => {
      const before = current
      current = world
      try {
        return world.frame.run(cb)
      } finally {
        current = before
      }
    }

    const atoms = Array.from({ length: sources }, (_, i) =>
      atom(0, `${name}.s${i}`).extend(
        withConnectHook(() => {
          const { open } = worlds.find(({ frame }) => frame === context())
          open[i]++
          return () => open[i]--
        }),
      ),
    )
    const evaluate = ({ deps, isDynamic, mod }, get) => {
      let sum = 0
      for (const [i, dep] of deps.entries()) {
        const value = get(dep)
        sum += value * (i + 1)
        if (isDynamic && i === 0 && value % 2) break
      }
      return sum % mod
    }
    for (const [i, spec] of computeds.entries())
      atoms.push(
        computed(() => {
          const value = evaluate(spec, (dep) => atoms[dep]())
          const job = current?.jobs.get(i)
          if (job) {
            current.jobs.delete(i)
            job()
          }
          return value
        }, `${name}.c${i}`),
      )

    const valueOf = (world, i, used) => {
      used?.add(i)
      return i < sources
        ? world.values[i]
        : evaluate(computeds[i - sources], (dep) => valueOf(world, dep, used))
    }
    const subscribe = (world, i) => {
      const sub = { i, last: undefined }
      sub.off = enter(world, () =>
        atoms[i].subscribe((value) => (sub.last = value)),
      )
      world.subs.push(sub)
    }
    const unsubscribe = (world, a) => {
      if (!world.subs.length) return
      const [sub] = world.subs.splice(a % world.subs.length, 1)
      sub.off()
    }
    const write = (world, i, value) => {
      world.values[i] = value
      enter(world, () => atoms[i].set(value))
    }
    const flush = () => worlds.forEach((world) => enter(world, notify))
    const check = (when) => {
      for (const [w, world] of worlds.entries()) {
        const used = new Set()
        for (const { i, last } of world.subs)
          same(
            `context ${w}, a subscriber ${when}`,
            last,
            valueOf(world, i, used),
          )
        for (const [i, each] of atoms.entries())
          if (enter(world, () => isConnected(each)) !== used.has(i))
            throw new Mismatch(
              `context ${w}, ${when}: ${used.has(i) ? 'an atom in use is not connected' : 'an atom stays connected'}`,
            )
        for (const [i, open] of world.open.entries())
          same(`context ${w}, open hooks ${when}`, open, Number(used.has(i)))
      }
    }

    // The first run of a computed must not be inside of its own run.
    for (const world of worlds)
      enter(world, () => atoms.forEach((each) => each()))

    for (const { op, context: c, isForeign, act, isNow, a, b, v } of steps) {
      totals.steps++
      const world = worlds[c]
      const c1 = sources + (a % computeds.length)
      if (op === 'set') write(world, a % sources, v)
      else if (op === 'setter') {
        // the callback of `set` writes another atom before it returns
        const i = a % sources
        enter(world, () =>
          atoms[i].set(() => {
            write(world, (a + 1) % sources, v + 1)
            return v
          }),
        )
        world.values[i] = v
      } else if (op === 'reset') enter(world, () => core.reset(atoms[c1]))
      else if (op === 'on') subscribe(world, c1)
      else if (op === 'off') unsubscribe(world, a)
      else if (op === 'flush') flush()
      else if (op === 'read')
        same(
          `a read in context ${c}`,
          enter(world, atoms[c1]),
          valueOf(world, c1),
        )
      else {
        world.jobs.set(a % computeds.length, () => {
          totals.jobs++
          if (isForeign) totals.foreign++
          const target = isForeign ? worlds[1 - c] : world
          if (act === 'off') unsubscribe(target, b)
          else if (act === 'on')
            subscribe(target, sources + (b % computeds.length))
          else if (act === 'set') write(target, b % sources, v)
          else
            enter(target, () =>
              core.batch(() => write(target, b % sources, v), true),
            )
        })
        if (isNow) {
          for (let i = 0; i < sources; i++) write(world, i, world.values[i] + 1)
          enter(world, atoms[c1])
        }
      }
    }
    worlds.forEach((world) => world.jobs.clear())
    flush()
    // Each source changes two times, so every live subscriber must hear from it.
    for (const by of [1, 2])
      for (let i = 0; i < sources; i++) {
        for (const world of worlds) write(world, i, world.values[i] + by)
        flush()
      }
    check('after all changes')
    for (const world of worlds) while (world.subs.length) unsubscribe(world, 0)
    flush()
    check('after the last unsubscribe')
  },
  stats() {
    const result = { ...totals }
    totals.steps = totals.jobs = totals.foreign = 0
    return result
  },
  faults: [
    {
      name: 'an unsubscribe is ignored while the atom runs in any context',
      edits: [
        [
          'function unlink(sub, oldPubs) {',
          'function unlink(sub, oldPubs) { if (sub.__reatom.processing > 0) return;',
        ],
      ],
    },
    {
      name: 'a subscription is ignored while the atom runs in any context',
      edits: [
        [
          'function link(frame) {',
          'function link(frame) { if (frame.atom.__reatom.processing > 0) return;',
        ],
      ],
    },
    {
      name: 'an unsubscribe keeps the first dependency',
      edits: [
        [
          'for (let i = oldPubs.length - 1; i > 0; i--)',
          'for (let i = oldPubs.length - 1; i > 1; i--)',
        ],
      ],
    },
  ],
}
