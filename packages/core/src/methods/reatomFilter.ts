import type { Computed } from '../core'
import { computed, isAtom, named } from '../core'
import { changesSince } from '../primitives/linkedListBatching'
import type {
  LLNode,
  LL_PREV,
  LinkedList,
  LinkedListSource,
} from '../primitives/reatomLinkedList'
import {
  _attachList as attachList,
  _containsLL as containsLL,
  _createLinks as createLinks,
  _deriveList as deriveList,
  _guardList as guardList,
  _placeChain as placeChain,
  _reconcileLL as reconcileLL,
  _recordLL as recordLL,
  toArray,
} from '../primitives/reatomLinkedList'
import { peek } from './peek'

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
    guardList(source)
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

      const inserted = new Set<Node>()
      const removedCandidates = new Set<Node>()
      const moved = new Set<Node>()
      for (const change of changes) {
        if (change.kind === 'insert') {
          for (const node of change.nodes) inserted.add(node)
        } else if (change.kind === 'remove') {
          for (const node of change.nodes) removedCandidates.add(node)
        } else if (change.kind === 'move') {
          for (const node of change.nodes) moved.add(node)
        } else if (change.kind === 'swap') {
          moved.add(change.a)
          moved.add(change.b)
        }
      }

      // Evaluate predicate before mutating state so a throw leaves state clean.
      const removed: Node[] = []
      const removedSet = new Set<Node>()
      const toPlace = new Set<Node>()
      for (const node of removedCandidates) {
        if (!isVisible(node)) continue
        if (!containsLL(input, node)) {
          removed.push(node)
          removedSet.add(node)
        } else if (inserted.has(node)) {
          if (isPassed(node)) toPlace.add(node)
          else {
            removed.push(node)
            removedSet.add(node)
          }
        }
      }
      for (const node of inserted) {
        if (
          !containsLL(input, node) ||
          removedSet.has(node) ||
          toPlace.has(node)
        )
          continue
        if ((isVisible(node) && !removedCandidates.has(node)) || isPassed(node))
          toPlace.add(node)
      }
      for (const node of moved) {
        if (containsLL(input, node) && isVisible(node) && !removedSet.has(node))
          toPlace.add(node)
      }

      if (removed.length) recordLL(state, { kind: 'remove', nodes: removed })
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
  return attachList(target, links, source)
}
