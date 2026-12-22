import { expect, test } from 'vitest'

import {
  acquireThumbnailSlot,
  maxParallelThumbnails,
} from './thumbnailConcurrency'

test('queued promotion takes effect without restarting active leases', async () => {
  const active = await Promise.all(
    Array.from({ length: maxParallelThumbnails }, () =>
      acquireThumbnailSlot(new AbortController().signal),
    ),
  )
  active.forEach((lease) => lease.start())
  let priority: 'background' | 'high' = 'background'
  const order: string[] = []
  const first = acquireThumbnailSlot(
    new AbortController().signal,
    'background',
  ).then((lease) => {
    order.push('background')
    return lease
  })
  const promoted = acquireThumbnailSlot(
    new AbortController().signal,
    () => priority,
  ).then((lease) => {
    order.push('promoted')
    return lease
  })
  priority = 'high'
  active[0]!.release()
  const promotedLease = await promoted
  expect(order).toEqual(['promoted'])
  promotedLease.release()
  const firstLease = await first
  expect(order).toEqual(['promoted', 'background'])
  firstLease.release()
  active.forEach((lease) => lease.release())
})

test('foreground admission skips cancelled jobs and stops at the first high priority', async () => {
  const active = await Promise.all(
    Array.from({ length: maxParallelThumbnails }, () =>
      acquireThumbnailSlot(new AbortController().signal),
    ),
  )
  const cancelled = new AbortController()
  let reads = 0
  const read = () => {
    reads++
    return 'high' as const
  }
  const rejected = acquireThumbnailSlot(cancelled.signal, read)
  const waiting = Array.from({ length: 256 }, () =>
    acquireThumbnailSlot(new AbortController().signal, read),
  )
  cancelled.abort()
  await expect(rejected).rejects.toMatchObject({ name: 'AbortError' })
  active[0]!.release()
  for (const pending of waiting) (await pending).release()
  active.forEach((lease) => lease.release())
  expect(reads).toBe(waiting.length)
})

test('background FIFO survives promotion and cancellation between grants', async () => {
  const active = await Promise.all(
    Array.from({ length: maxParallelThumbnails }, () =>
      acquireThumbnailSlot(new AbortController().signal),
    ),
  )
  const signal = new AbortController().signal
  const cancel = new AbortController()
  const first = acquireThumbnailSlot(signal, 'background')
  const skipped = acquireThumbnailSlot(cancel.signal, 'background')
  const last = acquireThumbnailSlot(signal, 'background')
  active[0]!.release()
  const lease = await first
  const high = acquireThumbnailSlot(signal, 'high')
  const appended = acquireThumbnailSlot(signal, 'background')
  cancel.abort()
  await expect(skipped).rejects.toMatchObject({ name: 'AbortError' })
  lease.release()
  for (const pending of [high, last, appended]) (await pending).release()
  active.forEach((lease) => lease.release())
})
