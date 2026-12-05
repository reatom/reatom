import type { LinkedList, LLChanges, LLNode } from './reatomLinkedList'

const LL_SOURCE = Symbol('Reatom linked list source')
const LL_BATCHING = Symbol('Reatom linked list batching')
type Flags = { [LL_SOURCE]?: Flags; [LL_BATCHING]?: boolean }

/**
 * The version the `changes` of a state apply to. Versions are unique across
 * every list, so a replaced list never continues a remembered one.
 */
export const LL_BASE = Symbol('Reatom linked list base')

let versionCount = 0
export const nextVersion = () => ++versionCount

const NO_CHANGES: readonly never[] = Object.freeze([])

/**
 * The changes that turn the state of `version` into `next`: none for the same
 * state, `null` when `next` does not continue it, so the consumer rebuilds from
 * the current links.
 */
export const changesSince = <Node extends LLNode>(
  version: undefined | number,
  next: LinkedList<Node>,
): null | ReadonlyArray<LLChanges<Node>> =>
  version === next.version
    ? NO_CHANGES
    : version !== undefined &&
        (next as { [LL_BASE]?: number })[LL_BASE] === version
      ? next.changes
      : null

/** Whether `next` is `previous` with nodes added after its tail. */
export const isAppendOnly = (
  previous: LinkedList,
  next: LinkedList,
): boolean => {
  const changes = changesSince(previous.version, next)
  if (!changes) return false
  let tail = previous.tail
  for (const change of changes) {
    if (change.kind !== 'insert' || change.after !== tail) return false
    tail = change.nodes[change.nodes.length - 1]!
  }
  return true
}

/** Count of nodes prepended when all `changes` insert at head, or `-1`. */
export const getHeadPrependCount = (
  changes: ReadonlyArray<LLChanges<LLNode>>,
): number => {
  let added = 0
  for (const change of changes) {
    if (change.kind !== 'insert' || change.after !== null) return -1
    added += change.nodes.length
  }
  return added
}

/**
 * Index shift of existing nodes from `previous` to `next`: `0` when unchanged
 * or tail-appended, `+added` when head-prepended, or `null` otherwise.
 */
export const linkedListCursorShift = (
  previous: LinkedList,
  next: LinkedList,
): null | number => {
  if (previous === next || isAppendOnly(previous, next)) return 0
  const changes = changesSince(previous.version, next)
  if (!changes) return null
  const prepended = getHeadPrependCount(changes)
  return prepended >= 0 ? prepended : null
}

/** Walks to `targetIndex` from the nearest of `head`, `tail`, or `cursorNode`. */
export const walkLinkedListIndex = (
  list: LinkedList,
  targetIndex: number,
  cursorNode: null | LLNode,
  cursorIndex: number,
): null | LLNode => {
  if (targetIndex < 0 || targetIndex >= list.size) return null
  const stepsFromCursor = cursorNode
    ? Math.abs(targetIndex - cursorIndex)
    : Infinity
  const stepsFromTail = list.size - 1 - targetIndex
  let node: LLNode
  let position: number
  if (stepsFromCursor <= targetIndex && stepsFromCursor <= stepsFromTail) {
    node = cursorNode!
    position = cursorIndex
  } else if (targetIndex <= stepsFromTail) {
    node = list.head!
    position = 0
  } else {
    node = list.tail!
    position = list.size - 1
  }
  const nextSymbol: LinkedList['LL_NEXT'] = list.LL_NEXT
  const prevSymbol: LinkedList['LL_PREV'] = list.LL_PREV
  while (position < targetIndex) {
    node = node[nextSymbol]!
    position++
  }
  while (position > targetIndex) {
    node = node[prevSymbol]!
    position--
  }
  return node
}

export const registerLinkedListSource = (list: object, source: object) => {
  ;(list as Flags)[LL_SOURCE] = source as Flags
}

export const setLinkedListBatching = (list: object, isBatching: boolean) => {
  ;(list as Flags)[LL_BATCHING] = isBatching
}

export const isLinkedListBatching = (list: object): boolean => {
  for (let it: undefined | Flags = list as Flags; it; it = it[LL_SOURCE])
    if (it[LL_BATCHING]) return true
  return false
}
