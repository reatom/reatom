import type { Action, Computed } from '../../core'
import { action, atom, bind, ReatomError } from '../../core'
import { withAbort } from '../../extensions/withAbort'
import { abortVar, effect, peek, wrap } from '../../methods'
import type { ControlledPromise } from '../../methods/abortVar'
import type { Unsubscribe } from '../../utils'
import { noop } from '../../utils'
import type { PaginationState } from './pagination'
import type { ViewAtom } from '../linkedList'

/** Structural loading surface; the view's projected rows can have another type. */
export interface ListLoadingSource {
  (): PaginationState<unknown>
  seek?: { pending: Computed<number> }
  before: Action<[], Promise<readonly unknown[]>> & {
    pending: Computed<number>
    error: Computed<unknown>
  }
  after: Action<[], Promise<readonly unknown[]>> & {
    pending: Computed<number>
    error: Computed<unknown>
  }
}

export interface ListLoading {
  /** Explicit scope ownership. Repeated starts share one connection. */
  start: Action<[], Unsubscribe>
  before: Action<[], Promise<void>>
  after: Action<[], Promise<void>>
  continue: Action<[], void>
  /** True after one demand reaches its page budget without filling the window. */
  paused: Computed<boolean>
}

/** Bounded edge prefetch. Call loading.start() in the route/init scope. */
export const withListLoading =
  (
    source: ListLoadingSource,
    options: { prefetch?: number; maxPages?: number } = {},
  ) =>
  <Item>(view: ViewAtom<Item>): { loading: ListLoading } => {
    const { prefetch = 10, maxPages = 3 } = options
    if (
      !Number.isSafeInteger(prefetch) ||
      prefetch < 0 ||
      !Number.isSafeInteger(maxPages) ||
      maxPages < 1
    ) {
      throw new ReatomError(
        'List loading requires a non-negative prefetch and positive maxPages',
      )
    }
    const name = `${view.name}.loading`
    const paused = atom(false, `${name}.paused`)
    const demand = atom(0, `${name}._demand`)
    const connection = atom(
      () => ({
        refs: 0,
        stop: noop as Unsubscribe,
        used: 0,
        manual: 0,
        direction: 'after' as 'before' | 'after',
      }),
      `${name}._connection`,
    )
    const available = (direction: 'before' | 'after') => {
      const state = source()
      return state.initialized && state[direction] !== null
    }
    const near = (direction: 'before' | 'after') => {
      const { offset, size, items } = view()
      return direction === 'before'
        ? offset <= prefetch
        : size - offset - items.length <= prefetch
    }
    const load = (direction: 'before' | 'after') =>
      action(async () => {
        const state = connection()
        state.direction = direction
        state.used = 0
        state.manual++
        paused.set(false)
        try {
          for (let count = 0; count < maxPages; count++) {
            if (!available(direction)) return
            state.used++
            await wrap(source[direction]())
            if (!near(direction)) return
          }
          if (available(direction) && near(direction)) paused.set(true)
        } finally {
          state.manual--
        }
      }, `${name}.${direction}`).extend(withAbort('last-in-win'))
    const before = load('before')
    const after = load('after')
    const resume = action(() => {
      paused.set(false)
      demand.set((value) => value + 1)
      const state = connection()
      if (state.refs === 0)
        void (state.direction === 'before' ? before() : after()).catch(noop)
    }, `${name}.continue`)
    const start = action(() => {
      const state = connection()
      if (state.refs++ === 0) {
        // The connection belongs to all starts. Each caller owns only its
        // release lease; aborting the first must not stop other consumers.
        abortVar.spawn(() => {
          let token = -1
          let previous: { offset: number; size: number } | undefined
          let initialized = false
          let position: unknown
          const work = new Set<ControlledPromise>()
          // Request ownership is the start scope, rather than the effect which
          // reruns when pending/frontiers change. Keep cancellation on teardown.
          const runInScope = bind((side: 'before' | 'after') => {
            const promise = abortVar.createAndRun(() => source[side]())
            work.add(promise)
            promise.then(
              () => work.delete(promise),
              () => work.delete(promise),
            )
            return promise
          })
          const sync = effect(() => {
            const window = view()
            const nextToken = demand()
            const page = source()
            const isNavigation =
              previous &&
              previous.size === window.size &&
              previous.offset !== window.offset
            const opened =
              page.initialized &&
              (!initialized || !Object.is(position, page.position))
            position = page.position
            if (
              opened &&
              near('before') &&
              (!near('after') || page.after === null) &&
              page.before !== null
            )
              state.direction = 'before'
            initialized = page.initialized
            if (isNavigation)
              state.direction =
                window.offset < previous!.offset ? 'before' : 'after'
            if (nextToken !== token || isNavigation || opened) {
              token = nextToken
              state.used = 0
              paused.set(false)
            }
            previous = { offset: window.offset, size: window.size }
            const other = state.direction === 'before' ? 'after' : 'before'
            if (
              page[state.direction] === null &&
              page[other] !== null &&
              near(other)
            ) {
              state.direction = other
            }
            const direction = state.direction
            const active = source[direction]
            const pending = active.pending()
            const seeking = source.seek?.pending()
            const error = active.error()
            if (
              !page.initialized ||
              page[direction] === null ||
              pending ||
              seeking ||
              state.manual ||
              error ||
              !near(direction)
            )
              return
            if (state.used >= maxPages) {
              paused.set(true)
              return
            }
            state.used++
            // Calling through peek keeps the fetch out of the demand dependencies.
            peek(() => runInScope(direction).catch(noop))
          }, `${name}._sync`)
          state.stop = () => {
            sync.unsubscribe()
            for (const promise of work)
              promise.controller.abort('List loading disconnected')
            work.clear()
            before.abort('List loading disconnected')
            after.abort('List loading disconnected')
          }
        })
      }
      let released = false
      let subscription: ReturnType<typeof abortVar.subscribe> | undefined
      const release = bind(() => {
        if (released) return
        released = true
        subscription?.unsubscribe()
        if (--state.refs === 0) state.stop()
      })
      subscription = abortVar.subscribe(release)
      return release
    }, `${name}.start`).extend(withAbort('manual'))
    return { loading: { start, before, after, continue: resume, paused } }
  }
