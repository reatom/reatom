import { expect, test, vi } from 'test'

import { withAsync } from '../async'
import { _read, action, atom, computed, isConnected, notify } from '../core'
import { withDisconnectHook } from '../extensions'
import { sleep } from '../utils'
import { reset, retryComputed } from './retry'
import { wrap } from './wrap'

test('action retry disabled by default', async () => {
  const name = 'actionRetryDisabled'
  const fetch = action(async (param: number) => param, `${name}.fetch`).extend(
    withAsync(),
  )

  expect(() => retryComputed(fetch)).toThrow('Only reactive atoms can be reset')
})

test('retryComputed should recalculate dependent computeds', async () => {
  const computedA = computed(() => Math.random(), 'computedA')
  const computedB = computed(() => computedA() * 10, 'computedB')

  // Subscribe to both to track them
  const valuesA: number[] = []
  const valuesB: number[] = []

  computedA.subscribe((v) => valuesA.push(v))
  computedB.subscribe((v) => valuesB.push(v))

  // Wait for initial subscriptions to settle
  await wrap(Promise.resolve())

  const initialA = valuesA[0]!
  const initialB = valuesB[0]!

  expect(initialB).toBe(initialA * 10)
  expect(valuesA.length).toBe(1)
  expect(valuesB.length).toBe(1)

  // Retry computedA - should recalculate both A and B
  retryComputed(computedA)

  // Wait for notifications to propagate
  await wrap(Promise.resolve())

  const newA = valuesA[1]!
  const newB = valuesB[1]!

  expect(valuesA.length).toBe(2)
  expect(valuesB.length).toBe(2) // This is the bug - computedB is not notified
  expect(newA).not.toBe(initialA) // Should be a new random value
  expect(newB).toBe(newA * 10) // computedB should have recalculated
})

test('retryComputed on a subscribed computed does not duplicate publisher subs', () => {
  const name = 'retryComputedSubsGraph'
  const a = atom(0, `${name}.a`)
  const c = computed(() => a(), `${name}.c`)
  const un = c.subscribe()

  expect(_read(a)!.subs.filter((sub) => sub === c)).toEqual([c])

  retryComputed(c)
  expect(_read(a)!.subs.filter((sub) => sub === c)).toEqual([c])

  retryComputed(c)
  retryComputed(c)
  expect(_read(a)!.subs.filter((sub) => sub === c)).toEqual([c])
  expect(c()).toBe(0)

  un()
  expect(isConnected(a)).toBe(false)
  expect(_read(a)!.subs.includes(c)).toBe(false)

  c.subscribe()
  expect(_read(a)!.subs.filter((sub) => sub === c)).toEqual([c])
  expect(isConnected(a)).toBe(true)
})

test('reset then unsubscribe unlinks publishers without recompute', async () => {
  const name = 'resetThenUnsubscribe'
  const disconnect = vi.fn()
  const a = atom(0, `${name}.a`).extend(withDisconnectHook(disconnect))
  const c = computed(() => a(), `${name}.c`)
  const un = c.subscribe()

  await wrap(sleep())
  expect(isConnected(a)).toBe(true)
  expect(_read(a)!.subs.filter((sub) => sub === c)).toEqual([c])
  expect(disconnect).toBeCalledTimes(0)

  reset(c)
  expect(_read(c)!.pubs.length).toBe(1)
  expect(isConnected(a)).toBe(false)
  expect(_read(a)!.subs.includes(c)).toBe(false)

  un()
  expect(isConnected(c)).toBe(false)
  expect(isConnected(a)).toBe(false)

  notify()
  await wrap(sleep())
  expect(disconnect).toBeCalledTimes(1)
})
