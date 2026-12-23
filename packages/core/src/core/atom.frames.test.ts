import { expect, test } from 'test'

import { isInit, withAbort, withConnectHook } from '../extensions'
import { isCausedBy, isChanged, reset, wrap } from '../methods'
import { _getPrevFrame } from '../methods/context'
import {
  _cacheImpl,
  _read,
  action,
  atom,
  AtomInitState,
  computed,
  context,
  notify,
  STACK,
  withMiddleware,
} from './'

let subsCount = (...atoms: Array<any>) =>
  atoms.map((target) => _read(target)!.subs.length)

test('isChanged sees a change after a reset of the dependency', () => {
  const a = atom(0)
  const b = computed(() => a())
  const c = computed(() => [isChanged(b), a()])

  expect(c()).toEqual([true, 0])
  reset(b)
  a.set(1)
  expect(c()).toEqual([true, 1])
})

test('a captured frame keeps the abort controllers of its dependencies', () => {
  const a = atom(0)
  const b = computed(() => a() % 2, 'b').extend(withAbort())
  const c = computed(() => {
    b()
    return wrap(() => 1)
  })

  const callback = c()
  a.set(2)
  c()
  expect(callback).toThrow('concurrent')
})

test('a captured frame does not get later causes', async () => {
  const a = atom(0)
  const update = action(() => a.set(0))
  const b = computed(async () => {
    a()
    await wrap(Promise.resolve())
    return isCausedBy(update)
  })

  const pending = b()
  update()
  b()
  expect(await pending).toBe(false)
})

test('an unsubscribed read makes a new frame with the same state', () => {
  const a = atom(0)
  const b = computed(() => a())

  b()
  const frame = _read(b)!
  _getPrevFrame(frame)
  b()
  expect(_read(b)).not.toBe(frame)
  expect(_getPrevFrame(_read(b)!)).toBe(frame)
})

test('isInit is false in a subscriber after a cached read', () => {
  const a = atom(0)
  const b = computed(() => {
    isInit()
    return a()
  })
  let init: undefined | boolean

  b()
  b.subscribe(() => (init = isInit()))()
  expect(init).toBe(false)
})

test('unsubscribe after a context reset removes the listener', () => {
  const a = atom(0)
  const off = a.subscribe()
  a.subscribe()
  const frame = _read(a)!
  const depth = STACK.length

  context.reset()
  off()
  expect(STACK.length).toBe(depth)
  expect(frame.subs.length).toBe(1)
})

test('unsubscribe restores the stack when the queue throws', () => {
  const a = atom(0).extend(withConnectHook(() => {}))
  const off = a.subscribe()
  notify()
  const depth = STACK.length
  const { state } = context()
  const { pushQueue } = state

  state.pushQueue = () => {
    throw new Error('queue')
  }
  expect(off).toThrow('queue')
  state.pushQueue = pushQueue
  expect(STACK.length).toBe(depth)
})

test('a subscription during a dependency check does not leak', () => {
  let off: undefined | (() => void)
  const a = atom(0)
  const b = computed(() => {
    const n = a()
    if (n === 1) off = c.subscribe()
    return n
  })
  const c = computed((): number => b())

  c()
  a.set(1)
  c()
  off!()
  notify()
  expect(subsCount(a, b, c)).toEqual([0, 0, 0])
})

test('a subscription during a dependency check gets later updates', () => {
  let off: undefined | (() => void)
  const events: number[] = []
  const trigger = atom(0)
  const x = atom(0)
  const b = computed(() => {
    const n = trigger()
    if (n === 1) off ??= c.subscribe((value) => events.push(value))
    return n
  })
  // `x` is already checked when `b` subscribes
  const c = computed((): number => x() + b())

  c()
  trigger.set(1)
  c()
  notify()
  x.set(2)
  notify()
  expect(c()).toBe(3)
  expect(events.at(-1)).toBe(3)
  off!()
  notify()
  expect(subsCount(trigger, x, b, c)).toEqual([0, 0, 0, 0])
})

test('a nested initializer updates derived states and subscribers', () => {
  const create = () => atom<any>(() => new AtomInitState(() => 42))
  const a = create()
  const b = computed(() => typeof a())
  expect([b(), a(), b()]).toEqual(['object', 42, 'number'])

  const c = create()
  const events: string[] = []
  c.subscribe((value) => events.push(typeof value))
  c()
  notify()
  expect(events).toEqual(['object', 'number'])
})

test('a hostile state does not break the processing counter', () => {
  const value = new Proxy(
    {},
    {
      getPrototypeOf() {
        throw new Error('trap')
      },
    },
  )
  const a = atom<object>({})
  a()
  expect(a.set(value) === value).toBe(true)
  expect(a.__reatom.processing).toBe(0)
})

test('_cacheImpl keeps its signature', () => {
  const a = atom(0).extend(
    withMiddleware(() => (next) => _cacheImpl(next, null, false), 'read'),
  )
  expect(a()).toBe(0)
})
