import type { Computed } from '../../core'
import { computed, isAtom, named } from '../../core'
import { withDisconnectHook } from '../../extensions'
import {
  attachList,
  changesSince,
  containsLL,
  createLinks,
  deriveList,
  placeChain,
  reconcileLL,
  recordLL,
  toArray,
} from './linkedList'
import type {
  LLNode,
  LL_PREV,
  LinkedList,
  LinkedListSource,
} from './reatomLinkedList'
import { peek } from '../../methods/peek'

/**
 * A plain predicate is static. A computed predicate tracks configuration and
 * returns a new predicate to invalidate membership. Row evaluation is
 * untracked.
 */
export const reatomFilter = <Node extends LLNode>(
  source: LinkedListSource<Node>,
  predicate: ((node: Node) => boolean) | Computed<(node: Node) => boolean>,
  filterName: string = named(`${source.name}.reatomFilter`),
): LinkedListSource<Node> => {
  const links = createLinks('filter ')
  type Value = LinkedList<Node> & {
    sourceVersion: number
    predicate: (node: Node) => boolean
  }
  const target = computed((previous?: Value): Value => {
    const input = source()
    const test = isAtom(predicate) ? predicate() : predicate
    if (
      previous?.sourceVersion === input.version &&
      previous.predicate === test
    )
      return previous
    const bookkeeping = {
      sourceVersion: input.version,
      predicate: test,
    }
    return deriveList(links, previous, bookkeeping, (state) => {
      const isVisible = (node: Node) => containsLL(state, node)
      const isPassed = (node: Node) => peek(test, node)
      const changes =
        previous?.predicate === test &&
        changesSince(previous.sourceVersion, input)
      if (!changes) {
        return reconcileLL(state, (toArray(input) as Node[]).filter(isPassed))
      }
      if (changes.some((change) => change.kind === 'clear')) {
        const nodes = input.size
          ? (toArray(input) as Node[]).filter(isPassed)
          : []
        if (state.size) recordLL(state, { kind: 'clear' })
        if (nodes.length)
          recordLL(state, { kind: 'insert', nodes, after: null })
        return
      }
      if (changes.length === 1 && changes[0]!.kind === 'swap') {
        const swap = changes[0]!
        if (isVisible(swap.a) && isVisible(swap.b)) {
          recordLL(state, swap)
          return
        }
      }
      if (changes.length === 1 && changes[0]!.kind === 'remove') {
        const nodes = changes[0]!.nodes
        if (nodes.length === 1) {
          if (isVisible(nodes[0]!)) recordLL(state, changes[0]!)
          return
        }
        const visible = nodes.filter(isVisible)
        if (visible.length) recordLL(state, { kind: 'remove', nodes: visible })
        return
      }

      const inserted = new Set<Node>()
      const removedCandidates = new Set<Node>()
      const toPlace = new Set<Node>()
      for (const change of changes) {
        if (change.kind === 'insert') {
          for (const node of change.nodes) inserted.add(node)
        } else if (change.kind === 'remove') {
          for (const node of change.nodes) removedCandidates.add(node)
        }
      }

      // Evaluate predicate before mutating state so a throw leaves state clean.
      const removed = new Set<Node>()
      for (const node of removedCandidates) {
        if (!isVisible(node)) continue
        if (!containsLL(input, node)) removed.add(node)
        else if (inserted.has(node)) {
          if (isPassed(node)) toPlace.add(node)
          else removed.add(node)
        }
      }
      for (const node of inserted) {
        if (!containsLL(input, node) || removed.has(node) || toPlace.has(node))
          continue
        if ((isVisible(node) && !removedCandidates.has(node)) || isPassed(node))
          toPlace.add(node)
      }
      for (const change of changes) {
        if (change.kind === 'move') {
          for (const node of change.nodes) {
            if (
              containsLL(input, node) &&
              isVisible(node) &&
              !removed.has(node)
            )
              toPlace.add(node)
          }
        } else if (change.kind === 'swap') {
          if (
            containsLL(input, change.a) &&
            isVisible(change.a) &&
            !removed.has(change.a)
          )
            toPlace.add(change.a)
          if (
            containsLL(input, change.b) &&
            isVisible(change.b) &&
            !removed.has(change.b)
          )
            toPlace.add(change.b)
        }
      }

      if (removed.size) recordLL(state, { kind: 'remove', nodes: [...removed] })
      const inputPrev: LL_PREV = input.LL_PREV
      const pending = [...toPlace]
      for (let p = pending.length - 1; p >= 0; p--) {
        const start = pending[p]!
        if (!toPlace.has(start)) continue
        const chain: Node[] = [start]
        let cursor = start[inputPrev] as Node | null
        while (cursor && (!isVisible(cursor) || toPlace.has(cursor))) {
          if (toPlace.has(cursor)) chain.push(cursor)
          cursor = cursor[inputPrev] as Node | null
        }
        chain.reverse()
        for (const node of chain) toPlace.delete(node)
        placeChain(state, chain, cursor)
      }
    })
  }, filterName)
  const list: LinkedListSource<Node> = attachList(target, links)
  list.extend(
    withDisconnectHook((filter) => {
      const state = peek(filter) as undefined | Value
      if (!state?.head) return
      let node: null | LLNode = state.head
      state.head = null
      state.tail = null
      state.size = 0
      state.sourceVersion = -1
      while (node) {
        const next: null | LLNode = node[state.LL_NEXT]
        node[state.LL_PREV] = null
        node[state.LL_NEXT] = null
        node = next
      }
    }),
  )
  return list
}
