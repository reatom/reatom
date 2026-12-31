import { expect, test, vi } from 'test'

import { withAsync, withAsyncData } from '../async'
import { action, atom, computed, context } from '../core'
import { withAbort } from '../extensions'
import { wrap } from '../methods'
import { isAbort, sleep } from '../utils'
import { withCssTransition } from './withCssTransition'

/** A native target where the test decides when the old view is captured. */
const createTarget = (failure?: Error) => {
  let gates: Array<() => Promise<unknown>> = []
  return {
    gates,
    startViewTransition: vi.fn((update: () => Promise<unknown>) => {
      gates.push(update)
      let result = failure ? Promise.reject(failure) : Promise.resolve()
      return {
        ready: result,
        updateCallbackDone: result,
        finished: result,
      } as unknown as ViewTransition
    }),
  }
}

/** Opens a gate and tells when it is released. */
const open = (gate: () => Promise<unknown>) => {
  let state = { released: false }
  gate().then(() => (state.released = true))
  return state
}

test('keeps the promise, arguments, result and error of an action', async () => {
  let target = createTarget()
  let error = new Error('test')
  let origin: undefined | Promise<string>
  let load = action((id: string, fail: boolean) => {
    origin = fail ? Promise.reject(error) : Promise.resolve(id)
    return origin
  }, 'load').extend(withCssTransition(undefined, target))

  let success = load('a', false)
  expect(success).toBe(origin)
  expect(await wrap(success)).toBe('a')

  let failure = load('b', true)
  expect(failure).toBe(origin)
  await wrap(expect(failure).rejects.toBe(error))

  expect(target.startViewTransition).toBeCalledTimes(2)
  expect('ready' in load).toBe(false)
})

test('does not start for a source that throws or returns no promise', () => {
  let target = createTarget()
  let sync = action((fail: boolean) => {
    if (fail) throw new Error('sync')
    return 1
  }, 'sync').extend(withCssTransition(undefined, target))

  expect(sync(false)).toBe(1)
  expect(() => sync(true)).toThrow('sync')
  expect(target.startViewTransition).toBeCalledTimes(0)
})

test('starts once for each promise of an atom', async () => {
  let target = createTarget()
  let id = atom(1, 'id')
  let origins: Array<Promise<number>> = []
  let data = computed(() => {
    let promise = Promise.resolve(id())
    origins.push(promise)
    return promise
  }, 'data').extend(withCssTransition(undefined, target))

  data.subscribe()
  expect(data()).toBe(origins[0])
  data()
  expect(target.startViewTransition).toBeCalledTimes(1)

  id.set(2)
  await wrap(sleep())
  expect(data()).toBe(origins[1])
  expect(target.startViewTransition).toBeCalledTimes(2)
})

test('starts once in each context for a shared promise', () => {
  let target = createTarget()
  let promise = Promise.resolve()
  let data = atom(promise, 'data').extend(withCssTransition(undefined, target))

  let read = () => {
    data()
    data()
  }
  context.start(read)
  expect(target.startViewTransition).toBeCalledTimes(1)
  context.start(read)
  expect(target.startViewTransition).toBeCalledTimes(2)
})

test('opens the gate when the promise settles', async () => {
  let target = createTarget()
  let settle = { resolve: () => {}, reject: (_: unknown) => {} }
  let load = action(
    () =>
      new Promise<void>((resolve, reject) => (settle = { resolve, reject })),
    'load',
  ).extend(withCssTransition(undefined, target))

  load()
  let success = open(target.gates[0]!)
  await wrap(sleep(10))
  expect(success.released).toBe(false)
  settle.resolve()
  await wrap(sleep())
  expect(success.released).toBe(true)

  load()
  let failure = open(target.gates[1]!)
  await wrap(sleep(10))
  expect(failure.released).toBe(false)
  settle.reject(new Error('test'))
  await wrap(sleep())
  expect(failure.released).toBe(true)
})

test.each(['before', 'after'])(
  'opens the gate on abort, applied %s withAbort',
  async (order) => {
    let target = createTarget()
    let transition = withCssTransition(undefined, target)
    let load = action(() => new Promise(() => {}), 'load')
    if (order === 'before') load.extend(transition)
    let abortable = load.extend(withAbort())
    if (order === 'after') load.extend(transition)

    let promise = abortable()
    let gate = open(target.gates[0]!)
    await wrap(sleep(10))
    expect(gate.released).toBe(false)

    abortable.abort()
    let error = await wrap(promise.catch((error: unknown) => error))
    expect(isAbort(error)).toBe(true)
    expect(gate.released).toBe(true)
  },
)

test('counts the delay from the source call', async () => {
  vi.useFakeTimers()
  try {
    let target = createTarget()
    let load = action(() => new Promise(() => {}), 'load').extend(
      withCssTransition(200, target),
    )

    load()
    vi.advanceTimersByTime(150)
    let gate = open(target.gates[0]!)
    await wrap(vi.advanceTimersByTimeAsync(49))
    expect(gate.released).toBe(false)
    await wrap(vi.advanceTimersByTimeAsync(1))
    expect(gate.released).toBe(true)

    load()
    vi.advanceTimersByTime(300)
    let late = open(target.gates[1]!)
    await wrap(vi.advanceTimersByTimeAsync(0))
    expect(late.released).toBe(true)
  } finally {
    vi.useRealTimers()
  }
})

test('the delay does not depend on a source that settles earlier', async () => {
  vi.useFakeTimers()
  try {
    let target = createTarget()
    let load = action(async () => {}, 'load').extend(
      withCssTransition(200, target),
    )

    load()
    let gate = open(target.gates[0]!)
    await wrap(vi.advanceTimersByTimeAsync(199))
    expect(gate.released).toBe(false)
    await wrap(vi.advanceTimersByTimeAsync(1))
    expect(gate.released).toBe(true)
  } finally {
    vi.useRealTimers()
  }
})

test('runs the source without a DOM or support', async () => {
  expect(globalThis.document).toBe(undefined)
  let server = action(async () => 1, 'server').extend(withCssTransition())
  let old = action(async () => 2, 'old').extend(
    withCssTransition(undefined, {}),
  )

  expect(await wrap(server())).toBe(1)
  expect(await wrap(old())).toBe(2)
})

test('resolves the default document when the source runs', async () => {
  let load = action(async () => {}, 'load').extend(withCssTransition())
  let target = createTarget()
  vi.stubGlobal('document', target)
  try {
    await wrap(load())
    expect(target.startViewTransition).toBeCalledTimes(1)
  } finally {
    vi.unstubAllGlobals()
  }
})

test('visual failures do not reach the source', async () => {
  // An unhandled rejection fails the test run.
  let rejecting = createTarget(new Error('visual'))
  let throwing = {
    startViewTransition: () => {
      throw new Error('visual')
    },
  }
  let load = action(async () => 1, 'load').extend(
    withCssTransition(undefined, rejecting),
    withCssTransition(undefined, throwing),
  )

  expect(await wrap(load())).toBe(1)
  expect(rejecting.startViewTransition).toBeCalledTimes(1)
  await wrap(sleep())
})

test('works with withAsync and withAsyncData', async () => {
  let target = createTarget()
  let save = action(async (value: number) => value, 'save').extend(
    withAsync(),
    withCssTransition(undefined, target),
  )
  let list = computed(async () => [1], 'list').extend(
    withCssTransition(undefined, target),
    withAsyncData({ initState: [] as number[] }),
  )

  list.data.subscribe()
  await wrap(save(1))
  await wrap(sleep())

  expect(save.ready()).toBe(true)
  expect(list.data()).toEqual([1])
  expect(target.startViewTransition).toBeCalledTimes(2)
})
