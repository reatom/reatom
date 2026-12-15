import { expect, test, vi } from 'test'

import { atom, computed } from '../../core'
import { wrap } from '../../methods'
import { abortVar } from '../../methods/abortVar'
import { noop, sleep } from '../../utils'
import {
  reatomLinkedList,
  reatomListFilter,
  reatomListView,
} from '../linkedList'
import type { PaginationPage } from './pagination'
import { reatomCursorPagination } from './reatomCursorPagination'
import { reatomIndexPagination } from './reatomIndexPagination'
import { withListLoading } from './withListLoading'
import { withPagination } from './withPagination'

test('unchanged empty/filtered windows have a bounded demand and explicit continuation', async () => {
  const fetch = vi.fn(
    async ({
      position,
    }: {
      position: number
    }): Promise<PaginationPage<{ id: number }, number>> => ({
      items: [],
      before: null,
      after: position + 1,
    }),
  )
  const list = reatomLinkedList((item: { id: number }) => item, 'list').extend(
    withPagination(reatomCursorPagination<number>(2), fetch, (item) => item.id),
  )
  await wrap(list.pagination.seek(128))
  const view = reatomListView(list, {
    offset: atom(0, 'offset'),
    limit: atom(2, 'limit'),
  }).extend(withListLoading(list.pagination, { maxPages: 2 }))
  const stop = view.loading.start()
  await wrap(sleep(5))
  expect(fetch).toHaveBeenCalledTimes(3)
  expect(view.loading.paused()).toBe(true)
  view.loading.continue()
  await wrap(sleep(5))
  expect(fetch).toHaveBeenCalledTimes(5)
  stop()
  await wrap(sleep(5))
  expect(fetch).toHaveBeenCalledTimes(5)
})

test('prefetch waits for the network without aborting on pending notifications', async () => {
  const fetch = vi.fn(async ({ position }: { position: number }) => {
    await wrap(sleep(2))
    return {
      items: Array.from({ length: 2 }, (_, index) => ({
        id: position * 2 + index,
      })),
      total: 1000,
    }
  })
  const list = reatomLinkedList((item: { id: number }) => item, 'list').extend(
    withPagination(reatomIndexPagination(2), fetch, (item) => item.id),
  )
  await wrap(list.pagination.seek(128))
  const view = reatomListView(list, {
    offset: atom(0, 'offset'),
    limit: atom(2, 'limit'),
  }).extend(withListLoading(list.pagination, { prefetch: 0, maxPages: 2 }))
  const stop = view.loading.start()
  await wrap(sleep(15))
  expect(list.array().map((item) => item.id)).toEqual([256, 257, 258, 259])
  expect(list.pagination.after.error()).toBeUndefined()
  expect(fetch).toHaveBeenCalledTimes(2)
  stop()
})

test('start is reference-counted and final disconnect blocks delayed commit', async () => {
  let finish!: (page: { items: { id: number }[]; total: number }) => void
  const fetch = vi.fn(async ({ position }: { position: number }) =>
    position === 128
      ? { items: [{ id: 128 }], total: 1000 }
      : await new Promise<{ items: { id: number }[]; total: number }>(
          (resolve) => {
            finish = resolve
          },
        ),
  )
  const list = reatomLinkedList((item: { id: number }) => item, 'list').extend(
    withPagination(reatomIndexPagination(1), fetch, (item) => item.id),
  )
  await wrap(list.pagination.seek(128))
  const view = reatomListView(list, {
    offset: atom(0, 'offset'),
    limit: atom(1, 'limit'),
  }).extend(withListLoading(list.pagination))
  const first = view.loading.start()
  const second = view.loading.start()
  await wrap(sleep(0))
  expect(fetch).toHaveBeenCalledTimes(2)
  first()
  expect(list.pagination.after.pending()).toBe(1)
  second()
  finish({ items: [{ id: 129 }], total: 1000 })
  await wrap(sleep(5))
  expect(list.array().map((item) => item.id)).toEqual([128])
})

test('explicit directional demand skips filtered pages and stops at the real end', async () => {
  const fetch = vi.fn(async ({ position }: { position: number }) => ({
    items: [{ id: position }],
    before: null,
    after: position < 131 ? position + 1 : null,
  }))
  const list = reatomLinkedList((item: { id: number }) => item, 'list').extend(
    withPagination(reatomCursorPagination<number>(1), fetch, (item) => item.id),
  )
  await wrap(list.pagination.seek(128))
  const filtered = reatomListFilter(list, (item) => item.id === 131)
  const view = reatomListView(filtered, {
    offset: atom(0, 'offset'),
    limit: atom(2, 'limit'),
  }).extend(withListLoading(list.pagination, { maxPages: 4 }))
  await wrap(view.loading.after())
  expect(view.items().map((item) => item.id)).toEqual([131])
  expect(view.loading.paused()).toBe(false)
  expect(fetch).toHaveBeenCalledTimes(4)
})

test('new navigation starts a fresh edge demand without sharing data-row types', async () => {
  const list = reatomLinkedList((item: { id: number }) => item, 'list').extend(
    withPagination(
      reatomIndexPagination(10),
      async ({ position }) => ({
        items: Array.from({ length: 10 }, (_, index) => ({
          id: position * 10 + index,
        })),
        total: 1000,
      }),
      (item) => item.id,
    ),
  )
  await wrap(list.pagination.seek(5))
  const rows = computed(
    () => list.array().map((item) => ({ label: String(item.id) })),
    'rows',
  )
  const offset = atom(0, 'offset')
  const view = reatomListView(rows, { offset, limit: atom(2, 'limit') }).extend(
    withListLoading(list.pagination, { prefetch: 0, maxPages: 1 }),
  )
  const stop = view.loading.start()
  offset.set(8)
  await wrap(sleep(5))
  expect(list.pagination().after).toBe(7)
  offset.set(9)
  await wrap(sleep(0))
  offset.set(0)
  await wrap(sleep(5))
  // One initial head prefetch and one demand caused by returning to the head.
  expect(list.pagination().before).toBe(2)
  stop()
})

test('a short terminal page can load its available before side without a scroll event', async () => {
  const fetch = vi.fn(async ({ position }: { position: number }) => ({
    items: [{ id: position }],
    before: position > 126 ? position - 1 : null,
    after: null,
  }))
  const list = reatomLinkedList((item: { id: number }) => item, 'list').extend(
    withPagination(reatomCursorPagination<number>(1), fetch, (item) => item.id),
  )
  await wrap(list.pagination.seek(128))
  const view = reatomListView(list, {
    offset: atom(0, 'offset'),
    limit: atom(20, 'limit'),
  }).extend(withListLoading(list.pagination))
  const stop = view.loading.start()
  await wrap(sleep(5))
  expect(list.array().map((item) => item.id)).toEqual([126, 127, 128])
  stop()
})

test('aborting the owner releases start ownership and allows a fresh connection', async () => {
  let finish!: (page: { items: { id: number }[]; total: number }) => void
  let leave!: () => void
  const ownerDone = new Promise<void>((resolve) => {
    leave = resolve
  })
  const fetch = vi.fn(async ({ position }: { position: number }) =>
    position === 128
      ? { items: [{ id: 128 }], total: 1000 }
      : await new Promise<{ items: { id: number }[]; total: number }>(
          (resolve) => {
            finish = resolve
          },
        ),
  )
  const list = reatomLinkedList((item: { id: number }) => item, 'list').extend(
    withPagination(reatomIndexPagination(1), fetch, (item) => item.id),
  )
  await wrap(list.pagination.seek(128))
  const view = reatomListView(list, {
    offset: atom(0, 'offset'),
    limit: atom(1, 'limit'),
  }).extend(withListLoading(list.pagination))
  const owner = abortVar.createAndRun(async () => {
    view.loading.start()
    await wrap(ownerDone)
  })
  const stopped = owner.catch(noop)
  await wrap(sleep(0))
  owner.controller.abort('route left')
  leave()
  finish({ items: [{ id: 129 }], total: 1000 })
  await wrap(stopped)
  await wrap(sleep(0))
  expect(list.array().map((item) => item.id)).toEqual([128])
  const stop = view.loading.start()
  await wrap(sleep(0))
  expect(fetch).toHaveBeenCalledTimes(3)
  stop()
})

test('aborting the first start owner preserves the second connection and future demand', async () => {
  let leave!: () => void
  const done = new Promise<void>((resolve) => {
    leave = resolve
  })
  const fetch = vi.fn(async ({ position }: { position: number }) => ({
    items: [{ id: position }],
    total: 1000,
  }))
  const list = reatomLinkedList((item: { id: number }) => item, 'list').extend(
    withPagination(reatomIndexPagination(1), fetch, (item) => item.id),
  )
  await wrap(list.pagination.seek(3))
  const offset = atom(0, 'offset')
  const view = reatomListView(list, { offset, limit: atom(1, 'limit') }).extend(
    withListLoading(list.pagination, { prefetch: 0 }),
  )
  const open = () =>
    abortVar.createAndRun(async () => {
      view.loading.start()
      await wrap(done)
    })
  const first = open()
  const ignored = first.catch(noop)
  const second = open()
  const stopped = second.catch(noop)
  await wrap(sleep(5))
  expect(list.array().map((item) => item.id)).toEqual([3, 4])
  first.controller.abort('first owner closed')
  offset.set(1)
  await wrap(sleep(5))
  expect(list.array().map((item) => item.id)).toEqual([3, 4, 5])
  second.controller.abort('second owner closed')
  leave()
  await wrap(ignored)
  await wrap(stopped)
})

test('Continue preserves an explicit backwards demand after automatic forwards prefetch', async () => {
  const fetch = vi.fn(async ({ position }: { position: number }) => ({
    items: [{ id: position }],
    before: position - 1,
    after: position + 1,
  }))
  const list = reatomLinkedList((item: { id: number }) => item, 'list').extend(
    withPagination(reatomCursorPagination<number>(1), fetch, (item) => item.id),
  )
  await wrap(list.pagination.seek(10))
  const filtered = reatomListFilter(
    list,
    (item) => item.id === 10 || item.id === 7,
  )
  const view = reatomListView(filtered, {
    offset: atom(0, 'offset'),
    limit: atom(2, 'limit'),
  }).extend(withListLoading(list.pagination, { prefetch: 0, maxPages: 1 }))
  const stop = view.loading.start()
  await wrap(sleep(5))
  expect(fetch.mock.calls.map(([request]) => request.position)).toEqual([
    10, 11,
  ])
  await wrap(view.loading.before())
  expect(view.loading.paused()).toBe(true)
  view.loading.continue()
  await wrap(sleep(5))
  expect(fetch.mock.calls.map(([request]) => request.position)).toEqual([
    10, 11, 9, 8,
  ])
  view.loading.continue()
  await wrap(sleep(5))
  expect(view.items().map((item) => item.id)).toEqual([7, 10])
  stop()
})
