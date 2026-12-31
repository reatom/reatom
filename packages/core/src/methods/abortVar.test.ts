import { expect, test, vi } from 'test'

import { action } from '../core'
import { isAbort, toAbortError } from '../utils'
import { abortVar, race } from './abortVar'

const controlledPromise = <T>(promise: Promise<T>) =>
  Object.assign(promise, { controller: new AbortController() })

test('race does not abort the settled winner', async () => {
  const winner = controlledPromise(Promise.resolve('winner'))
  const loser = controlledPromise(new Promise<string>(() => {}))

  await expect(race(winner, loser)).resolves.toBe('winner')

  expect(winner.controller.signal.aborted).toBe(false)
  expect(loser.controller.signal.aborted).toBe(true)
})

test('detaching subscriptions reuses an AbortError without aborting their scope', () => {
  const first = abortVar.subscribe()
  const second = abortVar.subscribe()
  first.unsubscribe()
  second.unsubscribe()

  const reason = first.listenerController.signal.reason
  expect(isAbort(reason)).toBe(true)
  expect(second.listenerController.signal.reason).toBe(reason)
  expect(first.controller.signal.aborted).toBe(false)
  expect(second.controller.signal.aborted).toBe(false)
})

test('unsubscribe detaches listeners while active subscriptions receive the parent reason', () =>
  abortVar.createAndRun(() => {
    const parent = abortVar.set()
    const detached = vi.fn()
    const active = vi.fn()
    const subscription = action(() => {
      abortVar.subscribe(detached).unsubscribe()
      return abortVar.subscribe(active)
    })()

    const reason = toAbortError('parent cancelled')
    parent.abort(reason)

    expect(detached).not.toHaveBeenCalled()
    expect(active).toHaveBeenCalledExactlyOnceWith(reason)
    expect(subscription.controller.signal.reason).toBe(reason)
    expect(subscription.listenerController.signal.aborted).toBe(true)
    expect(subscription.listenerController.signal.reason).not.toBe(reason)
  }))

test('subscribe reports an already aborted ancestor synchronously and detaches', () =>
  abortVar.createAndRun(() => {
    const reason = toAbortError('parent cancelled')
    abortVar.require().abort(reason)
    const callback = vi.fn()
    action(() => {
      const child = abortVar.set()
      expect(() => abortVar.subscribe(callback)).toThrow(reason)
      expect(child.signal.reason).toBe(reason)
      expect(callback).toHaveBeenCalledExactlyOnceWith(reason)
    })()
  }))

test('untilUnsubscribe isolates calls and aborts each scope once', () =>
  abortVar.createAndRun(() => {
    const parent = abortVar.require()
    const events: string[] = []
    const listen = abortVar.untilUnsubscribe((name: string) => {
      action(() => {
        abortVar.subscribe(() => events.push(name))
      })()
    })
    const first = listen('first')
    const second = listen('second')
    first()
    first()
    expect(events).toEqual(['first'])
    second()
    expect(events).toEqual(['first', 'second'])
    expect(parent.signal.aborted).toBe(false)
  }))

test('untilUnsubscribe ignores setup return values', () => {
  const stop = vi.fn()
  const returned = vi.fn()
  const unsubscribe = abortVar.untilUnsubscribe(() => {
    abortVar.subscribe(stop)
    return returned
  })()
  unsubscribe()
  expect(returned).not.toHaveBeenCalled()
  expect(stop).toHaveBeenCalledOnce()
  expect(isAbort(stop.mock.calls[0]![0])).toBe(true)
})

test('untilUnsubscribe aborts when setup throws', () => {
  const stop = vi.fn()
  const error = new Error('setup')
  const start = abortVar.untilUnsubscribe(() => {
    abortVar.subscribe(stop)
    throw error
  })
  expect(start).toThrow(error)
  expect(stop).toHaveBeenCalledOnce()
})
