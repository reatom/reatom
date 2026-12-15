import { type Computed, computed, named, ReatomError } from '../../core'
import { peek } from '../../methods/peek'
import type { Rec } from '../../utils'
import {
  applyLL,
  attachList,
  changesSince,
  createLinks,
  deriveList,
  getListNext,
  getListPrev,
  isWeak,
  reconcileLL,
} from './linkedList'
import type { LinkedList, LinkedListSource, LLNode } from './reatomLinkedList'
import type { ViewAtom } from './reatomListView'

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

const ensureNode = <T>(node: T): T => {
  if (!isWeak(node))
    throw new ReatomError(
      'A linked list mapper must return an object or function.',
    )
  return node
}

/**
 * Keep a model per origin across list edits, or per occurrence while it stays
 * in a view.
 */
export function reatomListMap<Node extends LLNode, T extends Rec>(
  source: LinkedListSource<Node>,
  cb: (node: Node) => T,
  options?: string | LinkedListMapOptions<Node, LLNode<T>>,
): LinkedListSource<LLNode<T>>
export function reatomListMap<Item, T extends Rec>(
  source: ViewAtom<Item>,
  cb: (item: Item) => T,
  name?: string,
): LinkedListSource<LLNode<T>>
export function reatomListMap<Node extends LLNode, T extends Rec>(
  source: LinkedListSource<Node> | ViewAtom<Node>,
  cb: (node: Node) => T,
  options: string | LinkedListMapOptions<Node, LLNode<T>> = {},
): LinkedListSource<LLNode<T>> {
  const {
    name: mapName = named(`${source.name}.reatomListMap`),
    cache = true,
    ...hooks
  } = typeof options === 'string' ? { name: options } : options
  if (!('__reatomLinkedList' in source))
    return mapWindow(source.items, cb, mapName)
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
    // A mapper can throw on a later change in the same commit chain.
    // Prepare the whole replay before publishing links or cached models.
    let pending: Map<Node, LLNode<T> | undefined> | undefined
    const lookup = (origin: Node) =>
      pending?.has(origin) ? pending.get(origin) : models.get(origin)
    const get = (origin: Node): LLNode<T> => {
      let node = lookup(origin)
      if (!node) {
        node = ensureNode(peek(cb, origin) as LLNode<T>)
        const owner: undefined | Node = (node as Tagged)[LL_ORIGIN]
        if (owner && owner !== origin && lookup(owner) === node)
          throw new ReatomError(
            'A linked list mapper must return distinct nodes.',
          )
        if (models === previous?.models)
          (pending ??= new Map()).set(origin, node)
        else models.set(origin, node)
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
          const desired: LLNode<T>[] = []
          for (let node = input.head; node; node = getListNext(input, node))
            desired.push(get(node))
          reconcileLL(state, desired)
          if (!cache) {
            for (const change of state.changes) {
              if (change.kind === 'remove') {
                for (const node of change.nodes)
                  models.delete((node as Tagged)[LL_ORIGIN])
              }
            }
          }
        } else {
          if (from && state.size) state.changes.push({ kind: 'clear' })
          for (let i = from; i < changes.length; i++) {
            const change = changes[i]!
            state.changes.push(
              change.kind === 'swap'
                ? { kind: 'swap', a: get(change.a), b: get(change.b) }
                : change.kind === 'clear'
                  ? change
                  : change.kind === 'remove'
                    ? {
                        kind: 'remove',
                        nodes: change.nodes.map(get),
                      }
                    : {
                        kind: change.kind,
                        nodes: change.nodes.map(get),
                        after: change.after && get(change.after),
                      },
            )
            if (!cache && change.kind === 'remove') {
              for (const origin of change.nodes) {
                if (models === previous?.models)
                  (pending ??= new Map()).set(origin, undefined)
                else models.delete(origin)
              }
            }
          }
          if (from) hooks.onClear?.(state)
          for (const change of state.changes) applyLL(state, change)
        }
        if (pending)
          for (const [origin, model] of pending) {
            if (model) models.set(origin, model)
            else models.delete(origin)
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
  return attachList(target)
}

// A window owns only its visible occurrences, including repeated values.
const mapWindow = <Item, T extends Rec>(
  items: Computed<ReadonlyArray<Item>>,
  create: (item: Item) => T,
  name: string,
): LinkedListSource<LLNode<T>> => {
  const links = createLinks('window ')
  type Value = LinkedList<LLNode<T>> & { items: ReadonlyArray<Item> }
  const target = computed((previous?: Value): Value => {
    const next = items()
    return deriveList(links, previous, { items: next }, (state) => {
      const kept = new Map<Item, LLNode<T>>()
      // Build occurrence chains backwards so repeated items are consumed
      // in source order without shifting an array on each match.
      let extra: Map<LLNode<T>, LLNode<T>> | undefined
      if (previous) {
        let node = previous.tail
        for (let i = previous.items.length; i--;) {
          const item = previous.items[i]!
          const later = kept.get(item)
          if (later) (extra ??= new Map()).set(node!, later)
          kept.set(item, node!)
          node = getListPrev(previous, node!)
        }
      }
      reconcileLL(
        state,
        next.map((item) => {
          const reused = kept.get(item)
          if (!reused) return ensureNode(peek(create, item)) as LLNode<T>
          const later = extra?.get(reused)
          if (later) kept.set(item, later)
          else kept.delete(item)
          return reused
        }),
      )
    })
  }, name)
  return attachList(target)
}
