// `suspense()`, `withSuspense` and `withSuspenseInit` with answers in any order. A reader
// has the data of the current key, waits with a promise, or has the error of this key.
import { Mismatch, same, settle, show } from './model.mjs'

const totals = { steps: 0, requests: 0 }
let programs = 0
const step = (r) => ({
  op: r.weighted({
    key: 6,
    answer: 12,
    fail: 2,
    retry: 1.5,
    read: 5,
    on: 4,
    off: 3,
    tick: 8,
    other: 3,
    set: 1.5,
    abort: 0,
  }),
  a: r.int(12),
  b: r.int(4),
})

export default {
  generate(r, options = {}) {
    return {
      kind: options.kind ?? r.pick(['resource', 'cached', 'init', 'initChain']),
      preserve: r.chance(0.3),
      sync: r.chance(0.2),
      chain: r.chance(0.4),
      steps: Array.from({ length: 5 + r.int(30) }, () => step(r)),
    }
  },
  async run(core, { kind, preserve, sync, chain, steps }) {
    const {
      atom,
      computed,
      suspense,
      withSuspense,
      withSuspenseInit,
      withAsyncData,
      wrap,
      retryComputed,
    } = core
    await settle()
    core.context.reset()
    const name = `p${++programs}`
    const requests = []
    const isInit = kind.startsWith('init')
    const load = (key) => {
      totals.requests++
      const request = { key, state: 'open' }
      requests.push(request)
      return new Promise((resolve, reject) =>
        Object.assign(request, { resolve, reject }),
      )
    }
    const key = atom(0, `${name}.key`)
    const other = atom(0, `${name}.other`)
    let source
    if (kind === 'resource')
      source = computed(async () => {
        const id = key()
        return await wrap(load(id))
      }, `${name}.source`)
    if (kind === 'cached')
      source = computed(async () => {
        const id = key()
        return await wrap(load(id))
      }, `${name}.source`).extend(withAsyncData())
    if (kind === 'init')
      source = atom(
        async () => await wrap(load('init')),
        `${name}.source`,
      ).extend(withSuspenseInit())
    if (kind === 'initChain')
      source = atom(
        async () => await wrap(load('init')),
        `${name}.source`,
      ).extend(withSuspenseInit((state) => state))
    if (!isInit && preserve) source.extend(withSuspense({ preserve: true }))
    const get = () => (isInit ? source() : suspense(source))
    const middle = computed(() => `m:${get()}`, `${name}.middle`)
    const reader = computed(
      () => `${chain ? middle() : get()}/${other()}`,
      `${name}.reader`,
    )
    const m = {
      key: 0,
      other: 0,
      request: null,
      value: undefined,
      set: undefined,
      touched: false,
      old: undefined,
    }

    /** Reads as a component does: a promise means "wait". */
    const read = () => {
      try {
        return { value: core.peek(reader) }
      } catch (error) {
        if (error instanceof Promise) {
          error.catch(() => {})
          return { waits: true, promise: error }
        }
        return { error: error?.message }
      }
    }
    const subs = []
    const expected = () => {
      if (m.set !== undefined) return { value: m.set }
      const wanted = isInit ? 'init' : m.key
      const request = requests.findLast(
        (each) => each.key === wanted && each === m.current,
      )
      if (!request || request.state === 'open')
        return preserve && !isInit && m.shown !== undefined
          ? { value: m.shown }
          : { waits: true }
      return request.state === 'failed'
        ? { error: `failed ${wanted}` }
        : { value: request.answer }
    }
    const quiet = async () => {
      await settle()
      await settle()
    }
    const check = async (what = 'read') => {
      const isSettled = what !== 'read in the same tick'
      let now = read()
      if (isSettled && (now.waits || preserve)) {
        // A promise that has just ended is known at the next read.
        await quiet()
        now = read()
      }
      m.current = requests.at(-1)
      const want = expected()
      const text = (value) => `${chain ? 'm:' : ''}${value}/${m.other}`
      if (want.value !== undefined) {
        same(
          what,
          now.value ?? (now.waits ? 'waits' : `error ${now.error}`),
          text(want.value),
        )
        m.shown = want.value
      } else if (want.waits) {
        if (!now.waits)
          throw new Mismatch(`${what}: ${show(now)}, but no answer has come`)
      } else if (want.error)
        same(what, now.error ?? (now.waits ? 'waits' : now.value), want.error)
      if (!isSettled) return now
      for (const sub of subs) {
        const last = sub.last
        if (want.value !== undefined) same('subscriber', last, text(want.value))
        else if (want.error)
          same('subscriber error', sub.error ?? last, want.error)
      }
      return now
    }
    for (const [i, { op, a, b }] of steps.entries()) {
      totals.steps++
      try {
        switch (op) {
          case 'key':
            if (!isInit) {
              key.set(b)
              m.key = b
            }
            break
          case 'other':
            other.set(b)
            m.other = b
            break
          case 'read':
            read()
            break
          case 'set':
            if (isInit) {
              source.set(`own${b}`)
              m.set = `own${b}`
            }
            break
          case 'on': {
            const sub = {}
            sub.off = reader.subscribe(
              (value) => {
                sub.last = value
                sub.error = undefined
              },
              (error) => {
                if (error instanceof Promise) error.catch(() => {})
                else sub.error = error?.message
              },
            )
            subs.push(sub)
            break
          }
          case 'off':
            subs.splice(a % (subs.length || 1), 1)[0]?.off()
            break
          case 'retry': {
            if (isInit) break
            await quiet()
            const last = requests.at(-1)
            if (!last || last.state === 'open') break
            retryComputed(source)
            // A component retries and unmounts in the same turn.
            if (b % 2) subs.splice(a % (subs.length || 1), 1)[0]?.off()
            break
          }
          case 'answer':
          case 'fail': {
            await quiet()
            const open = requests.filter(({ state }) => state === 'open')
            const request = open[a % (open.length || 1)]
            if (!request) break
            if (op === 'fail') {
              request.state = 'failed'
              request.reject(new Error(`failed ${request.key}`))
            } else {
              request.state = 'done'
              request.answer = `v${request.key}.${requests.indexOf(request)}`
              request.resolve(request.answer)
            }
            await quiet()
            await check()
            await quiet()
            break
          }
          case 'tick':
            await quiet()
            await check()
            await quiet()
            break
        }
        if (sync && op !== 'tick') await check('read in the same tick')
      } catch (error) {
        error.where = `step ${i} ${op}`
        if (error instanceof Mismatch)
          error.message = `${error.where}: ${error.message}`
        throw error
      }
    }
    // A component that waits is rendered again when its promise ends, never without end.
    await quiet()
    for (let turn = 0; ; turn++) {
      const now = read()
      if (!now.waits) break
      if (turn > 20) throw new Mismatch('a reader waits again and again')
      const last = requests.at(-1)
      if (last?.state === 'open') {
        last.state = 'done'
        last.answer = 'end'
        last.resolve('end')
      }
      const ended = await Promise.race([
        now.promise.then(
          () => true,
          () => true,
        ),
        new Promise((resolve) => setTimeout(resolve, 30, false)),
      ])
      if (!ended)
        throw new Mismatch('the promise of a waiting reader never ends')
      await quiet()
    }
    await check('at the end')
    subs.forEach(({ off }) => off())
    await quiet()
    for (const each of [key, other, source, reader])
      if (core.isConnected(each)) throw new Mismatch('stays connected')
  },
  isUnexpected: (error) =>
    error?.name !== 'AbortError' && !/^failed /.test(error?.message ?? ''),
  stats() {
    const result = { ...totals }
    totals.steps = totals.requests = 0
    return result
  },
  faults: [
    {
      name: 'an old promise can set the value',
      edits: [
        [
          'if (target() === promise) _set(target.suspended, getState)',
          '_set(target.suspended, getState)',
        ],
      ],
    },
    {
      name: 'an error is shown as an empty value',
      edits: [
        [
          '(error) => settle(() => { throw error; })',
          '(error) => settle(() => void 0)',
        ],
      ],
    },
    {
      name: 'an init with a promise is not finished',
      edits: [['if (!written.has(root)) _set(target, () => value);', '']],
    },
  ],
}
