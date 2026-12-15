import type { Computed } from '../../core'
import { computed, named, ReatomError } from '../../core'
import {
  isSameItems,
  linkedListCursorShift,
  sliceLinkedListWindow,
  walkLinkedListIndex,
} from './linkedList'
import type { LinkedList, LinkedListSource, LLNode } from './reatomLinkedList'
import { isLinkedListAtom } from './reatomLinkedList'

/** @deprecated Use `LinkedListSource`. */
export type LinkedListViewSource<Node extends LLNode = LLNode> =
  LinkedListSource<Node>

/**
 * Atoms that drive a view window. Both fields are required and must be atoms,
 * so a forgotten field or a plain number read once is a type error.
 */
export interface ViewLens {
  /** Index of the first item. Floored to an integer, clamped to `[0, size]`. */
  offset: Computed<number>
  /** Maximum count of items. Floored to an integer, `Infinity` takes the rest. */
  limit: Computed<number>
}

export interface ViewState<Item> {
  /** Items of the window in source order, reused while their identity holds. */
  items: ReadonlyArray<Item>
  /** Normalized and clamped offset, the source index of `items[0]`. */
  offset: number
  /** Size of the whole source. */
  size: number
}

export interface ViewAtom<Item> extends Computed<ViewState<Item>> {
  /** Notifies only when the window items change, not on `size` or `offset`. */
  items: Computed<ReadonlyArray<Item>>
}

const normalizeLensValue = (
  value: unknown,
  field: keyof ViewLens,
  viewName: string,
): number => {
  if (typeof value !== 'number' || Number.isNaN(value))
    throw new ReatomError(
      `The "${field}" of the view "${viewName}" should be a number, received "${String(value)}".`,
    )
  return value > 0 ? Math.floor(value) : 0
}

const viewCursors = new WeakMap<
  ViewState<unknown>,
  { list: LinkedList; offset: number; node: LLNode }
>()

/**
 * Creates a reactive window over a sequence: the items from `offset`, at most
 * `limit` of them.
 *
 * @remarks
 *   Supports `reatomLinkedList`, `reatomListMap` derived lists, and array atoms.
 *   Lens values are floored and clamped (`< 0` to `0`, `offset > size` to
 *   `size`, `limit = Infinity` takes the rest); `NaN` throws. `items` keeps the
 *   previous array reference while the window elements are identical.
 *
 *   For linked lists, walking starts from the nearest of `head`, `tail`, or the
 *   previous window cursor. The cursor is preserved across tail appends and
 *   head prepends (shifting its offset by the prepended count). For pixel
 *   geometry, overscan, and scroll anchoring, use `reatomListVirtual`.
 * @example
 *   const logs = reatomLinkedList((message: string) => ({ message }), 'logs')
 *   const firstRow = atom(0, 'firstRow')
 *   const rowsPerScreen = atom(20, 'rowsPerScreen')
 *   const visibleLogs = reatomListView(
 *     logs,
 *     { offset: firstRow, limit: rowsPerScreen },
 *     'visibleLogs',
 *   )
 */
export function reatomListView<Node extends LLNode>(
  source: LinkedListSource<Node>,
  lens: ViewLens,
  name?: string,
): ViewAtom<Node>

export function reatomListView<Item>(
  source: Computed<ReadonlyArray<Item>>,
  lens: ViewLens,
  name?: string,
): ViewAtom<Item>

export function reatomListView(
  source: LinkedListSource | Computed<ReadonlyArray<unknown>>,
  lens: ViewLens,
  name: string = named(`${source.name}.view`),
): ViewAtom<unknown> {
  const isLinkedListSource = isLinkedListAtom(source)

  const view = computed(
    (prevState?: ViewState<unknown>): ViewState<unknown> => {
      const sourceState = source()
      const offsetValue = lens.offset()
      const limitValue = lens.limit()

      const requestedOffset = normalizeLensValue(offsetValue, 'offset', name)
      const limit = normalizeLensValue(limitValue, 'limit', name)

      let size: number
      let offset: number
      let items: ReadonlyArray<unknown>
      let nextCursor:
        undefined | { list: LinkedList; offset: number; node: LLNode }

      if (isLinkedListSource) {
        const list = sourceState as LinkedList
        size = list.size
        offset = Math.min(requestedOffset, size)
        const prevCursor = prevState && viewCursors.get(prevState)
        const shift = prevCursor
          ? linkedListCursorShift(prevCursor.list, list).shift
          : null
        const startNode = walkLinkedListIndex(
          list,
          offset,
          shift !== null ? prevCursor!.node : null,
          shift !== null ? prevCursor!.offset + shift : 0,
        )
        if (startNode) nextCursor = { list, offset, node: startNode }
        items = sliceLinkedListWindow(list, startNode, limit)
      } else {
        const array = sourceState as ReadonlyArray<unknown>
        size = array.length
        offset = Math.min(requestedOffset, size)
        items = array.slice(offset, offset + limit)
      }

      let state: ViewState<unknown> = { items, offset, size }
      if (prevState && isSameItems(prevState.items, items)) {
        state =
          prevState.offset === offset && prevState.size === size
            ? prevState
            : { items: prevState.items, offset, size }
      }
      if (nextCursor) viewCursors.set(state, nextCursor)

      return state
    },
    name,
  )

  const items = computed(() => view().items, `${name}.items`)

  return view.extend(() => ({ items }))
}
