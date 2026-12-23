// Optimistic writes against one rule: the value of an atom is its last write that was
// not rolled back. Calls overlap, nest, fail in any order, stop and roll back by hand.
import { Mismatch, same, settle } from './model.mjs'

const ATOMS = 3
const totals = { steps: 0, calls: 0, rollbacks: 0 }
let programs = 0

/** The body of a call: what it does before, between and after its waits. */
const body = (r, depth) => {
  const part = () =>
    Array.from({ length: r.int(3) }, () =>
      depth > 0 && r.chance(0.25)
        ? { nested: body(r, depth - 1) }
        : r.chance(0.12)
          ? { helper: r.int(ATOMS) }
          : { set: r.int(ATOMS) },
    )
  const isAsync = r.chance(0.8)
  return {
    kind: r.pick(['async', 'plain']),
    parts: Array.from({ length: isAsync ? 2 + r.int(2) : 1 }, part),
    end: r.weighted({ ok: 3, stop: 3, fail: 5, rollback: 1 }),
  }
}
const step = (r, contexts) => ({
  op: r.weighted({
    call: 8,
    answer: 12,
    outside: 3,
    tick: 6,
    on: 1,
    off: 1,
    lateRollback: 1,
    lateStop: 0.7,
  }),
  a: r.int(12),
  c: r.int(contexts),
  body: body(r, 2),
})

export default {
  generate(r, options = {}) {
    const contexts = Number(options.contexts ?? 1)
    return {
      contexts,
      unread: r.chance(0.5),
      equal: options.equal === '1',
      steps: Array.from({ length: 5 + r.int(30) }, () => step(r, contexts)),
    }
  },
  async run(core, { contexts, unread, equal, steps }) {
    const { atom, action, withRollback, withTransaction, withAsync, wrap } =
      core
    await settle()
    core.context.reset()
    const name = `p${++programs}`
    const atoms = Array.from({ length: ATOMS }, (_, i) =>
      atom('start', `${name}.a${i}`).extend(withRollback()),
    )
    let nextValue = 0
    const frames =
      contexts > 1
        ? Array.from({ length: contexts }, () => core.context.start())
        : [{ run: (cb, ...args) => cb(...args) }]
    // The model of each context: a journal of writes for each atom.
    const worlds = frames.map((frame) => ({
      frame,
      journal: atoms.map(() => [{ value: 'start', live: true }]),
      waits: [],
      latest: { async: null, plain: null },
      subs: [],
    }))
    const valueOf = (world, i) =>
      world.journal[i].findLast((write) => write.live).value

    const write = (world, tx, i) => {
      const value = equal ? `v${nextValue++ % 3}` : `v${nextValue++}`
      // An equal value is no write. The atom is asked, because a failed call can be
      // undone already, and the journal learns this only at the next check.
      const isSame = core.peek(atoms[i]) === value
      atoms[i].set(value)
      if (isSame) return
      const entry = { value, live: true }
      world.journal[i].push(entry)
      tx?.writes.push(entry)
    }
    const undo = (tx) => {
      totals.rollbacks++
      for (const entry of tx.writes.splice(0)) entry.live = false
      for (const child of tx.children.splice(0)) undo(child)
    }
    const saves = {}
    const helper = action(
      (world, tx, i) => write(world, tx, i),
      `${name}.helper`,
    )
    const perform = async (kind, world, spec, parent) => {
      const tx = { writes: [], children: [] }
      parent?.children.push(tx)
      world.latest[kind] = tx
      totals.calls++
      for (const [p, part] of spec.parts.entries()) {
        if (p > 0)
          await wrap(new Promise((resolve) => world.waits.push(resolve)))
        for (const each of part) {
          if ('set' in each) write(world, tx, each.set)
          else if ('helper' in each) helper(world, tx, each.helper)
          else {
            // A failed child is handled by its parent.
            await wrap(
              saves[each.nested.kind](world, each.nested, tx).catch(() => {}),
            )
          }
        }
      }
      if (spec.end === 'stop') {
        tx.writes = []
        tx.children = []
        saves[kind].stop()
      }
      if (spec.end === 'rollback') {
        undo(tx)
        saves[kind].rollback()
      }
      if (spec.end === 'fail') {
        // The package undoes the writes when the rejection arrives.
        tx.failed = true
        world.failures = [...(world.failures ?? []), tx]
        throw new Error('offline')
      }
    }
    saves.async = action(
      (...args) => perform('async', ...args),
      `${name}.saveAsync`,
    ).extend(withAsync(), withTransaction())
    saves.plain = action(
      (...args) => perform('plain', ...args),
      `${name}.savePlain`,
    ).extend(withTransaction())

    const check = () => {
      for (const [c, world] of worlds.entries()) {
        for (const tx of world.failures?.splice(0) ?? []) undo(tx)
        world.frame.run(() => {
          same(
            `context ${c} values`,
            atoms.map((each) => core.peek(each)),
            atoms.map((_, i) => valueOf(world, i)),
          )
        })
        for (const sub of world.subs)
          same(`context ${c} subscriber`, sub.last, valueOf(world, sub.i))
      }
    }
    const quiet = async () => {
      for (let i = 0; i < 3; i++) await settle()
    }
    if (!unread)
      for (const { frame } of worlds)
        frame.run(() => atoms.forEach((each) => each()))
    for (const [i, { op, a, c, body: spec }] of steps.entries()) {
      totals.steps++
      const world = worlds[c]
      const { frame } = world
      try {
        switch (op) {
          case 'call':
            frame.run(
              () => void saves[spec.kind](world, spec, null).catch(() => {}),
            )
            break
          case 'answer':
            world.waits.splice(a % (world.waits.length || 1), 1)[0]?.()
            await quiet()
            check()
            break
          case 'outside':
            frame.run(() => write(world, null, a % ATOMS))
            break
          case 'tick':
            await quiet()
            check()
            break
          case 'on': {
            const sub = { i: a % ATOMS }
            sub.off = frame.run(() =>
              atoms[sub.i].subscribe((value) => (sub.last = value)),
            )
            world.subs.push(sub)
            await quiet()
            check()
            break
          }
          case 'off':
            world.subs.pop()?.off()
            break
          case 'lateRollback':
          case 'lateStop': {
            await quiet()
            check()
            const kind = spec.kind
            const tx = world.latest[kind]
            if (!tx) break
            if (op === 'lateRollback') {
              undo(tx)
              frame.run(() => saves[kind].rollback())
            } else {
              tx.writes = []
              tx.children = []
              frame.run(() => saves[kind].stop())
            }
            await quiet()
            check()
            break
          }
        }
      } catch (error) {
        error.where = `step ${i} ${op}`
        if (error instanceof Mismatch)
          error.message = `${error.where}: ${error.message}`
        throw error
      }
    }
    for (let i = 0; i < 40 && worlds.some(({ waits }) => waits.length); i++) {
      for (const world of worlds)
        world.waits.splice(0).forEach((resolve) => resolve())
      await quiet()
    }
    await quiet()
    check()
    worlds.forEach(({ subs }) => subs.forEach(({ off }) => off()))
  },
  isUnexpected: (error) =>
    error?.name !== 'AbortError' && error?.message !== 'offline',
  stats() {
    const result = { ...totals }
    totals.steps = totals.calls = totals.rollbacks = 0
    return result
  },
  faults: [
    {
      name: 'the writes of a call are undone in the wrong order',
      edits: [
        [
          'rollbacks.splice(0).reverse().forEach((rollback2) => rollback2())',
          'rollbacks.splice(0).forEach((rollback2) => rollback2())',
        ],
      ],
    },
    {
      name: 'a failed parent keeps the writes of its children',
      edits: [
        ['parentRollbacks?.push(() => flushRollbacks(selfRollbacks));', ''],
      ],
    },
    {
      name: 'a later write is lost by a rollback',
      edits: [
        [
          'Object.is(currentState, transactionState) ? beforeState : currentState',
          'beforeState',
        ],
      ],
    },
  ],
}
