import type { Action, Atom, Computed } from '../../core'
import {
  action,
  atom,
  computed,
  isAtom,
  named,
  ReatomError,
  withTap,
} from '../../core'
import { withFromJson } from '../../extensions/withFromJson'
import { withToJson } from '../../extensions/withToJson'
import { peek } from '../../methods/peek'
import type { Rec } from '../../utils'
import {
  addLL,
  containsLL,
  createLinks,
  emptyList,
  isContinuation,
  isWeak,
  listMethods,
  nextState,
  recordLL,
  removeLL,
  scheduleClear,
  toArray,
} from './linkedList'

export { changesSince, toArray } from './linkedList'

type State<T> = T extends Atom<infer Value> ? Value : T

declare const LL_PREV: unique symbol
export type LL_PREV = typeof LL_PREV
declare const LL_NEXT: unique symbol
export type LL_NEXT = typeof LL_NEXT

export type LLNode<T extends Rec = Rec> = T & {
  [LL_PREV]: null | LLNode<T>
  [LL_NEXT]: null | LLNode<T>
}

export type LinkedListSymbols = {
  readonly LL_PREV: LL_PREV
  readonly LL_NEXT: LL_NEXT
}

/**
 * One step of a commit. `insert` links a run after `after` (`null` is the
 * head), so `create` and `createMany` record the tail they append to. `move`
 * relinks a contiguous run the same way.
 */
export type LLChanges<Node extends LLNode> = Readonly<
  | { kind: 'insert'; nodes: readonly Node[]; after: null | Node }
  | { kind: 'remove'; nodes: readonly Node[] }
  | { kind: 'move'; nodes: readonly Node[]; after: null | Node }
  | { kind: 'swap'; a: Node; b: Node }
  | { kind: 'clear' }
>

export interface LinkedList<
  Node extends LLNode = LLNode,
> extends LinkedListSymbols {
  head: null | Node
  tail: null | Node
  size: number
  /**
   * Unique across lists: `changesSince` tells whether `changes` continue a
   * state.
   */
  version: number
  changes: Array<LLChanges<Node>>
}

/** Readonly root, mapped, or filtered linked-list source. */
export interface LinkedListSource<
  Node extends LLNode = LLNode,
  Value extends LinkedList = LinkedList<Node>,
>
  extends Computed<Value>, LinkedListSymbols {
  array: Computed<Node[]>
  __reatomLinkedList: true
  /** Current membership, including singleton lists. */
  has: (node: Node) => boolean
  /** Compare present nodes in this sequence; throws for nonmembers. */
  compare: (a: Node, b: Node) => -1 | 0 | 1
  reatomMap: <T extends Rec>(
    cb: (node: Node) => T,
    options?: string | LinkedListMapOptions<Node, LLNode<T>>,
  ) => LinkedListSource<LLNode<T>>
}

export interface LinkedListMapOptions<Node extends LLNode, T extends LLNode> {
  name?: string
  /**
   * Reuse mapped models when an origin leaves and returns (default `true`). Set
   * to `false` to evict models on `remove` and `clear` so returning origins get
   * a fresh model.
   */
  cache?: boolean
  /**
   * A model entered the list: a new one, or the cached model of an origin that
   * came back.
   */
  onCreate?: (node: T) => void
  /**
   * A model left the list. The map keeps it for its origin, and a returning
   * origin gets it back: don't dispose it here. It is collected with the origin
   * or with the map.
   */
  onRemove?: (node: T, origin: Node) => void
  onSwap?: (payload: { a: T; b: T }) => void
  onMove?: (node: T) => void
  /**
   * A replayed `clear`. The map keeps the models for their origins. A source
   * this map did not follow is reconciled with `onRemove` and `onCreate`
   * instead.
   */
  onClear?: (state: LinkedList<T>) => void
}

export type LinkedListLikeAtom<T extends LinkedList = LinkedList> = Atom<T> &
  LinkedListSource<T extends LinkedList<infer Node> ? Node : never, T>

export interface LinkedListAtom<
  Params extends any[] = any[],
  Node extends Rec = Rec,
  Key extends keyof Node = never,
> extends LinkedListLikeAtom<LinkedList<LLNode<Node>>> {
  create: Action<Params, LLNode<Node>>
  createMany: Action<[Array<Params>], Array<LLNode<Node>>>
  remove: Action<[LLNode<Node>], boolean>
  removeMany: Action<[readonly LLNode<Node>[]], number>
  swap: Action<[a: LLNode<Node>, b: LLNode<Node>], void>
  move: Action<[node: LLNode<Node>, after: null | LLNode<Node>], void>
  clear: Action<[], void>

  find: (cb: (node: LLNode<Node>) => boolean) => null | LLNode<Node>

  /**
   * This lazy map is useful for working with serializable identifier, but it is
   * not recommended to use it for large (thousands elements) lists
   */
  map: Key extends never ? never : Atom<Map<State<Node[Key]>, LLNode<Node>>>

  initiateFromState: (initState: Array<Node>) => LinkedList<LLNode<Node>>
  initiateFromSnapshot: (
    initSnapshot: Array<Params>,
  ) => LinkedList<LLNode<Node>>

  /** Insert absent nodes after an anchor, or at the head for null. */
  insertMany: Action<
    [nodes: readonly Node[], after: null | LLNode<Node>],
    LLNode<Node>[]
  >
  /** Move a contiguous run without recreating its nodes. */
  moveMany: Action<
    [nodes: readonly LLNode<Node>[], after: null | LLNode<Node>],
    void
  >
}

/**
 * Creates a reactive linked list for collections where inserts, removals, and
 * reordering are part of the main workflow.
 *
 * @remarks
 *   Each item becomes a node with hidden prev/next links, so you can `move` or
 *   `swap` existing items without rebuilding the whole collection. You can
 *   start from existing nodes, a node factory, or a config with `initState` /
 *   `initSnapshot`. Use `array()` when rendering with normal array helpers, and
 *   `key` when you need lookup by a stable id. Multiple mutations in the same
 *   tick chain automatically into one incremental commit for consumers.
 * @example
 *   // Build a reorderable upload queue
 *   const uploads = reatomLinkedList(
 *     {
 *       create: (fileName: string) => ({
 *         fileName,
 *         progress: atom(0),
 *       }),
 *       key: 'fileName',
 *     },
 *     'uploads',
 *   )
 *
 *   uploads.create('cover.png')
 *   const hero = uploads.create('hero.png')
 *
 *   uploads.move(hero, null)
 *   uploads.map().get('cover.png')?.progress.set(100)
 *
 *   uploads.array().map((upload) => ({
 *     fileName: upload.fileName,
 *     progress: upload.progress(),
 *   }))
 *   // [
 *   //   { fileName: 'hero.png', progress: 0 },
 *   //   { fileName: 'cover.png', progress: 100 },
 *   // ]
 *
 * @example
 *   // Keep derived row state in sync with the source order
 *   const backlog = reatomLinkedList(
 *     (title: string) => ({ title }),
 *     'backlog',
 *   )
 *   const rows = backlog.reatomMap(
 *     (task) => ({
 *       title: task.title,
 *       expanded: atom(false),
 *     }),
 *     'backlogRows',
 *   )
 *
 *   const docsTask = backlog.create('Write docs')
 *   backlog.create('Ship release')
 *
 *   rows.array()[0].expanded.set(true)
 *   backlog.remove(docsTask)
 *
 *   rows.array().map((row) => ({
 *     title: row.title,
 *     expanded: row.expanded(),
 *   }))
 *   // [{ title: 'Ship release', expanded: false }]
 */
export function reatomLinkedList<
  Node extends Rec,
  Params extends any[] = [Node],
  Key extends keyof Node = never,
>(initState: Array<Node>, name?: string): LinkedListAtom<Params, Node, Key>

export function reatomLinkedList<
  Params extends any[],
  Node extends Rec,
  Key extends keyof Node = never,
>(
  initState: (...params: Params) => Node,
  name?: string,
): LinkedListAtom<Params, Node, Key>

export function reatomLinkedList<
  Params extends any[],
  Node extends Rec,
  Key extends keyof Node = never,
>(
  initState: {
    create: (...params: Params) => Node
    initState?: Array<Node>
    key?: Key
  },
  name?: string,
): LinkedListAtom<Params, Node, Key>

export function reatomLinkedList<
  Params extends any[],
  Node extends Rec,
  Key extends keyof Node = never,
>(
  initState: {
    create?: (...params: Params) => Node
    initState: Array<Node>
    key?: Key
  },
  name?: string,
): LinkedListAtom<Params, Node, Key>

export function reatomLinkedList<
  Params extends any[],
  Node extends Rec,
  Key extends keyof Node = never,
>(
  initSnapshot: {
    create: (...params: Params) => Node
    initSnapshot?: Array<Params>
    key?: Key
  },
  name?: string,
): LinkedListAtom<Params, Node, Key>

export function reatomLinkedList<
  Params extends any[],
  Node extends Rec,
  Key extends keyof Node = never,
>(
  options:
    | Array<Node>
    | ((...params: Params) => Node)
    | {
        create?: (...params: Params) => Node
        initState?: Array<Node>
        key?: Key
      }
    | {
        create: (...params: Params) => Node
        initSnapshot?: Array<Params>
        key?: Key
      },
  name: string = named('linkedListAtom'),
): LinkedListAtom<Params, Node, Key> {
  const links = createLinks('')
  const LL_PREV: LL_PREV = links.LL_PREV
  const LL_NEXT: LL_NEXT = links.LL_NEXT

  const {
    create: userCreate = (...params: Params) => params[0],
    key = undefined,
    ...restOptions
  } = typeof options === 'function'
    ? {
        create: options,
      }
    : Array.isArray(options)
      ? {
          create: (...params: Params) => params[0],
          initState: options,
        }
      : options

  const throwPresent = (
    state: LinkedList<LLNode<Node>>,
    node: LLNode<Node>,
  ) => {
    if (!isWeak(node))
      throw new ReatomError(
        `reatomLinkedList can operate only with objects or functions, received "${node}".`,
      )
    if (containsLL(state, node))
      throw new ReatomError('The data is already in a linked list.')
  }

  const throwNotModel = (node: Node) => {
    if (!node || !(LL_PREV in node) || !(LL_NEXT in node))
      throw new ReatomError('The passed data is not a linked list node.')
  }

  const linkedList = atom(() => {
    if ('initState' in restOptions)
      return createLinkedListFromState(restOptions.initState ?? [])
    else if ('initSnapshot' in restOptions)
      return createLinkedListFromSnapshot(restOptions.initSnapshot ?? [])
    else return createLinkedListFromState([])
  }, name)

  const createLinkedListFromState = (
    initState: Node[],
    current?: LinkedList<LLNode<Node>>,
  ): LinkedList<LLNode<Node>> => {
    const state = emptyList<LLNode<Node>>(links)
    let after: null | LLNode<Node> = null
    for (const raw of initState) {
      const node = raw as LLNode<Node>
      if (current) throwPresent(current, node)
      throwPresent(state, node)
      addLL(state, node, after)
      after = node
    }
    return state
  }

  const createLinkedListFromSnapshot = (
    initSnapshot: Params[],
    current?: LinkedList<LLNode<Node>>,
  ): LinkedList<LLNode<Node>> =>
    createLinkedListFromState(
      initSnapshot.map((params) => userCreate(...params)),
      current,
    )

  const commit = (
    prev: LinkedList<LLNode<Node>>,
    state: LinkedList<LLNode<Node>>,
  ) => {
    if (!state.changes.length) return
    linkedList.set(state)
    scheduleClear(prev, state)
  }

  const moveNodes = (
    prev: LinkedList<LLNode<Node>>,
    nodes: readonly LLNode<Node>[],
    after: null | LLNode<Node>,
  ) => {
    if (nodes[0]![LL_PREV] === after) return
    const state = nextState(prev)
    recordLL(state, { kind: 'move', nodes, after })
    commit(prev, state)
  }

  const create = action((...params: Params): LLNode<Node> => {
    const node = userCreate(...params) as LLNode<Node>
    const prev = peek(linkedList)
    throwPresent(prev, node)
    const state = nextState(prev)
    const after = state.tail
    addLL(state, node, after)
    state.changes.push({ kind: 'insert', nodes: [node], after })
    commit(prev, state)
    return node
  }, `${name}.create`)

  const createMany = action(
    (paramsArray: Array<Params>): Array<LLNode<Node>> => {
      if (!paramsArray.length) return []
      const nodes = paramsArray.map(
        (params) => userCreate(...params) as LLNode<Node>,
      )
      const prev = peek(linkedList)
      const state = nextState(prev)
      const after = state.tail
      let cursor = after
      for (const node of nodes) {
        throwPresent(state, node)
        addLL(state, node, cursor)
        cursor = node
      }
      state.changes.push({ kind: 'insert', nodes, after })
      commit(prev, state)
      return nodes
    },
    `${name}.createMany`,
  )

  const remove = action((node: LLNode<Node>): boolean => {
    throwNotModel(node)
    const prev = peek(linkedList)
    if (!containsLL(prev, node)) return false
    const state = nextState(prev)
    removeLL(state, node)
    state.changes.push({ kind: 'remove', nodes: [node] })
    commit(prev, state)
    return true
  }, `${name}.remove`)

  const removeMany = action((nodes: readonly LLNode<Node>[]): number => {
    if (!nodes.length) return 0
    for (const node of nodes) throwNotModel(node)
    const prev = peek(linkedList)
    const state = nextState(prev)
    const removedNodes: LLNode<Node>[] = []
    for (const node of nodes) {
      if (!containsLL(state, node)) continue
      removeLL(state, node)
      removedNodes.push(node)
    }
    if (removedNodes.length) {
      state.changes.push({ kind: 'remove', nodes: removedNodes })
      commit(prev, state)
    }
    return removedNodes.length
  }, `${name}.removeMany`)

  const swap = action((a: LLNode<Node>, b: LLNode<Node>): void => {
    throwNotModel(a)
    throwNotModel(b)
    const prev = peek(linkedList)
    if (!containsLL(prev, a) || !containsLL(prev, b))
      throw new ReatomError('Swap requires present nodes.')
    if (a === b) return
    const state = nextState(prev)
    recordLL(state, { kind: 'swap', a, b })
    commit(prev, state)
  }, `${name}.swap`)

  const move = action(
    (node: LLNode<Node>, after: null | LLNode<Node>): void => {
      throwNotModel(node)
      const prev = peek(linkedList)
      if (!containsLL(prev, node) || (after && !containsLL(prev, after)))
        throw new ReatomError('Move requires present nodes and anchor.')
      if (node !== after) moveNodes(prev, [node], after)
    },
    `${name}.move`,
  )

  const clear = action((): void => {
    const prev = peek(linkedList)
    const state = nextState(prev)
    recordLL(state, { kind: 'clear' })
    commit(prev, state)
  }, `${name}.clear`)

  const find = (cb: (node: LLNode<Node>) => boolean): null | LLNode<Node> => {
    for (let { head } = linkedList(); head; head = head[LL_NEXT]) {
      if (cb(head)) return head
    }
    return null
  }

  const methods = listMethods(
    linkedList as Computed<LinkedList<LLNode<Node>>>,
    links,
  )

  const map = key
    ? (computed(
        () =>
          new Map(
            methods.array().map((node) => {
              const keyValue = (node as LLNode<Node>)[key]
              return [isAtom(keyValue) ? keyValue() : keyValue, node] as const
            }),
          ),
        `${name}.map`,
      ) as LinkedListAtom<Params, Node, Key>['map'])
    : (undefined as never)

  const insertMany = action(
    (input: readonly Node[], after: null | LLNode<Node>) => {
      const prev = peek(linkedList)
      if (after && !containsLL(prev, after))
        throw new ReatomError('Insert anchor is not in this list.')
      if (!input.length) return []
      const nodes = [...input] as LLNode<Node>[]
      for (const node of nodes) throwPresent(prev, node)
      const state = nextState(prev)
      let cursor = after
      for (const node of nodes) {
        if (containsLL(state, node))
          throw new ReatomError('The data is already in a linked list.')
        addLL(state, node, cursor)
        cursor = node
      }
      state.changes.push({ kind: 'insert', nodes, after })
      commit(prev, state)
      return nodes
    },
    `${name}.insertMany`,
  )

  const moveMany = action(
    (input: readonly LLNode<Node>[], after: null | LLNode<Node>) => {
      const prev = peek(linkedList)
      if (after && !containsLL(prev, after))
        throw new ReatomError('Move anchor is not in this list.')
      if (!input.length) return
      for (let i = 0; i < input.length; i++) {
        const node = input[i]!
        if (node === after) throw new ReatomError('Invalid move run or anchor.')
        if (
          !containsLL(prev, node) ||
          (i !== 0 && input[i - 1]![LL_NEXT] !== node)
        )
          throw new ReatomError('Move requires a contiguous ordered run.')
      }
      moveNodes(prev, [...input], after)
    },
    `${name}.moveMany`,
  )

  return linkedList.extend(
    () => ({
      ...methods,
      create,
      createMany,
      remove,
      removeMany,
      swap,
      move,
      clear,

      find,

      map,
      initiateFromState: (initState: Node[]) =>
        createLinkedListFromState(initState, peek(linkedList)),
      initiateFromSnapshot: (initSnapshot: Params[]) =>
        createLinkedListFromSnapshot(initSnapshot, peek(linkedList)),

      insertMany,
      moveMany,
    }),
    // A replaced list leaves its nodes linked to each other, so they would
    // still pass as members: unlink the dropped chain and schedule its cleanup.
    withTap((_, prev, state) => {
      if (
        prev &&
        state !== prev &&
        !isContinuation(prev, state) &&
        !isContinuation(state, prev)
      ) {
        scheduleClear(prev)
        for (let node = prev.head; node;) {
          const next: null | LLNode<Node> = node[LL_NEXT]
          node[LL_PREV] = node[LL_NEXT] = null
          node = next
        }
      }
    }),
    withFromJson((snapshot, state) => {
      if (!Array.isArray(snapshot)) {
        throw new ReatomError('Linked list snapshot should be an array.')
      }

      return createLinkedListFromSnapshot(
        snapshot.map((value) => [value] as Params),
        state,
      )
    }),
    withToJson((state) => toArray(state)),
  ) as LinkedListAtom<Params, Node, Key>
}

/**
 * Checks whether a value is a linked list atom or a linked-list derivative
 * created by `reatomLinkedList`.
 *
 * @example
 *   // Enable drag-and-drop only for linked lists
 *   const canReorder = (value: unknown) =>
 *     isLinkedListAtom(value) && value().size > 1
 */
export const isLinkedListAtom = (thing: any): thing is LinkedListSource =>
  thing?.__reatomLinkedList === true
