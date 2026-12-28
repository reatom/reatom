import { expect, test } from 'test'

import { withAsync, withAsyncData } from '../async'
import { action, atom, computed, isConnected, notify } from '../core'
import { withConnectHook } from '../extensions'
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

test('retry closes the resources of a computed after unsubscribe', async () => {
  const log: string[] = []
  const socket = atom(0, 'socket').extend(
    withConnectHook(() => {
      log.push('open')
      return () => {
        log.push('close')
      }
    }),
  )
  const list = computed(async () => socket(), 'list').extend(
    withAsyncData({ initState: 0 }),
  )

  const unsubscribe = list.data.subscribe()
  await wrap(sleep())
  list.retry()
  await wrap(sleep())
  expect(log).toEqual(['open'])

  unsubscribe()
  await wrap(sleep())
  expect(isConnected(socket)).toBe(false)
  expect(log).toEqual(['open', 'close'])
})

test('a called action disconnects with the last subscriber of ready', async () => {
  const save = action(async () => true, 'save').extend(withAsync())

  const unsubscribe = save.ready.subscribe()
  await wrap(save())
  await wrap(sleep())
  unsubscribe()
  await wrap(sleep())

  expect(isConnected(save)).toBe(false)
})

test.each(['after reset', 'during retry'])(
  'a new reader keeps the connection when the first leaves %s',
  (when) => {
    const id = atom(1, 'id')
    let closing = false
    const item = computed(() => {
      if (closing) stop()
      return id()
    }, 'item')
    const stop = computed((): number => item(), 'firstView').subscribe()

    if (when === 'after reset') {
      reset(item)
      stop()
    } else {
      closing = true
      retryComputed(item)
    }
    const view = computed(() => item(), 'nextView')
    const unsubscribe = view.subscribe()
    notify()

    id.set(2)
    expect(view()).toBe(2)
    unsubscribe()
    expect(isConnected(id)).toBe(false)
  },
)

test('a nested notify after retry keeps the new subscription', async () => {
  const id = atom(1, 'id')
  const flush = atom(false, 'flush')
  const gate = computed(() => {
    if (flush()) notify()
    return 0
  }, 'gate')
  const item = computed(() => gate() + id(), 'item')
  const stop = item.subscribe()

  retryComputed(item)
  const start = atom(false, 'start')
  const off = start.subscribe((value) => flush.set(value))
  start.set(true)
  await wrap(sleep())

  id.set(2)
  expect(item()).toBe(2)
  off()
  stop()
})

test('retry releases a dropped dependency that also retried', () => {
  const inbox = atom(1, 'inbox')
  const archive = atom(2, 'archive')
  let folder = inbox
  let visible = true
  const count = computed(() => folder(), 'count')
  const view = computed(() => visible && count(), 'view')
  const stop = view.subscribe()

  visible = false
  retryComputed(view)
  folder = archive
  retryComputed(count)
  notify()

  expect(isConnected(inbox)).toBe(false)
  expect(isConnected(archive)).toBe(false)
  stop()
})
