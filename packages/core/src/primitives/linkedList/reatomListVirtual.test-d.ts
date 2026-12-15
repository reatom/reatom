import { expectTypeOf, test } from 'test'

import { atom, computed } from '../../core'
import { reatomListMap } from './index'
import type { LLNode } from './reatomLinkedList'
import { reatomLinkedList } from './reatomLinkedList'
import type { ViewAtom } from './reatomListView'
import {
  reatomListVirtual,
  type VirtualAnchor,
  type VirtualAtom,
} from './reatomListVirtual'

test('infers items from the source and is a view', () => {
  const list = reatomLinkedList((n: number) => ({ n }))
  const virtual = reatomListVirtual(list, { itemSize: 10 })
  expectTypeOf(virtual).toEqualTypeOf<VirtualAtom<LLNode<{ n: number }>>>()
  expectTypeOf(virtual).toMatchTypeOf<ViewAtom<LLNode<{ n: number }>>>()

  const rows = computed(() => [{ id: 'a', height: 20 }])
  reatomListVirtual(rows, { itemSize: (row) => row.height })
  const rowHeight = atom(26)
  expectTypeOf(reatomListVirtual(list, { itemSize: rowHeight })).toEqualTypeOf<
    VirtualAtom<LLNode<{ n: number }>>
  >()
  reatomListVirtual(rows, { itemSize: computed(() => rowHeight() + 10) })
})

test('rejects wrong options', () => {
  const rows = atom([{ id: 'a' }])
  // @ts-expect-error a forgotten size estimate
  reatomListVirtual(rows, {})
  // @ts-expect-error the estimate reads the item type
  reatomListVirtual(rows, { itemSize: (row) => row.height })
  // @ts-expect-error stickToEnd is an atom, a boolean read once never updates
  reatomListVirtual(rows, { itemSize: 10, stickToEnd: true })
  // @ts-expect-error A reactive uniform size must contain a number.
  reatomListVirtual(rows, { itemSize: atom('26') })
})

test('reatomListMap renders window items', () => {
  const virtual = reatomListVirtual(atom([{ id: 'a' }]), { itemSize: 10 })
  const rendered = reatomListMap(virtual, (row) => ({ label: row.id }))
  type RenderedNode = NonNullable<ReturnType<typeof rendered>['head']>
  expectTypeOf<RenderedNode['label']>().toEqualTypeOf<string>()
})

test('anchors and scrollToItem preserve item types', () => {
  const virtual = reatomListVirtual(atom([{ id: 'a' }]), {
    itemSize: 10,
    viewportSize: 10,
  })
  expectTypeOf(virtual.captureAnchor()).toEqualTypeOf<VirtualAnchor<{
    id: string
  }> | null>()
  expectTypeOf(virtual.captureAnchor()!.item).toEqualTypeOf<{ id: string }>()
  expectTypeOf(virtual.scrollOffset()).toEqualTypeOf<number>()
  virtual.restoreAnchor({ item: { id: 'a' }, index: 0, offset: 0 })
  // @ts-expect-error anchor identity must match the source item type
  virtual.restoreAnchor({ item: 1, index: 0, offset: 0 })
  virtual.scrollToItem({ id: 'a' }, 'center')
  // @ts-expect-error scrollToItem must match the source item type
  virtual.scrollToItem(1)
})
