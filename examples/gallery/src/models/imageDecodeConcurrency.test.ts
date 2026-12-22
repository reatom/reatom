import { expect, test } from 'vitest'

import {
  acquireImageDecodeSlot,
  shutdownImageDecodeQueue,
} from './imageDecodeConcurrency'

test('shutdown keeps a running decode slot occupied until release', async () => {
  const firstController = new AbortController()
  const firstLease = await acquireImageDecodeSlot(firstController.signal)
  firstLease.start()

  shutdownImageDecodeQueue()

  const secondController = new AbortController()
  let secondLeaseResolved = false
  const secondLeasePromise = acquireImageDecodeSlot(
    secondController.signal,
  ).then((lease) => {
    secondLeaseResolved = true
    return lease
  })

  await null
  expect(secondLeaseResolved).toBe(false)

  firstLease.release()
  const secondLease = await secondLeasePromise
  secondLease.start()
  secondLease.release()
})

test('aborting a started decode does not release its slot early', async () => {
  const firstController = new AbortController()
  const firstLease = await acquireImageDecodeSlot(firstController.signal)
  firstLease.start()
  firstController.abort()

  const secondController = new AbortController()
  let secondLeaseResolved = false
  const secondLeasePromise = acquireImageDecodeSlot(
    secondController.signal,
  ).then((lease) => {
    secondLeaseResolved = true
    return lease
  })

  await null
  expect(secondLeaseResolved).toBe(false)

  firstLease.release()
  const secondLease = await secondLeasePromise
  secondLease.start()
  secondLease.release()
})

test('abort before start returns the slot exactly once and skips cancelled requests', async () => {
  const owner = new AbortController()
  const cancelled = new AbortController()
  const signal = new AbortController().signal
  const first = await acquireImageDecodeSlot(owner.signal)
  const abandoned = acquireImageDecodeSlot(cancelled.signal)
  const second = acquireImageDecodeSlot(signal)
  const third = acquireImageDecodeSlot(signal)
  const reason = new Error('left folder')
  cancelled.abort(reason)
  await expect(abandoned).rejects.toBe(reason)
  owner.abort()
  const slot = await second
  first.release()
  shutdownImageDecodeQueue()
  await expect(third).rejects.toMatchObject({ name: 'AbortError' })
  slot.release()
})
