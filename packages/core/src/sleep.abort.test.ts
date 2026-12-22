import { expect, test, vi } from 'test'

import { action, atom } from './core'
import { withAbort, withConnectHook } from './extensions'
import { abortVar, wrap } from './methods'
import { isAbort, noop, sleep } from './utils'

test('sleep clears its timer when the awaiting frame is aborted', async () => {
  vi.useFakeTimers()

  try {
    let caught: unknown

    const target = atom(0, 'target').extend(
      withConnectHook(async () => {
        try {
          while (true) {
            await wrap(sleep(10 * 60 * 1000))
          }
        } catch (error) {
          caught = error
        }
      }),
    )

    const unsubscribe = target.subscribe(noop)
    await Promise.resolve()

    expect(vi.getTimerCount()).toBe(1)

    unsubscribe()
    // the rejection reaches the catch a few microtasks later
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()

    expect(isAbort(caught)).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
  } finally {
    vi.useRealTimers()
  }
})

// Loops from other test files can add `sleep()` timers here, so count only ours.
const timers = new Set<unknown>()

const withFakeTimers = (cb: () => Promise<void>) => async () => {
  vi.useFakeTimers()
  const { setTimeout, clearTimeout } = globalThis
  timers.clear()
  vi.stubGlobal('setTimeout', (cb: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timers.delete(timer)
      cb()
    }, ms)
    if (ms > 0) timers.add(timer)
    return timer
  })
  vi.stubGlobal('clearTimeout', (timer?: ReturnType<typeof setTimeout>) => {
    timers.delete(timer)
    clearTimeout(timer)
  })
  try {
    await cb()
  } finally {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  }
}

/** Starts `wrap(target)` in its own abortable call. */
const wait = (target: Promise<unknown>) => {
  const result = { state: 'pending', abort: () => {} }
  const run = action(async () => {
    result.abort = () => controller.abort('test')
    const { controller } = abortVar.subscribe()
    await wrap(target)
  }, 'wait')
  run().then(
    () => (result.state = 'done'),
    (error) => (result.state = isAbort(error) ? 'aborted' : 'failed'),
  )
  return result
}

const flush = () => vi.advanceTimersByTimeAsync(0)

test(
  'sleep resolves on time inside and outside of wrap',
  withFakeTimers(async () => {
    const wrapped = wait(sleep(100))
    const plain = vi.fn()
    sleep(100).then(plain)

    await wrap(vi.advanceTimersByTimeAsync(99))
    expect(wrapped.state).toBe('pending')
    expect(plain).toBeCalledTimes(0)

    await wrap(vi.advanceTimersByTimeAsync(1))
    expect(wrapped.state).toBe('done')
    expect(plain).toBeCalledTimes(1)
    expect(timers.size).toBe(0)
  }),
)

test(
  'sleep clears its timer when the frame is already aborted',
  withFakeTimers(async () => {
    let caught: unknown
    await action(async () => {
      const { controller } = abortVar.subscribe()
      controller.abort('test')
      try {
        await wrap(sleep(100))
      } catch (error) {
        caught = error
      }
    }, 'aborted')()

    expect(isAbort(caught)).toBe(true)
    expect(timers.size).toBe(0)
  }),
)

test(
  'repeated aborts leave only the timer of the last call',
  withFakeTimers(async () => {
    const done = vi.fn()
    const debounced = action(async (value: number) => {
      await wrap(sleep(100))
      done(value)
    }, 'debounced').extend(withAbort())

    for (let i = 0; i < 5; i++) {
      debounced(i).catch(noop)
      await wrap(flush())
      expect(timers.size).toBe(1)
    }

    await wrap(vi.advanceTimersByTimeAsync(100))
    expect(done.mock.calls).toEqual([[4]])
    expect(timers.size).toBe(0)
  }),
)

test(
  'an abort of one consumer does not stop a shared sleep for the others',
  withFakeTimers(async () => {
    const shared = sleep(100)
    const first = wait(shared)
    const second = wait(shared)

    first.abort()
    first.abort()
    await wrap(flush())
    expect(first.state).toBe('aborted')
    expect(timers.size).toBe(1)

    await wrap(vi.advanceTimersByTimeAsync(100))
    expect(second.state).toBe('done')
  }),
)

test(
  'a plain await keeps the timer of a shared sleep',
  withFakeTimers(async () => {
    const shared = sleep(100)
    const wrapped = wait(shared)
    const plain = vi.fn()
    void (async () => plain(await shared))()
    const raced = vi.fn()
    Promise.race([shared]).then(raced)
    await wrap(flush())

    wrapped.abort()
    await wrap(vi.advanceTimersByTimeAsync(100))
    expect(wrapped.state).toBe('aborted')
    expect(plain).toBeCalledTimes(1)
    expect(raced).toBeCalledTimes(1)
  }),
)

test(
  'a consumer that comes after the abort waits only for the rest of the time',
  withFakeTimers(async () => {
    const shared = sleep(100)
    const first = wait(shared)
    await wrap(vi.advanceTimersByTimeAsync(60))
    first.abort()
    await wrap(flush())
    expect(timers.size).toBe(0)

    const late = wait(shared)
    await wrap(vi.advanceTimersByTimeAsync(39))
    expect(late.state).toBe('pending')
    await wrap(vi.advanceTimersByTimeAsync(1))
    expect(late.state).toBe('done')
  }),
)

test(
  'a late consumer does not depend on corrections of the system clock',
  withFakeTimers(async () => {
    const shared = sleep(100)
    const first = wait(shared)
    await wrap(vi.advanceTimersByTimeAsync(60))
    first.abort()
    vi.setSystemTime(Date.now() + 60 * 60 * 1000)

    const late = wait(shared)
    await wrap(vi.advanceTimersByTimeAsync(39))
    expect(late.state).toBe('pending')
    await wrap(vi.advanceTimersByTimeAsync(1))
    expect(late.state).toBe('done')
  }),
)

test(
  'a consumer that comes after the time is over does not start a timer',
  withFakeTimers(async () => {
    const shared = sleep(100)
    const first = wait(shared)
    await wrap(flush())
    first.abort()
    await wrap(vi.advanceTimersByTimeAsync(200))

    const late = wait(shared)
    const plain = vi.fn()
    shared.then(plain)
    expect(timers.size).toBe(0)
    await wrap(flush())
    expect(late.state).toBe('done')
    expect(plain).toBeCalledTimes(1)
  }),
)

test('sleep keeps the order and the identity of a native promise', async () => {
  const order = async (make: () => Promise<unknown>) => {
    const log: string[] = []
    const promise = make()
    const last = Promise.prototype.then.call(promise, () => log.push('native'))
    void (async () => {
      await promise
      log.push('await')
    })()
    promise.then(() => {
      log.push('then')
      queueMicrotask(() => log.push('microtask'))
    })
    await last
    await new Promise((resolve) => setTimeout(resolve))
    log.push(String(await Promise.race([promise, 'lost'])))
    return log
  }

  expect(await order(() => sleep(1))).toEqual(
    await order(() => new Promise((resolve) => setTimeout(resolve, 1))),
  )
  expect(sleep()).toBeInstanceOf(Promise)
  expect(sleep().constructor).toBe(Promise)
})

test(
  'an abort from a plain consumer does not reach an earlier wrap',
  withFakeTimers(async () => {
    const shared = sleep(100)
    const first = wait(shared)
    shared.then(() => first.abort())
    await wrap(vi.advanceTimersByTimeAsync(100))
    expect(first.state).toBe('done')
  }),
)

test(
  'a frozen sleep promise resolves for all consumers',
  withFakeTimers(async () => {
    const shared = Object.freeze(sleep(100))
    const wrapped = wait(shared)
    const plain = vi.fn()
    shared.then(plain)
    await wrap(vi.advanceTimersByTimeAsync(100))
    expect(wrapped.state).toBe('done')
    expect(plain).toBeCalledTimes(1)
  }),
)

test('sleep works without `performance`', async () => {
  vi.stubGlobal('performance', undefined)
  try {
    await sleep(1)
  } finally {
    vi.unstubAllGlobals()
  }
})
