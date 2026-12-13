import type { Computed } from '../../core'
import { _enqueue, computed, named, ReatomError, top } from '../../core'
import { peek } from '../../methods/peek'
import type { Rec } from '../../utils'
import { isObject } from '../../utils'
import type {
  LinkedList,
  LinkedListMapOptions,
  LinkedListSource,
  LinkedListSymbols,
  LLChanges,
  LLNode,
  LL_NEXT,
  LL_PREV,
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

export const sliceLinkedListWindow = (
  list: LinkedList,
  startNode: null | LLNode,
  count: number,
): LLNode[] => {
  const items: LLNode[] = []
  for (
    let node = startNode;
    node !== null && items.length < count;
    node = node[list.LL_NEXT]
  ) {
    items.push(node)
  }
  return items
}

const LL_OWNER = Symbol('Reatom linked list owner')
const LL_ROOT = Symbol('Reatom linked list root')

type ListMeta = {
  [LL_OWNER]: symbol
  [LL_ROOT]: number
  [LL_COMMIT]?: CommitLink
}
const metaOf = (state: LinkedListSymbols) =>
  state as LinkedListSymbols & ListMeta

export const isContinuation = (prev: LinkedList, state: LinkedList) =>
  metaOf(state)[LL_COMMIT]?.base === prev.version

const rootIds = new WeakMap<object, number>()
let rootCount = 0

export const createLinks = (label: string): LinkedListSymbols =>
  ({
    LL_PREV: Symbol(`Reatom linked list ${label}prev`),
    LL_NEXT: Symbol(`Reatom linked list ${label}next`),
    [LL_OWNER]: Symbol(`Reatom linked list ${label}owner`),
  }) as LinkedListSymbols & ListMeta

export const emptyList = <Node extends LLNode>(
  links: LinkedListSymbols,
): LinkedList<Node> => {
  const { root } = top()
  let rootId = rootIds.get(root)
  if (!rootId) rootIds.set(root, (rootId = ++rootCount))
  return {
    ...links,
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
  const meta = metaOf(state)
  const prev = node[state.LL_PREV]
  return (
    (prev ? prev[state.LL_NEXT] : state.head) === node &&
    (node as Record<symbol, unknown>)[meta[LL_OWNER]] === meta[LL_ROOT]
  )
}

export const addLL = <Node extends LLNode>(
  _state: LinkedList<Node>,
  _node: Node | Omit<Node, keyof LLNode>,
  _after: null | Node,
) => {
  const state: LinkedList = _state as any
  const node: LLNode = _node as any
  const after: null | LLNode = _after as any
  const LL_PREV: LL_PREV = state.LL_PREV as any
  const LL_NEXT: LL_NEXT = state.LL_NEXT as any

  if (node === after) return

  const meta = metaOf(state)
  const owner = (node as Record<symbol, unknown>)[meta[LL_OWNER]]
  if (owner !== meta[LL_ROOT]) {
    if (owner)
      throw new ReatomError(
        'A linked list node cannot be shared across contexts. Create a fresh node per context.',
      )
    ;(node as Record<symbol, unknown>)[meta[LL_OWNER]] = meta[LL_ROOT]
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
  const LL_PREV: LL_PREV = state.LL_PREV as any
  const LL_NEXT: LL_NEXT = state.LL_NEXT as any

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
  const prevA = a[state.LL_PREV] as Node | null
  const prevB = b[state.LL_PREV] as Node | null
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

const clearLL = <Node extends LLNode>(state: LinkedList<Node>) => {
  const LL_PREV: LL_PREV = state.LL_PREV as any
  const LL_NEXT: LL_NEXT = state.LL_NEXT as any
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

export const recordLL = <Node extends LLNode>(
  state: LinkedList<Node>,
  change: LLChanges<Node>,
) => {
  switch (change.kind) {
    case 'insert':
      addRun(state, change.nodes, change.after)
      break
    case 'move':
      removeRun(state, change.nodes)
      addRun(state, change.nodes, change.after)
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
  state.changes.push(change)
}

export const placeChain = <Node extends LLNode>(
  state: LinkedList<Node>,
  nodes: readonly Node[],
  after: Node | null,
) => {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]!
    if ((after ? after[state.LL_NEXT] : state.head) === node) {
    } else if (containsLL(state, node)) {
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
  for (let node = state.head; node; node = node[state.LL_NEXT] as Node | null)
    if (!wanted.has(node)) removed.push(node)
  if (removed.length) recordLL(state, { kind: 'remove', nodes: removed })
  placeChain(state, desired, null)
}

export const toArray = <T extends Rec>(
  { head, LL_NEXT }: LinkedList<LLNode<T>>,
  prev?: Array<LLNode<T>>,
): Array<LLNode<T>> => {
  let arr: Array<LLNode<T>> = []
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

const ensureNode = <T>(node: T): T => {
  if (!isWeak(node))
    throw new ReatomError(
      'A linked list mapper must return an object or function.',
    )
  return node
}

const LABEL_GAP = 1024

const orderFactories = new WeakMap<
  object,
  () => Computed<{ version: number; labels: WeakMap<any, number> }>
>()

export const getLinkedListOrder = <Node extends LLNode>(
  source: LinkedListSource<Node>,
): Computed<{ version: number; labels: WeakMap<Node, number> }> => {
  const getOrder = orderFactories.get(source)
  if (!getOrder)
    throw new ReatomError('Expected a linked list source with order tracking.')
  return getOrder() as Computed<{
    version: number
    labels: WeakMap<Node, number>
  }>
}

const linkedListDerivations = <Node extends LLNode>(
  source: LinkedListSource<Node>,
  name: string,
) => {
  let order:
    undefined | Computed<{ version: number; labels: WeakMap<Node, number> }>

  const getOrder = () =>
    (order ??= computed(
      (previous?: { version: number; labels: WeakMap<Node, number> }) => {
        const state = source()
        const LL_PREV: LL_PREV = state.LL_PREV
        const LL_NEXT: LL_NEXT = state.LL_NEXT
        const { version } = state
        if (previous?.version === version) return previous
        const changes = changesSince(previous?.version, state)
        let labels = changes ? previous!.labels : new WeakMap<Node, number>()
        let isReplayed = !!changes
        if (changes) {
          const touched: Node[] = []
          for (const change of changes) {
            if (change.kind === 'swap') touched.push(change.a, change.b)
            else if (change.kind === 'insert' || change.kind === 'move')
              for (const node of change.nodes) touched.push(node)
          }
          // Retain labels of removed nodes so internal consumers can compare
          // their last position in O(1); `WeakMap` collects them with the node.
          for (const node of touched)
            if (containsLL(state, node)) labels.delete(node)
          for (const node of touched) {
            if (labels.has(node) || !containsLL(state, node)) continue
            let first = node
            let last = node
            let count = 1
            for (
              let prev: Node | null;
              (prev = first[LL_PREV] as Node | null) && !labels.has(prev);
              first = prev
            )
              count++
            for (
              let next: Node | null;
              (next = last[LL_NEXT] as Node | null) && !labels.has(next);
              last = next
            )
              count++
            const prev = first[LL_PREV] as Node | null
            const next = last[LL_NEXT] as Node | null
            const right = next
              ? labels.get(next)!
              : (prev ? labels.get(prev)! : 0) + LABEL_GAP * (count + 1)
            const left = prev
              ? labels.get(prev)!
              : next
                ? right - LABEL_GAP * (count + 1)
                : 0
            const gap = (right - left) / (count + 1)
            let prevLabel = left
            let isMonotonic = Number.isFinite(left) && Number.isFinite(right)
            if (isMonotonic) {
              for (let i = 1; i <= count; i++) {
                const nextLabel = left + gap * i
                if (!(nextLabel > prevLabel && nextLabel < right)) {
                  isMonotonic = false
                  break
                }
                labels.set(first, (prevLabel = nextLabel))
                first = first[LL_NEXT] as Node
              }
            }
            if (!isMonotonic) {
              isReplayed = false
              break
            }
          }
        }
        if (!isReplayed) {
          labels = new WeakMap<Node, number>()
          let label = 0
          for (let node = state.head; node; node = node[LL_NEXT] as Node | null)
            labels.set(node, (label += LABEL_GAP))
        }
        return { version, labels }
      },
      `${name}._order`,
    ))

  orderFactories.set(source, getOrder)

  return {
    has: (node: Node) => containsLL(source(), node),
    compare: (a: Node, b: Node): -1 | 0 | 1 => {
      const state = source()
      if (!containsLL(state, a) || !containsLL(state, b))
        throw new ReatomError(
          `Comparison in "${name}" requires two present linked list nodes.`,
        )
      const { labels } = getOrder()()
      return a === b ? 0 : labels.get(a)! < labels.get(b)! ? -1 : 1
    },
    reatomMap: <T extends Rec>(
      cb: (node: Node) => T,
      options: string | LinkedListMapOptions<Node, LLNode<T>> = {},
    ): LinkedListSource<LLNode<T>> => {
      const {
        name: mapName = named(`${name}.reatomMap`),
        cache = true,
        ...hooks
      } = typeof options === 'string' ? { name: options } : options
      const links = createLinks('map ')
      const LL_ORIGIN = Symbol('Reatom linked list map origin')
      type Tagged = Record<symbol, any>
      type Value = LinkedList<LLNode<T>> & {
        sourceVersion: number
        models: WeakMap<Node, LLNode<T>>
      }
      const target = computed((previous?: Value): Value => {
        const input = source()
        if (previous?.sourceVersion === input.version) return previous
        const changes = changesSince(previous?.sourceVersion, input)
        let from = changes?.length ?? 0
        while (from && changes![from - 1]!.kind !== 'clear') from--
        const models =
          !cache && from
            ? new WeakMap<Node, LLNode<T>>()
            : (previous?.models ?? new WeakMap<Node, LLNode<T>>())
        const get = (origin: Node): LLNode<T> => {
          let node = models.get(origin)
          if (!node) {
            node = ensureNode(peek(cb, origin) as LLNode<T>)
            const owner: undefined | Node = (node as Tagged)[LL_ORIGIN]
            if (owner && owner !== origin && models.get(owner) === node)
              throw new ReatomError(
                'A linked list mapper must return distinct nodes.',
              )
            models.set(origin, node)
            ;(node as Tagged)[LL_ORIGIN] = origin
          }
          return node
        }
        return deriveList(
          links,
          previous,
          { sourceVersion: input.version, models },
          (state) => {
            if (!changes) {
              reconcileLL(state, (toArray(input) as Node[]).map(get))
              if (!cache) {
                for (const change of state.changes) {
                  if (change.kind === 'remove') {
                    for (const node of change.nodes)
                      models.delete((node as Tagged)[LL_ORIGIN])
                  }
                }
              }
            } else {
              if (from) {
                hooks.onClear?.(state)
                if (state.size) recordLL(state, { kind: 'clear' })
              }
              for (let i = from; i < changes.length; i++) {
                const change = changes[i]!
                recordLL(
                  state,
                  change.kind === 'swap'
                    ? { kind: 'swap', a: get(change.a), b: get(change.b) }
                    : change.kind === 'clear'
                      ? change
                      : change.kind === 'remove'
                        ? {
                            kind: 'remove',
                            nodes: change.nodes.map((node) => get(node)),
                          }
                        : {
                            kind: change.kind,
                            nodes: change.nodes.map((node) => get(node)),
                            after: change.after && get(change.after),
                          },
                )
                if (!cache && change.kind === 'remove') {
                  for (const origin of change.nodes) models.delete(origin)
                }
              }
            }

            for (const change of state.changes) {
              if (change.kind === 'swap') hooks.onSwap?.(change)
              else if (change.kind !== 'clear')
                for (const node of change.nodes) {
                  if (change.kind === 'move') hooks.onMove?.(node)
                  else if (change.kind === 'remove')
                    hooks.onRemove?.(node, (node as Tagged)[LL_ORIGIN])
                  else hooks.onCreate?.(node)
                }
            }
          },
        )
      }, mapName)
      return attachList(target, links)
    },
  }
}

export const listMethods = <
  Node extends LLNode,
  Value extends LinkedList<Node>,
>(
  target: Computed<Value>,
  links: LinkedListSymbols,
) => ({
  LL_PREV: links.LL_PREV as LL_PREV,
  LL_NEXT: links.LL_NEXT as LL_NEXT,
  array: computed(
    (previous?: Node[]) => toArray(target(), previous) as Node[],
    `${target.name}.array`,
  ),
  __reatomLinkedList: true as const,
  ...linkedListDerivations(
    target as LinkedListSource<Node, Value>,
    target.name,
  ),
})

export const attachList = <Node extends LLNode, Value extends LinkedList<Node>>(
  target: Computed<Value>,
  links: LinkedListSymbols,
): LinkedListSource<Node, Value> =>
  Object.assign(target, listMethods<Node, Value>(target, links))

/**
 * Derives a linked list of `create(item)` for the items of an array atom. A
 * node is kept while its item stays, including repeated items; a new item gets
 * a fresh node.
 */
export const reatomArrayLinkedList = <Item, T extends Rec>(
  items: Computed<ReadonlyArray<Item>>,
  create: (item: Item) => T,
  name: string,
): LinkedListSource<LLNode<T>> => {
  const links = createLinks('array ')
  type Value = LinkedList<LLNode<T>> & { items: ReadonlyArray<Item> }
  const target = computed((previous?: Value): Value => {
    const next = items()
    return deriveList(links, previous, { items: next }, (state) => {
      const kept = new Map<Item, LLNode<T>>()
      let extra: undefined | Map<Item, LLNode<T>[]>
      let node = previous?.head ?? null
      for (const item of previous?.items ?? []) {
        if (!kept.has(item)) kept.set(item, node!)
        else {
          let queue = (extra ??= new Map()).get(item)
          if (!queue) extra.set(item, (queue = []))
          queue.push(node!)
        }
        node = node![links.LL_NEXT as LL_NEXT] as LLNode<T> | null
      }
      reconcileLL(
        state,
        next.map((item) => {
          const reused = kept.get(item)
          if (!reused) return ensureNode(peek(create, item)) as LLNode<T>
          const queue = extra?.get(item)
          if (queue?.length) kept.set(item, queue.shift()!)
          else kept.delete(item)
          return reused
        }),
      )
    })
  }, name)
  return attachList(target, links)
}
