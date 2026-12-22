import { createDecodeQueue, type DecodeJob } from './decodeQueue'

export type ThumbnailSlotPriority = 'high' | 'background'
type Priority = ThumbnailSlotPriority | (() => ThumbnailSlotPriority)

export const maxParallelThumbnails = Math.max(
  2,
  (globalThis.navigator?.hardwareConcurrency ?? 4) * 2,
)

// Only read live priorities at admission. Fixed background metadata requests
// stay in the FIFO queue without being scanned on each grant.
const candidates = new Set<DecodeJob<Priority>>()
const thumbnails = createDecodeQueue<Priority>(
  'Thumbnail',
  maxParallelThumbnails,
  (takeFirst) => {
    for (const job of candidates) {
      const { priority } = job
      if (
        priority === 'high' ||
        (typeof priority === 'function' && priority() === 'high')
      )
        return job
    }
    return takeFirst()
  },
)

export function acquireThumbnailSlot(
  signal: AbortSignal,
  priority: Priority = 'high',
) {
  return thumbnails.acquire(
    signal,
    priority,
    0,
    priority === 'background' ? undefined : candidates,
  )
}

export const shutdownThumbnailQueue = thumbnails.shutdown
