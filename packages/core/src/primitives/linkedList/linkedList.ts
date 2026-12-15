import type { Computed } from '../../core'
import { _enqueue, computed, ReatomError, top } from '../../core'
import type { Rec } from '../../utils'
import { isObject } from '../../utils'
import type {
  LinkedList,
  LinkedListSource,
  LinkedListSymbols,
  LL_NEXT,
  LL_PREV,
  LLChanges,
  LLNode,
} from './reatomLinkedList'

export const isWeak = (value: unknown): value is object =>
  isObject(value) || typeof value === 'function'

export const isSameItems = (
  prev: ReadonlyArray<unknown>,
  next: ReadonlyArray<unknown>,
): boolean => {
  if (prev.length !== next.length) return false
  for (let i = 0; i < prev.length; i++) if (prev[i] !== next[i]) return false
  return true
}

type CommitLink<Node extends LLNode = LLNode> = {
  base: number
  changes: null | Array<LLChanges<Node>>
  prev: undefined | CommitLink<Node>
  closed?: boolean
}

const LL_COMMIT = Symbol('Reatom linked list commit')

let versionCount = 0
export const nextVersion = () => ++versionCount

const NO_CHANGES: readonly never[] = /* @__PURE__ */ Object.freeze([])

type ClearState = {
  gen: number
  scheduled: boolean
  pending: Array<LinkedList | undefined>
}

const clearStates = new WeakMap<object, ClearState>()

const flushClears = (root: object, gen: number) => {
  const clearState = clearStates.get(root)
  if (!clearState || clearState.gen !== gen) return
  const entries = clearState.pending
  clearState.pending = []
  for (let i = 0; i < entries.length; i += 2) {
    const prev = entries[i]!
    const next = entries[i + 1]
    prev.changes = []
    const prevCommit = (prev as { [LL_COMMIT]?: CommitLink })[LL_COMMIT]
    if (prevCommit) {
      prevCommit.changes = null
      prevCommit.prev = undefined
    }
    const nextCommit = (next as { [LL_COMMIT]?: CommitLink } | undefined)?.[
      LL_COMMIT
    ]
    if (nextCommit) {
      if (nextCommit.prev === prevCommit) nextCommit.prev = undefined
      nextCommit.closed = true
    }
  }
}

export const scheduleClear = (prev: LinkedList, next?: LinkedList) => {
  const { root } = top()
  let clearState = clearStates.get(root)
  if (!clearState)
    clearStates.set(
      root,
      (clearState = { gen: 0, scheduled: false, pending: [] }),
    )
  clearState.pending.push(prev, next)
  clearState.gen++
  if (!clearState.scheduled) {
    clearState.scheduled = true
    // Hop from cleanup to effect so every subscriber in this tick reads the
    // commit chain before previous commits are cleared.
    _enqueue(() => {
      clearState!.scheduled = false
      const currentGen = clearState!.gen
      _enqueue(() => flushClears(root, currentGen), 'effect')
    }, 'cleanup')
  }
}

/**
 * The changes that turn the state of `version` into `next`: none for the same
 * state, `null` when `next` does not continue it, so the consumer rebuilds from
 * the current links. Multiple commits within the same tick chain together.
 */
export const changesSince = <Node extends LLNode>(
  version: undefined | number,
  next: LinkedList<Node>,
): null | ReadonlyArray<LLChanges<Node>> => {
  if (version === next.version) return NO_CHANGES
  if (version === undefined) return null
  let commit = (next as { [LL_COMMIT]?: CommitLink<Node> })[LL_COMMIT]
  if (!commit || !commit.changes) return null
  if (commit.base === version) return commit.changes
  const chain: Array<ReadonlyArray<LLChanges<Node>>> = [commit.changes]
  while ((commit = commit.prev)) {
    if (!commit.changes) return null
    chain.push(commit.changes)
    if (commit.base === version) {
      const merged: LLChanges<Node>[] = []
      for (let i = chain.length; i--;) {
        for (const change of chain[i]!) merged.push(change)
      }
      return merged
    }
  }
  return null
}

export type LinkedListCursorShift = {
  shift: null | number
  appended: boolean
  prepended: number
}

const UNCHANGED_SHIFT: LinkedListCursorShift = /* @__PURE__ */ Object.freeze({
  shift: 0,
  appended: false,
  prepended: -1,
})
const APPENDED_SHIFT: LinkedListCursorShift = /* @__PURE__ */ Object.freeze({
  shift: 0,
  appended: true,
  prepended: -1,
})
const DISCONTINUOUS_SHIFT: LinkedListCursorShift =
  /* @__PURE__ */ Object.freeze({
    shift: null,
    appended: false,
    prepended: -1,
  })

/**
 * Index shift of existing nodes from `previous` to `next`: `0` when unchanged
 * or tail-appended, `+added` when head-prepended, or `null` otherwise.
 */
export const linkedListCursorShift = (
  previous: LinkedList,
  next: LinkedList,
): LinkedListCursorShift => {
  if (previous === next) return UNCHANGED_SHIFT
  const changes = changesSince(previous.version, next)
  if (!changes) return DISCONTINUOUS_SHIFT
  let tail = previous.tail
  let appended = true
  let headOnly = true
  let prepended = 0
  for (const change of changes) {
    if (change.kind !== 'insert') return DISCONTINUOUS_SHIFT
    if (appended && change.after === tail)
      tail = change.nodes[change.nodes.length - 1]!
    else appended = false
    if (headOnly && change.after === null) prepended += change.nodes.length
    else headOnly = false
    if (!appended && !headOnly) return DISCONTINUOUS_SHIFT
  }
  if (appended) return APPENDED_SHIFT
  return { shift: prepended, appended: false, prepended }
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
  const nextSymbol: LL_NEXT = linksOf(list).LL_NEXT
  const prevSymbol: LL_PREV = linksOf(list).LL_PREV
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

export const sliceLinkedListWindow = (
  list: LinkedList,
  startNode: null | LLNode,
  count: number,
): LLNode[] => {
  const items: LLNode[] = []
  for (
    let node = startNode;
    node !== null && items.length < count;
    node = node[linksOf(list).LL_NEXT]
  ) {
    items.push(node)
  }
  return items
}

const LL_OWNER = Symbol('Reatom linked list owner')
const LL_ROOT = Symbol('Reatom linked list root')
const LL_LINKS = Symbol('Reatom linked list links')

type ListMeta = {
  [LL_LINKS]: LinkedListSymbols & { [LL_OWNER]: symbol }
  [LL_ROOT]: number
  [LL_COMMIT]?: CommitLink
}
const metaOf = (state: LinkedList) => state as LinkedList & ListMeta
export const linksOf = (state: LinkedList) => metaOf(state)[LL_LINKS]

/**
 * The next node in this source, or null at the tail. Reading an atom tracks
 * structural edits.
 */
export const getListNext = <Node extends LLNode>(
  source: LinkedListSource<Node> | LinkedList<Node>,
  node: NoInfer<Node>,
): Node | null => {
  const state = typeof source === 'function' ? source() : source
  return (node[linksOf(state).LL_NEXT] as Node | null) ?? null
}

/** The previous node in this source, or null at the head. */
export const getListPrev = <Node extends LLNode>(
  source: LinkedListSource<Node> | LinkedList<Node>,
  node: NoInfer<Node>,
): Node | null => {
  const state = typeof source === 'function' ? source() : source
  return (node[linksOf(state).LL_PREV] as Node | null) ?? null
}

export const isContinuation = (prev: LinkedList, state: LinkedList) =>
  metaOf(state)[LL_COMMIT]?.base === prev.version

const rootIds = new WeakMap<object, number>()
let rootCount = 0

export const createLinks = (label: string): LinkedListSymbols =>
  ({
    LL_PREV: Symbol(`Reatom linked list ${label}prev`),
    LL_NEXT: Symbol(`Reatom linked list ${label}next`),
    [LL_OWNER]: Symbol(`Reatom linked list ${label}owner`),
  }) as LinkedListSymbols & { [LL_OWNER]: symbol }

export const emptyList = <Node extends LLNode>(
  links: LinkedListSymbols,
): LinkedList<Node> => {
  const { root } = top()
  let rootId = rootIds.get(root)
  if (!rootId) rootIds.set(root, (rootId = ++rootCount))
  return {
    [LL_LINKS]: links,
    [LL_ROOT]: rootId,
    head: null,
    tail: null,
    size: 0,
    version: nextVersion(),
    changes: [],
  } as LinkedList<Node>
}

/** The next state of an update, its changes apply to `state`. */
export const nextState = <State extends LinkedList<any>>(
  state: State,
): State => {
  const changes: Array<LLChanges<any>> = []
  const prevCommit = (state as { [LL_COMMIT]?: CommitLink })[LL_COMMIT]
  return {
    ...state,
    version: nextVersion(),
    changes,
    [LL_COMMIT]: {
      base: state.version,
      changes,
      prev:
        prevCommit && !prevCommit.closed && prevCommit.changes
          ? prevCommit
          : undefined,
    },
  }
}

export const containsLL = <Node extends LLNode>(
  state: LinkedList<Node>,
  node: Node,
): boolean => {
  if (!node) return false
  const links = linksOf(state)
  const prev = node[links.LL_PREV]
  return (
    (prev ? prev[links.LL_NEXT] : state.head) === node &&
    (node as Record<symbol, unknown>)[links[LL_OWNER]] ===
      metaOf(state)[LL_ROOT]
  )
}

export const checkOwner = (state: LinkedList, node: LLNode) => {
  const owner = (node as Record<symbol, unknown>)[linksOf(state)[LL_OWNER]]
  if (owner && owner !== metaOf(state)[LL_ROOT])
    throw new ReatomError(
      'A linked list node cannot be shared across contexts. Create a fresh node per context.',
    )
  return owner
}

export const addLL = <Node extends LLNode>(
  _state: LinkedList<Node>,
  _node: Node | Omit<Node, keyof LLNode>,
  _after: null | Node,
) => {
  const state: LinkedList = _state as any
  const node: LLNode = _node as any
  const after: null | LLNode = _after as any
  const LL_PREV: LL_PREV = linksOf(state).LL_PREV
  const LL_NEXT: LL_NEXT = linksOf(state).LL_NEXT

  if (node === after) return

  if (!checkOwner(state, node)) {
    ;(node as Record<symbol, unknown>)[linksOf(state)[LL_OWNER]] =
      metaOf(state)[LL_ROOT]
  }

  if (after) {
    const nextNode = after[LL_NEXT]
    node[LL_PREV] = after
    node[LL_NEXT] = nextNode
    after[LL_NEXT] = node
    if (nextNode) {
      nextNode[LL_PREV] = node
    }
    if (state.tail === after) {
      state.tail = node
    }
  } else {
    node[LL_PREV] = null
    node[LL_NEXT] = state.head
    if (state.head) {
      state.head[LL_PREV] = node
    }
    if (!state.tail) {
      state.tail = node
    }
    state.head = node
  }
  state.size++
}

export const removeLL = <Node extends LLNode>(
  _state: LinkedList<Node>,
  _node: Node,
) => {
  const state: LinkedList = _state as any
  const node: LLNode = _node as any
  const LL_PREV: LL_PREV = linksOf(state).LL_PREV
  const LL_NEXT: LL_NEXT = linksOf(state).LL_NEXT

  if (state.head === node) {
    state.head = node[LL_NEXT]
  } else if (node[LL_PREV] !== null) {
    node[LL_PREV][LL_NEXT] = node[LL_NEXT]
  }

  if (state.tail === node) {
    state.tail = node[LL_PREV]
  } else if (node[LL_NEXT] !== null) {
    node[LL_NEXT][LL_PREV] = node[LL_PREV]
  }

  node[LL_PREV] = null
  node[LL_NEXT] = null

  state.size--
}

const swapLL = <Node extends LLNode>(
  state: LinkedList<Node>,
  a: Node,
  b: Node,
): void => {
  if (a === b) return
  const prev: LL_PREV = linksOf(state).LL_PREV
  const prevA = a[prev] as Node | null
  const prevB = b[prev] as Node | null
  if (prevB === a) {
    removeLL(state, a)
    addLL(state, a, b)
  } else if (prevA === b) {
    removeLL(state, b)
    addLL(state, b, a)
  } else {
    removeLL(state, a)
    removeLL(state, b)
    addLL(state, a, prevB)
    addLL(state, b, prevA)
  }
}

export const clearLL = <Node extends LLNode>(state: LinkedList<Node>) => {
  const LL_PREV: LL_PREV = linksOf(state).LL_PREV
  const LL_NEXT: LL_NEXT = linksOf(state).LL_NEXT
  let node: null | LLNode = state.head
  state.head = null
  state.tail = null
  state.size = 0
  while (node) {
    const next = node[LL_NEXT]
    node[LL_PREV] = null
    node[LL_NEXT] = null
    node = next
  }
}

export const addRun = <Node extends LLNode>(
  state: LinkedList<Node>,
  nodes: readonly Node[],
  after: null | Node,
) => {
  for (const node of nodes) {
    addLL(state, node, after)
    after = node
  }
}

const removeRun = <Node extends LLNode>(
  state: LinkedList<Node>,
  nodes: readonly Node[],
) => {
  for (const node of nodes) removeLL(state, node)
}

// Only the two boundaries of a validated contiguous run change. All interior
// links, ownership and size remain intact, including during mapped replay.
const moveRange = (
  state: LinkedList,
  nodes: readonly LLNode[],
  after: LLNode | null,
) => {
  const prev: LL_PREV = linksOf(state).LL_PREV
  const next: LL_NEXT = linksOf(state).LL_NEXT
  const first = nodes[0]!
  const last = nodes[nodes.length - 1]!
  const left = first[prev]
  const right = last[next]
  if (left) left[next] = right
  else state.head = right
  if (right) right[prev] = left
  else state.tail = left

  const successor = after ? after[next] : state.head
  first[prev] = after
  last[next] = successor
  if (after) after[next] = first
  else state.head = first
  if (successor) successor[prev] = last
  else state.tail = last
}

export const applyLL = <Node extends LLNode>(
  state: LinkedList<Node>,
  change: LLChanges<Node>,
) => {
  switch (change.kind) {
    case 'insert':
      addRun(state, change.nodes, change.after)
      break
    case 'move':
      moveRange(state, change.nodes, change.after)
      break
    case 'remove':
      removeRun(state, change.nodes)
      break
    case 'swap':
      swapLL(state, change.a, change.b)
      break
    case 'clear':
      clearLL(state)
      break
  }
}

export const recordLL = <Node extends LLNode>(
  state: LinkedList<Node>,
  change: LLChanges<Node>,
) => {
  applyLL(state, change)
  state.changes.push(change)
}

export const placeChain = <Node extends LLNode>(
  state: LinkedList<Node>,
  nodes: readonly Node[],
  after: Node | null,
) => {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]!
    if ((after ? getListNext(state, after) : state.head) === node) {
      after = node
      continue
    }
    if (containsLL(state, node)) {
      recordLL(state, { kind: 'move', nodes: [node], after })
    } else {
      const run = [node]
      while (i + 1 < nodes.length && !containsLL(state, nodes[i + 1]!))
        run.push(nodes[++i]!)
      recordLL(state, { kind: 'insert', nodes: run, after })
    }
    after = nodes[i]!
  }
}

/** Reconcile a reset/predicate edit without removing retained members. */
export const reconcileLL = <Node extends LLNode>(
  state: LinkedList<Node>,
  desired: Node[],
) => {
  const wanted = new Set(desired)
  if (wanted.size !== desired.length)
    throw new ReatomError('A derived list must contain distinct nodes.')
  const removed: Node[] = []
  for (let node = state.head; node; node = getListNext(state, node))
    if (!wanted.has(node)) removed.push(node)
  if (removed.length) recordLL(state, { kind: 'remove', nodes: removed })
  placeChain(state, desired, null)
}

export const toArray = <T extends Rec>(
  state: LinkedList<LLNode<T>>,
  prev?: Array<LLNode<T>>,
): Array<LLNode<T>> => {
  let { head } = state
  const LL_NEXT: LL_NEXT = linksOf(state).LL_NEXT
  const arr: Array<LLNode<T>> = []
  let i = 0
  while (head) {
    if (prev !== undefined && prev[i] !== head) prev = undefined
    arr.push(head)
    head = head[LL_NEXT as LL_NEXT]
    i++
  }
  return arr.length === prev?.length ? prev : arr
}

/**
 * A derivation step: replays or rebuilds `previous` into its next state, or
 * keeps `previous` when nothing changed, so consumers see no new version.
 */
export const deriveList = <Node extends LLNode, Value extends LinkedList<Node>>(
  links: LinkedListSymbols,
  previous: undefined | Value,
  bookkeeping: Omit<Value, keyof LinkedList>,
  derive: (state: Value) => void,
): Value => {
  const state = Object.assign(
    previous ? nextState(previous) : emptyList<Node>(links),
    bookkeeping,
  ) as Value
  derive(state)
  if (previous && !state.changes.length)
    return Object.assign(previous, bookkeeping)
  if (previous) scheduleClear(previous, state)
  return state
}

export const listMethods = <
  Node extends LLNode,
  Value extends LinkedList<Node>,
>(
  target: Computed<Value>,
) => ({
  has: (node: Node) => containsLL(target(), node),
  array: computed(
    (previous?: Node[]) => toArray(target(), previous) as Node[],
    `${target.name}.array`,
  ),
  __reatomLinkedList: true as const,
})

export const attachList = <Node extends LLNode, Value extends LinkedList<Node>>(
  target: Computed<Value>,
): LinkedListSource<Node, Value> =>
  Object.assign(target, listMethods<Node, Value>(target))
