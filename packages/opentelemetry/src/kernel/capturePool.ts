import type { DropReason } from '../createBatchQueue.ts'

/** Shared admission and disposal for capture, independent of delivery queues. */
export const createCapturePool = (maxSpans: number, changed?: () => void) => {
  const active = new Set<(reason?: DropReason) => void>()
  let spans = 0
  const claim = (span: boolean, settle: (reason?: DropReason) => void) => {
    if (span && spans >= maxSpans) return
    if (span) spans++
    const release = (reason?: DropReason) => {
      if (!active.delete(release)) return
      if (span) spans--
      changed?.()
      settle(reason)
    }
    active.add(release)
    changed?.()
    return release
  }
  return {
    claim,
    get active() {
      return active.size
    },
    dispose() {
      for (const release of active) release('disposed')
    },
  }
}
