import { expectTypeOf, test } from 'test'

import { atom, computed } from '../../core'
import { reatomListMap } from './index'
import type { LLNode } from './reatomLinkedList'
import { reatomLinkedList } from './reatomLinkedList'
import { reatomListView, type ViewAtom } from './reatomListView'

test('infers items from the source', () => {
  const list = reatomLinkedList((n: number) => ({ n }))
  const lens = { offset: atom(0), limit: atom(10) }

  expectTypeOf(reatomListView(list, lens)).toEqualTypeOf<
    ViewAtom<LLNode<{ n: number }>>
  >()
  expectTypeOf(
    reatomListView(
      reatomListMap(list, ({ n }) => ({ label: String(n) })),
      lens,
    ),
  ).toEqualTypeOf<ViewAtom<LLNode<{ label: string }>>>()
  expectTypeOf(
    reatomListView(
      computed(() => [1, 2, 3]),
      lens,
    ),
  ).toEqualTypeOf<ViewAtom<number>>()
})

test('rejects incomplete or static lenses', () => {
  const list = reatomLinkedList((n: number) => ({ n }))
  const offset = atom(0)

  // @ts-expect-error a forgotten limit
  reatomListView(list, { offset })
  // @ts-expect-error a number read once never updates the window
  reatomListView(list, { offset: offset(), limit: atom(10) })
  // @ts-expect-error a lens function is not a lens
  reatomListView(list, () => ({ offset: offset(), limit: 10 }))
})

test('items are readonly', () => {
  const view = reatomListView(atom([1, 2]), { offset: atom(0), limit: atom(1) })
  // @ts-expect-error memoized items must not be mutated
  view().items.push(3)
})
