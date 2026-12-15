import { type Computed, computed, named } from '../../core'
import { memoKey } from '../../methods/memo'
import { peek } from '../../methods/peek'
import { containsLL, getListNext } from './linkedList'
import type { LinkedListSource, LLNode } from './reatomLinkedList'

export interface ListReduceOptions<Value, State> {
  initial: State
  add: (state: Readonly<State>, value: Value) => State
  remove: (state: Readonly<State>, value: Value) => State
  name?: string
}

const sum: ListReduceOptions<number, number> = {
  initial: 0,
  add: (total, amount) => total + amount,
  remove: (total, amount) => total - amount,
}

/**
 * Sum independently reactive contributions, or supply an order-independent
 * aggregate. Changing a contribution removes its saved value before adding the
 * new one. Moves and swaps leave the aggregate alone.
 *
 * @example
 *   const total = reatomListReduce(
 *     cart,
 *     (item) => item.price() * item.quantity(),
 *   )
 */
export function reatomListReduce<Node extends LLNode>(
  source: LinkedListSource<Node>,
  select: (node: Node) => number,
  name?: string,
): Computed<number>
export function reatomListReduce<Node extends LLNode, Value, State>(
  source: LinkedListSource<Node>,
  select: (node: Node) => Value,
  options: ListReduceOptions<Value, State>,
): Computed<State>
export function reatomListReduce<Node extends LLNode, Value, State>(
  source: LinkedListSource<Node>,
  select: (node: Node) => Value,
  options?: string | ListReduceOptions<Value, State>,
): Computed<State> {
  const config = typeof options === 'object' ? options : undefined
  const name =
    (typeof options === 'string' ? options : config?.name) ??
    named(`${source.name}.reatomListReduce`)
  const { initial, add, remove } =
    config ?? (sum as unknown as ListReduceOptions<Value, State>)
  type Entry = { read: Computed<Value>; value: Value }

  return computed(() => {
    const list = source()
    const cache = memoKey('contributions', () => ({
      rows: new Map<Node, Entry>(),
      version: -1,
      total: initial,
    }))
    // NaN and infinities have no additive inverse. A numeric sum can
    // recover on the next edit by adding the cached values from zero.
    const reset = !config && !Number.isFinite(cache.total)
    let total = reset ? initial : cache.total
    // Commit only after all selectors and reducers succeed, so a failed
    // evaluation can retry from the last published contributions.
    const pending = new Map<Node, Entry | null>()
    if (list.version !== cache.version) {
      for (const [node, entry] of cache.rows) {
        if (containsLL(list, node)) continue
        if (!reset) total = peek(remove, total, entry.value)
        pending.set(node, null)
      }
    }
    for (let node = list.head; node; node = getListNext(list, node)) {
      const row = node
      const previous = cache.rows.get(row)
      const read =
        previous?.read ?? computed(() => select(row), named(`${name}.item`))
      const value = read()
      if (previous && !reset) {
        if (Object.is(previous.value, value)) continue
        total = peek(remove, total, previous.value)
      }
      total = peek(add, total, value)
      pending.set(row, { read, value })
    }
    for (const [node, entry] of pending) {
      if (entry) cache.rows.set(node, entry)
      else cache.rows.delete(node)
    }
    cache.version = list.version
    cache.total = list.size ? total : initial
    return cache.total
  }, name)
}
