import { expectTypeOf, test } from 'test'
import { reatomFilter } from '../../methods'

import { computed } from '../../core'
import { reatomCursorPagination } from './reatomCursorPagination'
import { reatomIndexPagination } from './reatomIndexPagination'
import type { LLNode } from '../linkedList'
import { reatomLinkedList } from '../linkedList'
import { withPagination } from './withPagination'

test('position and entity types survive the extension', () => {
  const list = reatomLinkedList((item: { id: number }) => item).extend(
    withPagination(
      reatomIndexPagination(10),
      async ({ position }) => ({ items: [{ id: position }], total: 10 }),
      (item) => item.id,
    ),
  )
  expectTypeOf(list.pagination.seek).parameter(0).toEqualTypeOf<number>()
  expectTypeOf(list.pagination.seek).returns.toEqualTypeOf<
    Promise<readonly LLNode<{ id: number }>[]>
  >()
  if (false) {
    // @ts-expect-error Numeric pagination has numeric positions.
    list.pagination.seek('cursor')
    reatomFilter(list, () => true).extend(
      // @ts-expect-error Derived lists do not own structural changes.
      withPagination(
        reatomIndexPagination(),
        async () => ({ items: [{ id: 1 }], total: 1 }),
        (item) => item.id,
      ),
    )
  }
})

test('opaque cursor and ordinary computed resource are preserved', () => {
  type Cursor = { token: string }
  const model = reatomCursorPagination<Cursor>(
    10,
    'cursor',
    (position) => position.token,
  )
  const list = reatomLinkedList((item: { id: number }) => item).extend(
    withPagination(
      model,
      () =>
        computed(async () => ({
          items: [{ id: 1 }],
          before: null,
          after: null,
        })),
      (item) => item.id,
    ),
  )
  expectTypeOf(list.pagination.seek).parameter(0).toEqualTypeOf<Cursor>()
  if (false) {
    // @ts-expect-error Opaque cursor pagination does not accept an index.
    list.pagination.seek(128)
  }
})
