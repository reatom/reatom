export type ThumbnailSlotPriority = 'high' | 'background'

export const maxParallelThumbnails = Math.max(
  2,
  (globalThis.navigator?.hardwareConcurrency ?? 4) * 2,
)

type ThumbnailSlotLease = {
  start: () => void
  release: () => void
}

type ThumbnailQueueEntry = {
  priority: () => ThumbnailSlotPriority
  grant: () => void
  cancel: (error: Error) => void
}

const thumbnailQueue = new Set<ThumbnailQueueEntry>()
// Fixed background reads (including sort metadata) cannot be promoted.
// Keep them in FIFO order without rescanning the whole folder per grant.
const foregroundCandidates = new Set<ThumbnailQueueEntry>()
let activeThumbnailJobs = 0

function createThumbnailAbortError(signal: AbortSignal): Error {
  if (signal.reason instanceof Error) return signal.reason

  const error = new Error(String(signal.reason ?? 'thumbnail request aborted'))
  error.name = 'AbortError'
  return error
}

function runNextThumbnailJob() {
  while (activeThumbnailJobs < maxParallelThumbnails && thumbnailQueue.size) {
    let entry = thumbnailQueue.values().next().value
    for (const candidate of foregroundCandidates) {
      if (candidate.priority() === 'high') {
        entry = candidate
        break
      }
    }
    if (!entry || !thumbnailQueue.delete(entry)) continue

    foregroundCandidates.delete(entry)
    activeThumbnailJobs += 1
    entry.grant()
  }
}

export function acquireThumbnailSlot(
  signal: AbortSignal,
  priority: ThumbnailSlotPriority | (() => ThumbnailSlotPriority) = 'high',
): Promise<ThumbnailSlotLease> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(createThumbnailAbortError(signal))
      return
    }

    let granted = false
    let started = false
    let released = false

    const release = () => {
      if (!granted || released) return
      released = true
      signal.removeEventListener('abort', abort)
      releaseThumbnailSlot()
    }

    const start = () => {
      if (!granted || released) return
      started = true
    }

    const cancel = (error: Error) => {
      if (!thumbnailQueue.delete(entry)) return
      foregroundCandidates.delete(entry)
      signal.removeEventListener('abort', abort)
      reject(error)
    }

    const entry: ThumbnailQueueEntry = {
      priority: typeof priority === 'function' ? priority : () => priority,
      grant: () => {
        granted = true
        resolve({ start, release })
      },
      cancel,
    }

    const abort = () => {
      if (granted) {
        if (!started) release()
        return
      }

      entry.cancel(createThumbnailAbortError(signal))
    }

    signal.addEventListener('abort', abort, { once: true })
    thumbnailQueue.add(entry)
    if (priority !== 'background') foregroundCandidates.add(entry)
    runNextThumbnailJob()
  })
}

function releaseThumbnailSlot() {
  activeThumbnailJobs = Math.max(0, activeThumbnailJobs - 1)
  runNextThumbnailJob()
}

export function shutdownThumbnailQueue(): void {
  for (const entry of thumbnailQueue) {
    const error = new Error('Thumbnail queue shut down')
    error.name = 'AbortError'
    entry.cancel(error)
  }
}
