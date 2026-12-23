// use `vitest` instead of `test` only in this test file
import { beforeEach, describe, expect, test, vi } from 'vitest'

import { catalog } from 'test'

import { withConnectHook } from '../extensions'
import { wrap } from '../methods'
import { type AbortError, isAbort, sleep } from '../utils'
import { action } from './action'
import { atom, clearStack, computed, context } from './atom'
import { notify } from './queues'

clearStack()

const root = context.start()

beforeEach(() => {
  root.run(context.reset)
})

describe('context.reset', () => {
  test('first', () =>
    root.run(() => {
      expect(catalog.page()).toBe(0)

      catalog.page.set(1)
      expect(catalog.page()).toBe(1)
    }))

  test('second', () =>
    root.run(() => {
      expect(catalog.page()).toBe(0)

      catalog.page.set(1)
      expect(catalog.page()).toBe(1)
    }))

  test('wrap abort', async () =>
    root.run(async () => {
      const wrappedPromise = wrap(sleep(10))

      context.reset()

      const error = await wrappedPromise.catch((e) => e)
      expect(isAbort(error)).toBe(true)
      expect((error as AbortError).message).includes('context reset')
    }))

  test('wrap abort inside an action', async () =>
    root.run(async () => {
      const load = action(async () => {
        await wrap(sleep(10))
        return 'landed in a dropped store'
      }, 'load')
      const promise = load()

      context.reset()

      const error = await promise.catch((e) => e)
      expect(isAbort(error)).toBe(true)
      expect((error as AbortError).message).includes('context reset')
    }))

  test('wrapped callback abort inside an action', () =>
    root.run(() => {
      const listen = action(
        () => wrap(() => 'ran in a dropped store'),
        'listen',
      )
      const callback = listen()

      context.reset()

      expect(callback).toThrow('context reset')
    }))
})

describe('unsubscribe after context.reset', () => {
  test('atom missing in the new store', () =>
    root.run(() => {
      const a = atom(0, 'a')
      const staleUnsubscribe = a.subscribe()

      context.reset()

      expect(() => staleUnsubscribe()).not.toThrow()
    }))

  test('fresh subscription of the same atom stays linked', () =>
    root.run(async () => {
      const a = atom(0, 'a')
      const doubled = computed(() => a() * 2, 'doubled')
      const staleUnsubscribe = doubled.subscribe()

      context.reset()

      const fresh = vi.fn()
      doubled.subscribe(fresh)
      expect(fresh).toHaveBeenLastCalledWith(0)

      staleUnsubscribe()

      a.set(1)
      await wrap(sleep())
      expect(fresh).toHaveBeenLastCalledWith(2)

      a.set(2)
      await wrap(sleep())
      expect(fresh).toHaveBeenLastCalledWith(4)
    }))

  test('fresh connection of the same atom is not aborted', () =>
    root.run(async () => {
      let connections = 0
      const disconnect = vi.fn()
      const a = atom(0, 'a').extend(
        withConnectHook(() => {
          const id = ++connections
          return () => disconnect(id)
        }),
      )
      const staleUnsubscribe = a.subscribe()
      await wrap(sleep())
      expect(connections).toBe(1)

      context.reset()

      a.subscribe()
      await wrap(sleep())
      expect(connections).toBe(2)

      staleUnsubscribe()
      await wrap(sleep())
      expect(disconnect).not.toBeCalledWith(2)
    }))

  test('an old action cannot disconnect a fresh connection after reset', () =>
    root.run(() => {
      let disconnected = 0
      const count = atom(0, 'count').extend(
        withConnectHook(() => () => {
          disconnected++
        }),
      )
      const start = action(() => count.subscribe(), 'start')
      const stale = start()
      notify()
      context.reset()
      const fresh = count.subscribe()
      notify()
      stale()
      notify()
      expect(disconnected).toBe(0)
      fresh()
      notify()
      expect(disconnected).toBe(1)
    }))
})
