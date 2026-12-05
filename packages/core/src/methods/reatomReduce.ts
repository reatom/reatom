import type { Computed } from '../core'
import { computed, named } from '../core'
import { changesSince } from '../primitives/linkedListBatching'
import type {
  LLChanges,
  LLNode,
  LinkedList,
  LinkedListSource,
} from '../primitives/reatomLinkedList'
import { _guardList as guardList } from '../primitives/reatomLinkedList'
import { peek } from './peek'

export interface LinkedListReduceOptions<Node extends LLNode, T> {
  init: () => T
  apply: (
    previous: Readonly<T>,
    change: Readonly<LLChanges<Node>>,
    source: Readonly<LinkedList<Node>>,
  ) => T
  rebuild: (
    previous: Readonly<T> | undefined,
    source: Readonly<LinkedList<Node>>,
  ) => T
}

/** Pure incremental fold. Callbacks must not mutate a published accumulator. */
export const reatomReduce = <Node extends LLNode, T>(
  source: LinkedListSource<Node>,
  options: LinkedListReduceOptions<Node, T>,
  reduceName: string = named(`${source.name}.reatomReduce`),
): Computed<{ readonly state: T; readonly version: number }> => {
  type Value = { state: T; version: number; sourceVersion: number }
  return computed((previous?: Value): Value => {
    guardList(source)
    const input = source()
    if (previous?.sourceVersion === input.version) return previous
    const changes = changesSince(previous?.sourceVersion, input)
    let state: T
    if (!changes)
      state = peek(
        options.rebuild,
        previous ? previous.state : peek(options.init),
        input,
      )
    else {
      state = previous!.state
      for (const change of changes)
        state = peek(options.apply, state, change, input)
    }
    if (previous && state === previous.state) {
      previous.sourceVersion = input.version
      return previous
    }
    return {
      state,
      version: (previous?.version ?? 0) + 1,
      sourceVersion: input.version,
    }
  }, reduceName)
}
