// Run with Bun. Pass paths to two packages/core directories.
// Each kernel needs its own process because the global stack is shared.
// Example: bun bench/check_kernel.mjs ../reference/core . 2500
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

const [, script, before, after, count = '2500'] = process.argv
if (!after || !Number.isSafeInteger(+count) || +count < 1)
  throw Error('Expected two core directories and an optional seed count')
if (before !== '--worker') {
  for (const mode of ['single', 'multiple']) {
    function traces(path) {
      return execFileSync(
        process.execPath,
        [script, '--worker', resolve(path), count, mode],
        { encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 },
      )
        .trimEnd()
        .split('\n')
    }
    const reference = traces(before),
      candidate = traces(after)
    if (reference.length !== +count || candidate.length !== +count)
      throw Error('Unexpected trace count')
    const failed = reference.filter(
      (trace, index) => trace !== candidate[index],
    )
    console.log(mode, failed.length, 'different traces out of', count)
    if (failed.length) {
      const index = reference.indexOf(failed[0])
      console.error('First mismatch', reference[index], candidate[index])
      process.exitCode = 1
    }
  }
} else {
  const multiple = process.argv[5] === 'multiple'
  const {
    atom,
    computed,
    context,
    action,
    mock,
    withMiddleware,
    withParams,
    notify,
    AtomInitState,
  } = await import(after + '/src/core/index.ts')
  for (let seed = 1; seed <= +count; seed++) {
    let random = seed
    const pick = (limit) => {
      random = (Math.imul(random, 1664525) + 1013904223) >>> 0
      return (random >>> 8) % limit
    }
    const trace = [],
      log = (...args) => {
        trace.push(args)
      }
    let unsubscribers = [],
      restore = []
    let a = atom(pick(6), 'a'),
      b = atom(1, 'b'),
      c = atom(2, 'c').extend(withParams((x, y) => x + y))
    let f = action((x, y) => {
      log('act', x, y)
      return b.set(x + y)
    }, 'f')
    let g = action((x) => a.set(x), 'g').extend(withParams((x, y) => x - y))
    let nodes = [a, b, c]
    for (let i = 3; i < 9; i++) {
      let p = pick(i),
        q = pick(i),
        k = pick(4)
      let derived = computed(() => {
        log('calc', i)
        let v = nodes[a() % 2 ? p : q]()
        if (k === 1 && v % 3 === 0) throw Error('e' + i)
        return v + k
      }, 'derived' + i)
      if (pick(3) === 0)
        derived.extend(
          withMiddleware(
            () =>
              (next, ...args) => {
                log('mw', i, args)
                return next(...args)
              },
            ['read', 'computed', 'invalidation'][pick(3)],
          ),
        )
      nodes.push(derived)
    }
    // Exercise both self reads and writes to a dependency during computation.
    const recursive = computed(
        () => (a() === 3 ? (recursive() ?? 0) + 1 : b()),
        'recursive',
      ),
      step = computed(() => {
        let v = b()
        if (v < 2) b.set(v + 1)
        return v
      }, 'step')
    nodes.push(recursive, step)
    for (let stepIndex = 0; stepIndex < 80; stepIndex++) {
      let operation = pick(18),
        i = pick(nodes.length),
        node = nodes[i],
        v = pick(7),
        w = pick(5),
        id = pick(5)
      try {
        switch (operation) {
          case 0:
          case 1:
            log('a', a.set(v))
            break
          case 2:
            log(
              'b',
              b.set((x) => x + w),
            )
            break
          case 3:
            log('c', c.set(v, w))
            break
          case 4:
            log('f', f(v, w))
            break
          case 5:
            log('g', g(v, w))
            break
          case 6:
          case 7:
          case 8:
            unsubscribers[id]?.()
            unsubscribers[id] = (v === 6 ? f : node).subscribe(
              (x, p) => {
                log('sub', stepIndex, x, p)
                if (v === 2) unsubscribers[w]?.()
              },
              (e) => log('err', stepIndex, e.message),
            )
            break
          case 9:
            unsubscribers[id]?.()
            break
          case 10:
            notify()
            break
          case 11:
            restore[id]?.()
            restore[id] = mock(v === 4 ? f : node, () => v)
            break
          case 12:
            restore[id]?.()
            break
          case 13:
            if (multiple && seed % 4 === 0)
              context.start(() => {
                a.set(w)
                log('other', node())
                notify()
              })
            break
          case 14:
            if (multiple && seed % 5 === 0) {
              notify()
              unsubscribers.forEach((fn) => fn())
              unsubscribers = []
              context.reset()
            }
            break
          case 15:
            if (seed % 17 === 0) {
              let z = atom(() => new AtomInitState(() => v), 'lazy')
              log('lazy', z(), z())
            }
            break
          case 16:
            if (seed % 19 === 0) {
              notify()
              let q = context().state.hook
              notify()
              log('q', q === context().state.hook)
            }
            break
          default:
            log('get', node())
        }
      } catch (e) {
        log('throw', e.message)
      }
    }
    notify()
    console.log(JSON.stringify([seed, trace]))
  }
}
