import type { Computed } from '../../core'
import { atom, computed, isAtom, named } from '../../core'
import { withDisconnectHook } from '../../extensions'
import { peek } from '../../methods/peek'
import {
  attachList,
  changesSince,
  clearLL,
  containsLL,
  createLinks,
  deriveList,
  getListNext,
  getListPrev,
  placeChain,
  reconcileLL,
  recordLL,
  scheduleClear,
} from './linkedList'
import type { LinkedList, LinkedListSource, LLNode } from './reatomLinkedList'

/**
 * A plain predicate is static. A computed predicate tracks configuration and
 * returns a new predicate to invalidate membership. Row evaluation is
 * untracked.
 */
export const reatomListFilter = <Node extends LLNode>(
  source: LinkedListSource<Node>,
  predicate: ((node: Node) => boolean) | Computed<(node: Node) => boolean>,
  filterName: string = named(`${source.name}.reatomListFilter`),
): LinkedListSource<Node> => {
  const links = createLinks('filter ')
  const revision = atom(0, `${filterName}.revision`)
  type Value = LinkedList<Node> & {
    sourceVersion: number
    predicate: (node: Node) => boolean
  }
  const target = computed((previous?: Value): Value => {
    revision()
    // The disconnect hook unlinked this state, so no consumer can continue from it.
    if (previous?.sourceVersion === -1) previous = undefined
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
      const collect = () => {
        const nodes: Node[] = []
        for (let node = input.head; node; node = getListNext(input, node))
          if (isPassed(node)) nodes.push(node)
        return nodes
      }
      const changes =
        previous?.predicate === test &&
        changesSince(previous.sourceVersion, input)
      if (!changes) {
        return reconcileLL(state, collect())
      }
      if (changes.some((change) => change.kind === 'clear')) {
        const nodes = input.size ? collect() : []
        if (state.size) recordLL(state, { kind: 'clear' })
        if (nodes.length)
          recordLL(state, { kind: 'insert', nodes, after: null })
        return
      }
      if (changes.length === 1 && changes[0]!.kind === 'insert') {
        const { nodes } = changes[0]!
        if (nodes[nodes.length - 1] === input.tail) {
          const visible = nodes.filter(isPassed)
          if (visible.length)
            recordLL(state, {
              kind: 'insert',
              nodes: visible,
              after: state.tail,
            })
          return
        }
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
      const pending = [...toPlace]
      for (let p = pending.length - 1; p >= 0; p--) {
        const start = pending[p]!
        if (!toPlace.has(start)) continue
        const chain: Node[] = [start]
        let cursor = getListPrev(input, start)
        while (cursor && (!isVisible(cursor) || toPlace.has(cursor))) {
          if (toPlace.has(cursor)) chain.push(cursor)
          cursor = getListPrev(input, cursor)
        }
        chain.reverse()
        for (const node of chain) toPlace.delete(node)
        placeChain(state, chain, cursor)
      }
    })
  }, filterName)
  const list: LinkedListSource<Node> = attachList(target)
  list.extend(
    withDisconnectHook((filter) => {
      const state = peek(filter) as undefined | Value
      if (!state) return
      scheduleClear(state)
      if (!state.head) return
      clearLL(state)
      state.sourceVersion = -1
      // The next read must rebuild even when the source has stayed quiet.
      revision.set((value) => value + 1)
    }),
  )
  return list
}
