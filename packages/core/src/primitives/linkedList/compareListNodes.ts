import { type Computed, computed, ReatomError } from '../../core'
import { changesSince, containsLL, linksOf } from './linkedList'
import type {
  LinkedListSource,
  LL_NEXT,
  LL_PREV,
  LLNode,
} from './reatomLinkedList'

const LABEL_GAP = 1024
type Order<Node extends LLNode> = {
  version: number
  labels: WeakMap<Node, number>
}
const orders = new WeakMap<object, Computed<Order<LLNode>>>()

export const getLinkedListOrder = <Node extends LLNode>(
  source: LinkedListSource<Node>,
): Computed<Order<Node>> => {
  const cached = orders.get(source)
  if (cached) return cached as Computed<Order<Node>>
  const order = computed(
    (previous?: Order<Node>) => {
      const state = source()
      const LL_PREV: LL_PREV = linksOf(state).LL_PREV
      const LL_NEXT: LL_NEXT = linksOf(state).LL_NEXT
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

    `${source.name}._order`,
  )
  orders.set(source, order)
  return order
}

/**
 * Compare two present nodes in source order. The order index is lazy and shared
 * per source.
 */
export const compareListNodes = <Node extends LLNode>(
  source: LinkedListSource<Node>,
  a: NoInfer<Node>,
  b: NoInfer<Node>,
): -1 | 0 | 1 => {
  const state = source()
  if (!containsLL(state, a) || !containsLL(state, b))
    throw new ReatomError(
      `Comparison in "${source.name}" requires two present linked list nodes.`,
    )
  if (a === b) return 0
  const { labels } = getLinkedListOrder(source)()
  return labels.get(a)! < labels.get(b)! ? -1 : 1
}
