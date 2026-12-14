import type { AsyncExt } from '../async/withAsync'
import { withAsync } from '../async/withAsync'
import { withAsyncData } from '../async/withAsyncData'
import type { Action, Computed } from '../core'
import { action, atom, computed, isAtom, ReatomError } from '../core'
import type { AbortExt } from '../extensions/withAbort'
import { withAbort } from '../extensions/withAbort'
import { abortVar, ReatomAbortController, wrap } from '../methods'
import type { Rec } from '../utils'
import { noop, throwAbort } from '../utils'
import type {
  PaginationDirection,
  PaginationModel,
  PaginationPage,
  PaginationRequest,
  PaginationSource,
  PaginationState,
} from './pagination'
import { validatePageSize } from './pagination'
import type { LinkedListAtom, LLNode } from './linkedList'

export type PaginationOperation<
  Params extends any[],
  Item extends Rec,
> = Action<Params, Promise<readonly LLNode<Item>[]>> &
  AsyncExt<Params, readonly LLNode<Item>[], Error | undefined> &
  AbortExt

export interface ListPagination<Item extends Rec, Position> extends Computed<
  PaginationState<Position>
> {
  /**
   * Ensure a position, retaining the range and node identities on resident
   * seeks.
   */
  seek: PaginationOperation<[position: Position], Item>
  before: PaginationOperation<[], Item>
  after: PaginationOperation<[], Item>
  /** Low-level synchronous commit; middleware can reconcile consumer indexes. */
  commit: Action<
    [
      request: PaginationRequest<Position>,
      page: PaginationPage<Item, Position>,
    ],
    readonly LLNode<Item>[]
  >
  /** Cancel work and clear this range. */
  reset: Action<[], void>
  /** Cancel work without deleting already committed entities. */
  abort: Action<[reason?: unknown], void>
}

interface Flight<Item extends Rec, Position> {
  request: PaginationRequest<Position>
  generation: number
  key: unknown
  controller: AbortController
  waiters: number
  promise?: Promise<readonly LLNode<Item>[]>
}

/**
 * Compose a root linked list with a position policy and an ordinary query. A
 * source can return a promise or its own async computed (including caches). New
 * records are shallow-copied; overlap retains existing nodes and payloads.
 */
export const withPagination =
  <Item extends Rec, Position>(
    model: PaginationModel<Position>,
    source: PaginationSource<Item, Position>,
    key: (item: Item) => unknown,
  ) =>
  <Params extends any[], Key extends keyof Item>(
    list: LinkedListAtom<Params, Item, Key>,
  ): { pagination: ListPagination<Item, Position> } => {
    const name = `${list.name}.pagination`
    const empty = (revision = 0): PaginationState<Position> => ({
      initialized: false,
      position: null,
      before: null,
      after: null,
      revision,
    })
    const metadata = atom(() => empty(), `${name}._state`)
    const session = atom(
      () => ({
        generation: 0,
        version: -1,
        limit: 0,
        index: new Map<unknown, LLNode<Item>>(),
        pages: new Map<unknown, readonly LLNode<Item>[]>(),
        flights: new Map<PaginationDirection, Flight<Item, Position>>(),
        committing: null as Flight<Item, Position> | null,
      }),
      `${name}._session`,
    )

    const cancel = (reason: unknown) => {
      const state = session()
      state.generation++
      for (const flight of state.flights.values())
        flight.controller.abort(reason)
      state.flights.clear()
      state.committing = null
    }

    const reconcile = () => {
      const state = session()
      const current = list()
      const limit = validatePageSize(model.pageSize())
      if (state.version === current.version && state.limit === limit) return
      cancel('Pagination source changed')
      state.index.clear()
      state.pages.clear()
      for (
        let node = current.head;
        node;
        node = node[list.LL_NEXT] as LLNode<Item> | null
      ) {
        const id = key(node)
        if (state.index.has(id))
          throw new ReatomError('Duplicate pagination entity key in source')
        state.index.set(id, node)
      }
      state.version = current.version
      state.limit = limit
      metadata.set(empty(metadata().revision + 1))
    }

    const pagination = computed((previous?: PaginationState<Position>) => {
      const current = metadata()
      const state = session()
      if (
        state.version !== list().version ||
        state.limit !== model.pageSize()
      ) {
        return previous?.initialized === false &&
          previous.revision === current.revision
          ? previous
          : empty(current.revision)
      }
      return current
    }, name)

    const commit = action(
      (
        request: PaginationRequest<Position>,
        page: PaginationPage<Item, Position>,
      ) => {
        const state = session()
        const flight = state.committing
        if (
          !flight ||
          flight.request !== request ||
          flight.generation !== state.generation
        ) {
          return throwAbort('Stale pagination commit')
        }
        abortVar.throwIfAborted()
        const boundaries = model.resolve(request, page)
        if (!Array.isArray(page.items))
          throw new ReatomError('Pagination items must be an array')
        const continuation =
          request.direction === 'before' ? boundaries.before : boundaries.after
        if (
          request.direction !== 'seek' &&
          continuation !== null &&
          Object.is(model.key(continuation), flight.key)
        ) {
          throw new ReatomError('Pagination cursor did not advance')
        }
        // Validate the whole page before touching links or the published index.
        const prepared = new Map<unknown, LLNode<Item>>()
        const nodes: LLNode<Item>[] = []
        const fresh: Item[] = []
        const included = new Set<unknown>()
        const replacing = request.direction === 'seek'
        let sawExisting = false
        let sawFresh = false
        let previousExisting: LLNode<Item> | undefined
        for (const item of page.items) {
          if (
            item === null ||
            typeof item !== 'object' ||
            Array.isArray(item)
          ) {
            throw new ReatomError('Pagination entities must be objects')
          }
          const id = key(item)
          if (id === undefined || id === null)
            throw new ReatomError(
              'Pagination entity key must not be null or undefined',
            )
          let node = state.index.get(id) ?? prepared.get(id)
          if (!replacing && !included.has(id)) {
            if (state.index.has(id)) {
              if (
                (request.direction === 'after' && sawFresh) ||
                (previousExisting &&
                  previousExisting !== node &&
                  list.compare(previousExisting, node!) > 0)
              ) {
                throw new ReatomError(
                  'Pagination overlap contradicts source order',
                )
              }
              sawExisting = true
              previousExisting = node
            } else {
              if (request.direction === 'before' && sawExisting) {
                throw new ReatomError(
                  'Pagination overlap contradicts source order',
                )
              }
              sawFresh = true
            }
          }
          if (!node) {
            node = { ...item } as LLNode<Item>
            prepared.set(id, node)
          }
          nodes.push(node)
          if ((replacing || !state.index.has(id)) && !included.has(id)) {
            fresh.push(node)
          }
          included.add(id)
        }
        const tail =
          replacing || request.direction === 'before' ? null : list().tail
        if (replacing) list.clear()
        list.insertMany(fresh, tail)
        if (replacing) {
          state.index.clear()
          state.pages.clear()
          for (const node of fresh)
            state.index.set(key(node), node as LLNode<Item>)
        } else {
          for (const [id, node] of prepared) state.index.set(id, node)
        }
        state.pages.set(flight.key, nodes)
        state.version = list().version
        const previous = metadata()
        metadata.set({
          initialized: true,
          position: replacing ? request.position : previous.position,
          before:
            replacing || request.direction === 'before'
              ? boundaries.before
              : previous.before,
          after:
            replacing || request.direction === 'after'
              ? boundaries.after
              : previous.after,
          total: boundaries.total ?? previous.total,
          revision: previous.revision + 1,
        })
        return nodes
      },
      `${name}.commit`,
    )

    const waitForFlight = async (flight: Flight<Item, Position>) => {
      const state = session()
      flight.waiters++
      let released = false
      const release = () => {
        if (released) return
        released = true
        if (
          --flight.waiters === 0 &&
          state.flights.get(flight.request.direction) === flight
        ) {
          state.flights.delete(flight.request.direction)
          flight.controller.abort('Pagination has no remaining consumers')
        }
      }
      const subscription = abortVar.subscribe(release)
      try {
        return await wrap(flight.promise!)
      } finally {
        subscription.unsubscribe()
        release()
      }
    }

    const run = async (
      direction: PaginationDirection,
      position: Position,
    ): Promise<readonly LLNode<Item>[]> => {
      reconcile()
      model.validate(position)
      const state = session()
      const positionKey = model.key(position)
      if (direction === 'seek') {
        const resident = state.pages.get(positionKey)
        if (resident) {
          const previousSeek = state.flights.get('seek')
          if (previousSeek) {
            state.flights.delete('seek')
            previousSeek.controller.abort('Resident pagination seek')
          }
          metadata.set({
            ...metadata(),
            position,
            revision: metadata().revision + 1,
          })
          return resident
        }
      } else if (state.pages.has(positionKey)) {
        throw new ReatomError('Pagination revisited an already loaded position')
      }
      const pending = state.flights.get(direction)
      if (
        pending &&
        !pending.controller.signal.aborted &&
        Object.is(pending.key, positionKey)
      )
        return await wrap(waitForFlight(pending))
      if (direction === 'seek') {
        cancel('New pagination range')
        before.error.set(undefined)
        after.error.set(undefined)
      }
      const request: PaginationRequest<Position> = {
        position,
        direction,
        limit: state.limit,
      }
      const flight: Flight<Item, Position> = {
        request,
        generation: state.generation,
        key: positionKey,
        controller: new ReatomAbortController(`${name}.${direction}`, true),
        waiters: 0,
      }
      state.flights.set(direction, flight)
      flight.promise = abortVar.spawn(async () => {
        abortVar.set(flight.controller)
        const resource = computed(async () => {
          const result = source(request)
          return await wrap(isAtom(result) ? result() : result)
        }, `${name}._page`).extend(withAsyncData())
        const unsubscribe = resource.subscribe(noop, noop)
        try {
          const page = await wrap(resource())
          reconcile()
          abortVar.throwIfAborted()
          const current = metadata()
          const edge = direction === 'before' ? current.before : current.after
          if (
            flight.generation !== state.generation ||
            state.flights.get(direction) !== flight ||
            (direction !== 'seek' &&
              (edge === null || !Object.is(model.key(edge), positionKey)))
          ) {
            throwAbort('Stale pagination response')
          }
          state.committing = flight
          try {
            return commit(request, page)
          } finally {
            state.committing = null
          }
        } finally {
          unsubscribe()
          if (state.flights.get(direction) === flight)
            state.flights.delete(direction)
        }
      })
      return await wrap(waitForFlight(flight))
    }

    const seek = action(
      (position: Position) => run('seek', position),
      `${name}.seek`,
    ).extend(withAsync({ cacheParams: true }), withAbort('manual'))
    const makeEdge = (direction: 'before' | 'after') =>
      action(async () => {
        reconcile()
        if (session().flights.has('seek'))
          return throwAbort('Seek is in progress')
        const current = metadata()
        if (!current.initialized)
          throw new ReatomError(
            'Seek a pagination position before loading an edge',
          )
        const position = current[direction]
        return position === null ? [] : await wrap(run(direction, position))
      }, `${name}.${direction}`).extend(
        withAsync({ cacheParams: true }),
        withAbort('manual'),
      )
    const before = makeEdge('before')
    const after = makeEdge('after')
    const abort = action(
      (reason: unknown = 'Pagination aborted') => cancel(reason),
      `${name}.abort`,
    )
    const reset = action(() => {
      cancel('Pagination reset')
      list.clear()
      const state = session()
      state.index.clear()
      state.pages.clear()
      state.version = list().version
      state.limit = validatePageSize(model.pageSize())
      metadata.set(empty(metadata().revision + 1))
      seek.error.set(undefined)
      before.error.set(undefined)
      after.error.set(undefined)
    }, `${name}.reset`)

    return {
      pagination: pagination.extend(() => ({
        seek,
        before,
        after,
        commit,
        reset,
        abort,
      })),
    }
  }
