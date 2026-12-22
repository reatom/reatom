import { expect, test } from 'vitest'

import {
  acquireBitmapDecodeSlot,
  shutdownBitmapDecodeQueue,
} from './bitmapDecodeLane'

test('admits the oldest fitting job at the highest priority', async () => {
  const signal = new AbortController().signal
  const active = await acquireBitmapDecodeSlot(signal, 'current', 24)
  const blocker = await acquireBitmapDecodeSlot(signal, 'current', 8)
  const order: string[] = []
  function enqueue(name: string, priority: 'preload' | 'zoom', size: number) {
    return acquireBitmapDecodeSlot(signal, priority, size).then((slot) => {
      order.push(name)
      slot.release()
    })
  }
  const preload = enqueue('preload', 'preload', 8)
  const done = Promise.all([
    preload,
    enqueue('large', 'zoom', 12),
    enqueue('a', 'zoom', 8),
    enqueue('b', 'zoom', 8),
  ])
  blocker.release()
  // Keep the 24 MP slot until the smaller requests have drained.
  await preload
  active.release()
  await done
  expect(order).toEqual(['a', 'b', 'preload', 'large'])
})

test('current demand preempts only queued zoom and preload jobs', async () => {
  const signal = new AbortController().signal
  // At 8 MP each, the two-job limit binds before the output budget.
  const first = await acquireBitmapDecodeSlot(signal, 'preload', 8)
  const second = await acquireBitmapDecodeSlot(signal, 'zoom', 8)
  const current = acquireBitmapDecodeSlot(signal, 'current', 8)
  const zoom = acquireBitmapDecodeSlot(signal, 'zoom', 8)
  const preload = acquireBitmapDecodeSlot(signal, 'preload', 8)
  const next = acquireBitmapDecodeSlot(signal, 'current', 8)
  await Promise.all(
    [zoom, preload].map((p) =>
      expect(p).rejects.toMatchObject({
        name: 'AbortError',
        message: 'bitmap decode preempted',
      }),
    ),
  )
  first.release()
  const slot = await current
  shutdownBitmapDecodeQueue()
  await expect(next).rejects.toMatchObject({ name: 'AbortError' })
  second.release()
  slot.release()
})
