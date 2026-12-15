import { expectTypeOf, test } from 'test'

import type { Computed } from '../../core'
import { atom, computed } from '../../core'
import { deatomize } from '../../methods'
import { reatomListFilter, reatomListMap, reatomListReduce } from './index'
import type { LinkedListSource, LLNode } from './reatomLinkedList'
import { reatomLinkedList } from './reatomLinkedList'
import { reatomListView, type ViewAtom } from './reatomListView'
import { reatomListVirtual, type VirtualAtom } from './reatomListVirtual'

test('readonly derivations preserve inferred node types through every consumer', () => {
  const source = reatomLinkedList((id: number) => ({ id }))
  const visible = reatomListFilter(
    source,
    computed(() => (row: { id: number }) => row.id > 0),
  )
  expectTypeOf(visible).toEqualTypeOf<
    LinkedListSource<LLNode<{ id: number }>>
  >()
  const mapped = reatomListMap(visible, (row) => ({ value: atom(row.id) }))
  expectTypeOf(deatomize(mapped)).toEqualTypeOf<{ value: number }[]>()
  expectTypeOf(
    reatomListView(visible, { offset: atom(0), limit: atom(10) }),
  ).toEqualTypeOf<ViewAtom<LLNode<{ id: number }>>>()
  expectTypeOf(reatomListVirtual(visible, { itemSize: 26 })).toEqualTypeOf<
    VirtualAtom<LLNode<{ id: number }>>
  >()
  const count = reatomListReduce(mapped, (row) => row.value())
  expectTypeOf(count).toEqualTypeOf<Computed<number>>()
  if (false) {
    // @ts-expect-error Derived sources do not expose mutation.
    visible.set(source())
    // @ts-expect-error Derived sources do not expose root actions.
    mapped.create({ value: atom(2) })
    // @ts-expect-error Predicate results must be boolean.
    reatomListFilter(source, (row) => row.id)
  }
})

test('change payloads and reduction snapshots are readonly', () => {
  const source = reatomLinkedList((id: number) => ({ id }))
  const change = source().changes[0]!
  if (false) {
    // @ts-expect-error Non-numeric contributions require add and remove.
    reatomListReduce(source, (row) => String(row.id))
    // @ts-expect-error A custom aggregate must define cleanup.
    reatomListReduce(source, (row) => row.id, {
      initial: 0,
      add: (n: number) => n,
    })
    if (change.kind === 'insert') {
      // @ts-expect-error Consumers must not rewrite event runs.
      change.nodes.push(source.array()[0]!)
    }
    // @ts-expect-error Consumers must not rewrite event kinds.
    change.kind = 'clear'
  }
  const result = reatomListReduce(source, (row) => row.id, {
    initial: { value: 0 },
    remove: (previous, value) => ({ value: previous.value - value }),
    add: (previous, value) => {
      if (false) {
        // @ts-expect-error A previous accumulator is immutable.
        previous.value = value
        // @ts-expect-error Link symbols are private.
        source.LL_NEXT
        // @ts-expect-error Traversal uses the public helpers.
        source().LL_PREV
        // @ts-expect-error Mapping is a standalone derivation.
        source.reatomMap
        // @ts-expect-error Order tracking is opt-in.
        source.compare
      }
      return { value: previous.value + value }
    },
  })
  expectTypeOf(result).toEqualTypeOf<Computed<{ value: number }>>()
})
