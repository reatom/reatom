import { createDecodeQueue, type DecodeJob } from './decodeQueue'

export type BitmapDecodePriority = 'current' | 'zoom' | 'preload'

// Sized createImageBitmap decodes use a separate output budget.
const maxInFlightOutputMegapixels = 32
const bitmaps = createDecodeQueue<BitmapDecodePriority>(
  'Bitmap decode',
  2,
  (_, waiting, used) => {
    let best: DecodeJob<BitmapDecodePriority> | undefined
    for (const job of waiting) {
      if (used + job.cost > maxInFlightOutputMegapixels) continue
      if (job.priority === 'current') return job
      if (!best || (best.priority === 'preload' && job.priority === 'zoom'))
        best = job
    }
    return best
  },
)

export function acquireBitmapDecodeSlot(
  signal: AbortSignal,
  priority: BitmapDecodePriority,
  outputMegapixels: number,
) {
  if (!signal.aborted && priority === 'current') {
    for (const job of bitmaps.waiting) {
      if (job.priority !== 'current') job.cancel('bitmap decode preempted')
    }
  }
  return bitmaps.acquire(signal, priority, outputMegapixels)
}

export const shutdownBitmapDecodeQueue = bitmaps.shutdown
