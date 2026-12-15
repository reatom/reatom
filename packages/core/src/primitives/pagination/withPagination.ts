import type { AsyncExt } from '../../async/withAsync'
import { withAsync } from '../../async/withAsync'
import type { Action, Computed } from '../../core'
import { action, atom, computed, isAtom, ReatomError } from '../../core'
import type { AbortExt } from '../../extensions/withAbort'
import { withAbort } from '../../extensions/withAbort'
import { abortVar, ReatomAbortController, wrap } from '../../methods'
import type { Rec } from '../../utils'
import { isObject, noop, throwAbort } from '../../utils'
import type { LinkedListAtom, LLNode } from '../linkedList'
import { compareListNodes, getListNext } from '../linkedList'
import type {
  PaginationDirection,
  PaginationModel,
  PaginationPage,
  PaginationRequest,
  PaginationSource,
  PaginationState,
} from './pagination'
import { positive, validateTotal } from './pagination'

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
    type Node = LLNode<Item>
    type Request = PaginationRequest<Position>
    type Page = PaginationPage<Item, Position>
    type Pending = {
      key: unknown
      controller: AbortController
      task?: Promise<readonly Node[]>
      consumers: number
    }
    const session = atom(
      () => ({
        version: -1,
        limit: 0,
        index: new Map<unknown, Node>(),
        pages: new Map<unknown, readonly Node[]>(),
        pending: new Map<PaginationDirection, Pending>(),
        committing: null as Request | null,
      }),
      `${name}._session`,
    )

    const valid = () =>
      session().version === list().version &&
      session().limit === model.pageSize()
    const pagination = computed(
      () => (valid() ? metadata() : empty(metadata().revision)),
      name,
    )

    const cancel = (reason: unknown) => {
      const { pending } = session()
      const tasks = [...pending.values()]
      pending.clear()
      for (const task of tasks) task.controller.abort(reason)
    }

    // Only external writes require a scan. Commits update the index incrementally.
    const reconcile = () => {
      const state = session()
      if (valid()) return state
      cancel('Pagination source changed')
      const limit = positive(model.pageSize(), 'page size')
      const index = new Map<unknown, Node>()
      const current = list()
      for (let node = current.head; node; node = getListNext(current, node)) {
        const id = key(node)
        if (index.has(id))
          throw new ReatomError('Duplicate pagination entity key in source')
        index.set(id, node)
      }
      state.index = index
      state.pages.clear()
      state.version = list().version
      state.limit = limit
      metadata.set(empty(metadata().revision + 1))
      return state
    }

    // Preserve duplicates in the result for middleware, but insert each key once.
    const merge = (direction: PaginationDirection, items: readonly Item[]) => {
      if (!Array.isArray(items))
        throw new ReatomError('Pagination items must be an array')
      const { index, pages } = session()
      const seek = direction === 'seek'
      const unique = new Map<unknown, Node>()
      const fresh: Node[] = []
      let previous: Node | undefined
      const nodes = Array.from(items, (item) => {
        if (!isObject(item) || Array.isArray(item))
          throw new ReatomError('Pagination entities must be objects')
        const id = key(item)
        if (id == null)
          throw new ReatomError(
            'Pagination entity key must not be null or undefined',
          )
        const duplicate = unique.get(id)
        if (duplicate) return duplicate

        const existing = index.get(id)
        const node = existing ?? ({ ...item } as Node)
        unique.set(id, node)
        if (seek) return node

        // A page can only extend one end of the existing order.
        if (existing) {
          if (direction === 'after' && fresh.length)
            throw new ReatomError('Pagination overlap after new items')
          if (previous && compareListNodes(list, previous, existing) > 0)
            throw new ReatomError('Pagination overlap reverses source order')
          previous = existing
        } else {
          if (direction === 'before' && previous)
            throw new ReatomError('Pagination overlap before new items')
          fresh.push(node)
        }
        return node
      })

      if (seek) {
        list.clear()
        list.insertMany([...unique.values()], null)
        session().index = unique
        pages.clear()
      } else {
        list.insertMany(fresh, direction === 'after' ? list().tail : null)
        for (const [id, node] of unique) index.set(id, node)
      }
      return nodes
    }

    const validate = (position: Position) => {
      if ('validate' in model) return model.validate(position)
      if (model.kind === 'index') positive(position as number, 'index')
      else if (position == null)
        throw new ReatomError('A cursor position must not be null or undefined')
    }

    // The loaded interval may span many pages. Its edges are independent
    // of the page selected by a toolbar or a route.
    const boundaries = (request: Request, page: Page) => {
      if ('resolve' in model) return model.resolve(request, page)
      const { position, limit } = request
      const total = validateTotal(page.total)
      let { before, after } = page
      if (model.kind === 'index') {
        const index = position as number
        if (before === undefined)
          before =
            page.hasBefore === false || index === 1 || total === 0
              ? null
              : ((index - 1) as Position)
        if (
          after === undefined &&
          (page.hasAfter !== undefined || total !== undefined)
        )
          after =
            (page.hasAfter ?? index * limit < total!)
              ? ((index + 1) as Position)
              : null
      }
      if (before === undefined || after === undefined)
        throw new ReatomError(
          'Pagination requires explicit boundaries or an index total',
        )
      if (before !== null) validate(before)
      if (after !== null) validate(after)
      return { before, after, total }
    }

    const commit = action((request: Request, page: Page) => {
      const state = session()
      if (state.committing !== request)
        return throwAbort('Stale pagination commit')
      abortVar.throwIfAborted()
      const { direction, position } = request
      const id = model.key(position)
      const bounds = boundaries(request, page)
      if (direction !== 'seek') {
        const next = bounds[direction]
        if (next !== null && Object.is(model.key(next), id))
          throw new ReatomError('Pagination cursor did not advance')
      }
      const nodes = merge(direction, page.items)
      state.pages.set(id, nodes)
      state.version = list().version
      metadata.set((prev) => ({
        initialized: true,
        position: direction === 'seek' ? position : prev.position,
        before: direction === 'after' ? prev.before : bounds.before,
        after: direction === 'before' ? prev.after : bounds.after,
        total: bounds.total ?? prev.total,
        revision: prev.revision + 1,
      }))
      return nodes
    }, `${name}.commit`)

    const start = (request: Request, id: unknown) => {
      const { direction } = request
      const state = session()
      const { pending } = state
      const controller = new ReatomAbortController(name, true)
      const shared: Pending = { key: id, controller, consumers: 0 }
      pending.set(direction, shared)
      shared.task = abortVar.spawn(async () => {
        abortVar.set(controller)
        let stop = noop
        try {
          const result = source(request)
          if (isAtom(result)) stop = result.subscribe(noop, noop)
          const page = await wrap(isAtom(result) ? result() : result)
          reconcile()
          abortVar.throwIfAborted()
          state.committing = request
          return commit(request, page)
        } finally {
          state.committing = null
          if (pending.get(direction) === shared) pending.delete(direction)
          stop()
        }
      })
      return shared
    }

    const run = async (direction: PaginationDirection, position: Position) => {
      const { pages, pending, limit } = session()
      validate(position)
      const id = model.key(position)
      const resident = pages.get(id)
      const active = pending.get(direction)
      if (resident) {
        if (direction !== 'seek')
          throw new ReatomError(
            'Pagination revisited an already loaded position',
          )
        pending.delete(direction)
        active?.controller.abort('Resident pagination seek')
        metadata.set((prev) => ({
          ...prev,
          position,
          revision: prev.revision + 1,
        }))
        return resident
      }

      const reuse = active && Object.is(active.key, id)
      if (!reuse && direction === 'seek') {
        cancel('New pagination range')
        before.error.set(undefined)
        after.error.set(undefined)
      }
      const shared = reuse ? active : start({ direction, position, limit }, id)
      // Disconnecting one view must not cancel another view's request.
      shared.consumers++
      const subscription = abortVar.subscribe(() => {
        if (--shared.consumers === 0 && pending.get(direction) === shared) {
          pending.delete(direction)
          shared.controller.abort('Pagination has no remaining consumers')
        }
      })
      try {
        return await wrap(shared.task!)
      } finally {
        subscription.unsubscribe()
      }
    }

    const edge = (direction: 'before' | 'after') => async () => {
      if (reconcile().pending.has('seek'))
        return throwAbort('Seek is in progress')
      const state = metadata()
      if (!state.initialized)
        throw new ReatomError(
          'Seek a pagination position before loading an edge',
        )
      const position = state[direction]
      return position === null ? [] : run(direction, position)
    }
    const seek = action(async (position: Position) => {
      reconcile()
      return run('seek', position)
    }, `${name}.seek`).extend(
      withAsync({ cacheParams: true }),
      withAbort('manual'),
    )
    const before = action(edge('before'), `${name}.before`).extend(
      withAsync({ cacheParams: true }),
      withAbort('manual'),
    )
    const after = action(edge('after'), `${name}.after`).extend(
      withAsync({ cacheParams: true }),
      withAbort('manual'),
    )
    const abort = action(
      (reason: unknown = 'Pagination aborted') => cancel(reason),
      `${name}.abort`,
    )
    const reset = action(() => {
      cancel('Pagination reset')
      list.clear()
      session().version = -1
      reconcile()
      for (const op of [seek, before, after]) op.error.set(undefined)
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
