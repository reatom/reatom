import type { Action, AtomLike } from '../core'
import { _copy, _mark, _read, _unlink, ReatomError } from '../core'

/**
 * Removes all computed atom dependencies. Useful for resources / effects
 * invalidation.
 *
 * Copies the live frame, unlinks the previous publishers so `subs` stays
 * bidirectional, then drops those pubs on the copy. The atom is not recomputed;
 * use `retryComputed` to reevaluate.
 *
 * @param target - The reactive atom whose dependencies should be reset.
 * @throws {ReatomError} If the target is an action.
 */
export const reset = <T extends AtomLike>(target: T) => {
  if (!target.__reatom.reactive) {
    throw new ReatomError('Only reactive atoms can be reset')
  }

  let targetFrame = _read(target)
  if (targetFrame) {
    let newFrame = _copy(targetFrame)
    _unlink(target, newFrame.pubs)
    newFrame.pubs.length = 1
    if (newFrame.subs.length > 0) {
      _mark(newFrame)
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
