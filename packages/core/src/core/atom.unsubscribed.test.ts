import { expect, test } from 'test'

import { isInit } from '../extensions'
import { abortVar, peek, retryComputed, variable, wrap } from '../methods'
import {
  _read,
  action,
  atom,
  AtomInitState,
  computed,
  type Frame,
  mock,
  notify,
  withMiddleware,
} from './'

let ladder = (depth: number) => {
  let source = atom(1, 'source')
  let runs = 0
  let left: () => number = source
  let right: () => number = source
  for (let i = 0; i < depth; i++) {
    let [l, r] = [left, right]
    left = computed(() => (runs++, (l() + r()) % 1000), `left${i}`)
    right = computed(() => (runs++, (l() - r()) % 1000), `right${i}`)
  }
  return { source, read: left, runs: () => runs }
}

test('unsubscribed diamond ladder reads each node once per write', () => {
  // 2^40 walks would never finish
  let { source, read, runs } = ladder(40)
  let other = atom(0, 'other')

  read()
  let initRuns = runs()
  expect(initRuns).toBeLessThanOrEqual(80)

  read()
  other.set(1)
  read()
  expect(runs()).toBe(initRuns)

  source.set(2)
  read()
  expect(runs()).toBeLessThanOrEqual(initRuns + 80)
})

test('unsubscribed computed sees every kind of write', async () => {
  let a = atom(1, 'a')
  let act = action((v: number) => v, 'act')
  let double = computed(() => a() * 2, 'double')
  let sum = computed(() => double() + a(), 'sum')
  expect(sum()).toBe(3)
  expect(sum()).toBe(3)

  a.set(2)
  expect(sum()).toBe(6)

  // write between two reads in one computed
  let writer = action(() => {
    let before = sum()
    a.set(3)
    return [before, sum()]
  }, 'writer')
  expect(writer()).toEqual([6, 9])

  // subscribe, write and unsubscribe between the reads
  let un = double.subscribe(() => {})
  a.set(4)
  notify()
  un()
  expect(sum()).toBe(12)

  let unmock = mock(double, () => 100)
  retryComputed(double)
  expect(sum()).toBe(104)
  unmock()
  retryComputed(double)
  expect(sum()).toBe(12)

  act(1)
  await wrap(Promise.resolve())
  expect(sum()).toBe(12)
})

test('unsubscribed computed keeps polling a dependency with a middleware', () => {
  let external = 1
  let base = atom(0, 'base')
  let polled = computed(() => base(), 'polled').extend(
    withMiddleware(() => (next) => next() + external),
  )
  let reader = computed(() => polled(), 'reader')
  let outer = computed(() => reader(), 'outer')
  outer()
  let calls = 0
  polled.extend(
    withMiddleware(() => (next) => {
      calls++
      return next()
    }),
  )
  outer()
  let before = calls
  outer()
  expect(calls).toBeGreaterThan(before)
})

test('unsubscribed computed throws and recovers', () => {
  let a = atom(0, 'a')
  let failing = computed(() => {
    if (a() === 0) throw new Error('zero')
    return a()
  }, 'failing')
  let outer = computed(() => failing(), 'outer')
  expect(() => outer()).toThrow('zero')
  expect(() => outer()).toThrow('zero')
  a.set(1)
  expect(outer()).toBe(1)
})

test('unsubscribed diamond ladder keeps a linear number of frames', () => {
  let { source, read } = ladder(16)
  read()
  source.set(2)
  read()

  let seen = new Set<Frame>()
  let visit = (frame: null | Frame) => {
    if (!frame || seen.has(frame)) return
    seen.add(frame)
    frame.pubs.forEach(visit)
  }
  visit(_read(read as any)!)
  expect(seen.size).toBeLessThan(100)
})

test('each unsubscribed read creates new frames for its dependencies', () => {
  let a = atom(0, 'a')
  let tenant = variable<number>('tenant')
  let controller: undefined | AbortController
  let b = computed(() => {
    isInit()
    tenant.set(42)
    controller = abortVar.set()
    return a()
  }, 'b')

  b()
  let frame = _read(b)
  controller!.abort('later')
  let read = computed(() => {
    b()
    return [tenant.get(), wrap(() => 1)] as const
  }, 'read')
  let [value, callback] = read()
  expect(_read(b)).not.toBe(frame)
  expect(value).toBe(undefined)
  expect(callback()).toBe(1)

  let init: undefined | boolean
  b.subscribe(() => (init = isInit()))()
  expect(init).toBe(false)
})

test('unsubscribed computed sees a middleware behind a disconnected one', () => {
  let external = 0
  let a = atom(0, 'a')
  let b = computed(() => a(), 'b').extend(
    withMiddleware(() => (next) => {
      next()
      return external
    }),
  )
  let c = computed(() => b(), 'c')
  let d = computed(() => c(), 'd')

  let off = c.subscribe()
  d()
  off()
  external++
  expect(d()).toBe(1)
})

test('unsubscribed computed sees a late initialization', () => {
  let a = atom<any>(() => new AtomInitState(() => 42), 'a')
  let b = computed(() => typeof a(), 'b')
  expect([b(), a(), b()]).toEqual(['object', 42, 'number'])
})

// User code may change anything between two reads, so only the kernel's own
// check of dependencies may reuse a result.
test.each([
  ['action', (cb: () => unknown) => action(cb)()],
  ['computed', (cb: () => unknown) => computed(cb)()],
] as const)('two unsubscribed reads in one %s are independent', (_, run) => {
  let external = 0
  let calls = 0
  let a = atom(0, 'a')
  let b = computed(() => a(), 'b').extend(
    withMiddleware(() => (next) => {
      calls++
      next()
      return external
    }),
  )
  let c = computed(() => b(), 'c')
  c()
  calls = 0
  expect(
    run(() => {
      let first = c()
      external++
      return [first, c()]
    }),
  ).toEqual([0, 1])
  expect(calls).toBeGreaterThanOrEqual(2)

  let tenant = variable<number>('tenant')
  let controller: undefined | AbortController
  let d = computed(() => {
    tenant.set(42)
    controller = abortVar.set()
    return a()
  }, 'd')
  let e = computed(() => d(), 'e')
  let result = run(() => {
    peek(e)
    controller!.abort('later')
    e()
    return [tenant.get(), wrap(() => 1)]
  }) as [undefined | number, () => number]
  expect(result[0]).toBe(undefined)
  expect(result[1]()).toBe(1)
})

test('a write from a trap of a proxied state ends the reuse of a check', () => {
  let once = true
  let a = atom(0, 'a')
  let b = computed(() => a(), 'b')
  let proxied = computed(() => {
    a()
    return new Proxy(
      {},
      {
        getPrototypeOf() {
          if (once) {
            once = false
            a.set(1)
            throw new Error('once')
          }
          return Object.prototype
        },
      },
    )
  }, 'proxied')
  let c = computed(() => {
    b()
    proxied()
    return b()
  }, 'c')

  expect([c(), c(), a(), c()]).toEqual([0, 1, 1, 1])
})
