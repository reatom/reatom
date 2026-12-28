import type { Action, AtomLike } from '../core'
import { _copy, _enqueue, _mark, _read, _unlink, ReatomError } from '../core'

/**
 * Removes all computed atom dependencies. Useful for resources / effects
 * invalidation.
 *
 * Note that this method not recall and recompute the atom, it only throws it's
 * deps. Use `retryComputed` to reevaluate the computed.
 *
 * @param target - The reactive atom whose dependencies should be reset.
 * @throws {ReatomError} If the target is an action.
 */
export const reset = <T extends AtomLike>(target: T) => {
  if (!target.__reatom.reactive) {
    throw new ReatomError('Only reactive atoms can be reset')
  }

  const targetFrame = _read(target)
  if (targetFrame) {
    _copy(targetFrame).pubs = [null]
    if (targetFrame.subs.length > 0) {
      _mark(targetFrame)
      // Recompute first to keep shared resources open. A reader may have
      // left in the meantime, so keep one link per current read.
      _enqueue(function cleanup() {
        // A nested notify() can reach cleanup before all reads are known.
        if (target.__reatom.processing)
          return queueMicrotask(() => targetFrame.root.frame.run(cleanup))
        let frame = _read(target)
        if (frame?.root !== targetFrame.root) return
        let used = frame.subs.length ? frame.pubs.slice(1) : []
        for (let i = 1; i < targetFrame.pubs.length; i++) {
          let pub = _read(targetFrame.pubs[i]!.atom)!
          let extra = 0
          for (let sub of pub.subs) if (sub === target) extra++
          for (let dep of used) if (dep?.atom === pub.atom) extra--
          if (extra > 0) _unlink(target, [null, pub])
        }
      }, 'cleanup')
    }
  }
}

/**
 * Retries computed atom by resetting its dependencies and re-evaluating the
 * computed function .
 *
 * @template T - The return type of the atom.
 * @param target - The atom to retry.
 * @returns The result of the atom after retrying.
 * @throws {ReatomError} If the target is not an action.
 */
// @ts-expect-error
export const retryComputed: {
  (target: Action): never

  <T>(target: AtomLike<any, any, T>): T
} = (target: AtomLike) => {
  reset(target)

  return target()
}
