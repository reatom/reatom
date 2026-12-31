import {
  _enqueue,
  _read,
  type Action,
  action,
  atom,
  type AtomLike,
  type Computed,
  isAction,
  top,
  withMiddleware,
} from '../core'
import { withCallHook, withComputed } from '../extensions'
import { cacheVar, type CacheVarState } from '../extensions/withCache'
import { withMemo } from '../extensions/withMemo'
import { getCalls, ifChanged, memoKey, peek } from '../methods'
import { isAbort } from '../utils'
import type { AsyncDataExt } from './withAsyncData'
import type {
  AsyncStatus,
  AsyncStatusNeverPending,
} from './withAsyncStatus.types'

export * from './withAsyncStatus.types'

/**
 * Atom that tracks the detailed status of async operations. Provides boolean
 * flags for current state and historical state tracking.
 */
export interface AsyncStatusAtom<
  State = never,
  InitState = State,
  Err = Error,
> extends Computed<AsyncStatus<State, InitState, Err>> {
  /**
   * Resets the status atom to initial state, clearing all history flags. Useful
   * when you want to treat the next async call as a "first" call again.
   */
  reset: Action<[], AsyncStatusNeverPending<State, InitState, Err>>
}

/**
 * Initial state for async status tracking. Represents a state where no async
 * operation has ever been initiated.
 */
export const asyncStatusInitState: AsyncStatus<any, any, any> = {
  isPending: false,
  isFulfilled: false,
  isRejected: false,
  isSettled: false,

  isFirstPending: false,
  isEverPending: false,
  isEverSettled: false,

  isSWR: false,

  data: undefined as never,
  error: undefined,
}

export interface StatusHistory {
  calls: WeakSet<object>
  pending: number
}

/**
 * Extension that adds detailed status tracking to async atoms or actions.
 * Provides fine-grained state information about async operations including
 * current state, first-time flags, and historical tracking.
 *
 * Used internally by {@link withAsync} when the `status` option is enabled.
 *
 * **Status Properties:**
 *
 * Current state flags (mutually exclusive when settled):
 *
 * - `isPending` - An async operation is currently in progress
 * - `isFulfilled` - The last completed operation succeeded
 * - `isRejected` - The last completed operation failed (non-abort errors only)
 * - `isSettled` - The operation has completed (either fulfilled or rejected)
 * - `error` - The parsed rejection, or the original error if parsing returned
 *   null or undefined. Clearing `error` explicitly clears it here too.
 *
 * Historical tracking flags:
 *
 * - `isFirstPending` - This is the first-ever pending state (useful for initial
 *   loading UI)
 * - `isEverPending` - At least one async operation has been started
 * - `isEverSettled` - At least one async operation has completed
 *
 * **Abort Handling:**
 *
 * Aborted operations are treated specially - they don't set `isRejected` to
 * true. After an abort, the status returns to the last settled state
 * (fulfilled/rejected) if one exists, otherwise it goes to a "first aborted"
 * state.
 *
 * **Named Status Types:**
 *
 * Each possible status state has a corresponding TypeScript type for precise
 * type narrowing:
 *
 * - {@link AsyncStatusNeverPending} - Initial state, no operation started yet
 * - {@link AsyncStatusFirstPending} - First async operation in progress
 * - {@link AsyncStatusAnotherPending} - Subsequent operation in progress (after
 *   settlement)
 * - {@link AsyncStatusFulfilled} - Last operation completed successfully
 * - {@link AsyncStatusRejected} - Last operation failed with an error
 * - {@link AsyncStatusFirstAborted} - First operation was aborted before
 *   settling
 * - {@link AsyncStatusAbortedPending} - Pending after a previous abort
 * - {@link AsyncStatusAbortedFulfill} - Fulfilled state restored after abort
 * - {@link AsyncStatusAbortedReject} - Rejected state restored after abort
 *
 * Union types:
 *
 * - {@link AsyncStatusPending} - Any pending state (First | Another | Aborted)
 * - {@link AsyncStatusAbortedSettle} - Any post-abort settled state (Fulfill |
 *   Reject)
 * - {@link AsyncStatus} - Union of all possible status states
 *
 * @example
 *   // Enable status tracking via withAsync options:
 *   const fetchUser = action(async (id: string) => {
 *     const res = await wrap(fetch(`/api/users/${id}`))
 *     return await wrap(res.json())
 *   }, 'fetchUser').extend(withAsync({ status: true }))
 *
 *   // Track status changes:
 *   fetchUser.status() // { isPending: false, isFirstPending: false, ... }
 *
 *   fetchUser('123')
 *   fetchUser.status() // { isPending: true, isFirstPending: true, ... }
 *
 *   await wrap(promise)
 *   fetchUser.status() // { isPending: false, isFulfilled: true, isSettled: true, ... }
 *
 * @example
 *   // Use for conditional UI rendering:
 *   const status = fetchUser.status()
 *
 *   if (status.isFirstPending) {
 *     return <Skeleton /> // Show skeleton only on first load
 *   }
 *   if (status.isPending) {
 *     return <Spinner /> // Show spinner on subsequent loads
 *   }
 *   if (status.isRejected) {
 *     return <ErrorMessage />
 *   }
 *
 * @example
 *   // Reset status to treat next call as first:
 *   fetchUser.status.reset()
 *   fetchUser.status().isEverPending // false
 *
 * @returns An object containing the `status` computed atom with a `reset`
 *   action
 */
export const withAsyncStatus =
  <
    State = never,
    InitState = State,
    Err = Error,
    Target extends AtomLike = AtomLike,
  >(
    histories: WeakMap<object, StatusHistory>,
  ) =>
  (target: Target): { status: AsyncStatusAtom<State, InitState, Err> } => {
    // TODO support not AsyncExt targets
    const asyncTarget = target as Target & Partial<AsyncDataExt>

    const getDataValue = () => asyncTarget.data?.()

    const getMeta = () =>
      memoKey('meta', () => ({
        calls: new WeakSet<object>(),
        pending: 0,
        /** The last result, an abort is not a result */
        result: undefined as undefined | 'fulfilled' | { error: Err },
        /** The cache mark of the last call */
        cacheState: undefined as undefined | CacheVarState,
      }))

    const status = atom<AsyncStatus<State, InitState, Err>>(
      () =>
        (target as any).data
          ? {
              ...asyncStatusInitState,
              data: getDataValue(),
            }
          : asyncStatusInitState,
      `${target.name}.status`,
    ).extend(
      (target) => ({
        reset: action(
          () =>
            target.set(() => {
              let meta = getMeta()
              meta.result = meta.cacheState = undefined
              meta.pending = 0
              histories.set(top().root, { calls: new WeakSet(), pending: 0 })

              return {
                ...asyncStatusInitState,
                data: getDataValue(),
              }
            }) as AsyncStatusNeverPending<State, InitState, Err>,
          `${target.name}.reset`,
        ),
      }),

      // Do not follow the promises here, it would be a second list of the running
      // calls. `pending` knows if something runs, `onSettle` knows how it ended.
      withComputed((state) => {
        const meta = getMeta()

        // A new call and a settled one both update this status, so it does not
        // subscribe to `pending`: a body can read its own status.
        const call = isAction(target) ? getCalls(target).at(-1) : target()
        const history = histories.get(top().root)
        const pending = history?.pending ?? peek(asyncTarget.pending!)
        const started = pending - meta.pending
        meta.pending = pending

        const isCalled = !!call && !meta.calls.has(call)
        if (isCalled) {
          meta.calls.add(call)
          const cacheState = cacheVar.first(_read(target)!)
          // a call that joins a running request keeps its `isSWR`
          if (!cacheState || cacheState.payload) meta.cacheState = cacheState
        }

        if (!meta.cacheState?.isSWR) meta.cacheState = undefined

        const rejections = getCalls(asyncTarget.onReject!)
        const settlements = getCalls(asyncTarget.onSettle!)
        const results = settlements
          .map((call) => call.payload)
          .filter((result) => !history || history.calls.has(result.params))
        const last = results.findLast(
          (result) => !('error' in result && isAbort(result.error)),
        )
        if (last && 'error' in last) {
          let error = last.error
          if (error == null) {
            // onReject receives the original reason before parseError runs.
            const reason = rejections.findLast(
              ({ params }) => params[1] === last.params,
            )?.params[0]
            if (reason != null && !(reason instanceof Promise)) {
              error =
                reason instanceof Error ? reason : new Error(String(reason))
            }
          }
          meta.result = { error }
        } else if (last) {
          meta.result = 'fulfilled'
        }
        const result = meta.result
        const isPending = pending > 0
        const isFulfilled = !isPending && result === 'fulfilled'
        const isRejected = !isPending && !!result && result !== 'fulfilled'
        let error = state.error
        ifChanged(asyncTarget.error!, (value) => {
          error = value
        })
        // A rejection or abort restores the last error. Later explicit writes win.
        if (isFulfilled || (history && !result)) error = undefined
        else if (isRejected && (results.length || !state.isRejected))
          error = result.error
        else if (settlements.length && !results.length) error = state.error
        const isFirstPending =
          started > 0
            ? started === 1 && !state.isEverPending
            : state.isFirstPending

        return {
          isPending,
          isFulfilled,
          isRejected,
          isSettled: isFulfilled || isRejected,

          isFirstPending: isPending && !result && isFirstPending,
          isEverPending: state.isEverPending || isPending || !!result,
          isEverSettled: !!result,

          isSWR: !!meta.cacheState?.isSWR,

          data: getDataValue(),
          error,
        } as AsyncStatus<State, InitState, Err>
      }),

      withMemo(),
    )

    // in the queue of the other updates, a hook is too early for a route
    asyncTarget.onSettle!.extend(
      withCallHook(() => _enqueue(status, 'compute')),
    )

    target.extend(
      withMiddleware(
        () =>
          function withAsyncStatus(next, ...params) {
            let { state } = top()
            let newState = next(...params)

            if (!Object.is(state, newState)) {
              _enqueue(status, 'compute')
            }

            return newState
          },
      ),
    )

    return { status }
  }
