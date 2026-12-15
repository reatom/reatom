import { expect, test } from 'test'

import { withAsyncData } from '../../async/withAsyncData'
import { atom, computed, context } from '../../core'
import { wrap } from '../../methods'
import { noop, sleep } from '../../utils'
import { reatomListVirtual } from '../linkedList'
import { reatomCursorPagination } from './reatomCursorPagination'
import { reatomIndexPagination } from './reatomIndexPagination'

test('index navigation and page button window work without a list', () => {
  const p = reatomIndexPagination({ total: 96, pageSize: 10 })
  expect(p.pages()).toEqual([1, 2, 3, 4, 5])
  expect(p.prev.disabled()).toBe(true)
  p.prev()
  expect(p.index()).toBe(1)
  p.index.set(6)
  expect(p.pages()).toEqual([4, 5, 6, 7, 8])
  expect(p.offset()).toBe(50)
  p.last()
  expect(p.next.disabled()).toBe(true)
  expect(p.pages()).toEqual([6, 7, 8, 9, 10])
  p.next()
  expect(p.index()).toBe(10)
  p.pageSize.set(25)
  expect(p.pageCount()).toBe(4)
  expect(p.index()).toBe(4)
  p.total.set(0)
  expect(p.pages()).toEqual([])
  expect(p.index()).toBe(1)
  expect(p.next.disabled()).toBe(true)
  p.total.set(undefined)
  expect(p.last.disabled()).toBe(true)
  p.next()
  expect(p.index()).toBe(2)
  p.first()
  expect(p.index()).toBe(1)
})

test('index input stays valid on direct writes', () => {
  const p = reatomIndexPagination({ total: 50, pageSize: 10 })
  p.index.set(30)
  expect(p.index()).toBe(5)
  expect(() => p.index.set(0)).toThrow('index')
  expect(() => p.pageSize.set(0)).toThrow('page size')
  expect(() => p.total.set(-1)).toThrow('total')
  expect(p.index()).toBe(5)
})

test('forward-only cursors have local back navigation across falsy tokens', () => {
  const p = reatomCursorPagination<string | number>()
  expect(p.prev.disabled()).toBe(true)
  expect(p.next.disabled()).toBe(true)
  p.setPage({ after: '' })
  p.next()
  expect(p.cursor()).toBe('')
  expect(p.prevCursor()).toBeNull()
  expect(p.next.disabled()).toBe(true)
  p.setPage({ after: 0 })
  expect(p.nextCursor()).toBe(0)
  p.next()
  expect(p.cursor()).toBe(0)
  p.setPage({ after: null })
  p.prev()
  p.prev()
  expect(p.cursor()).toBeNull()
  p.next()
  p.next()
  expect(p.cursor()).toBe(0)
  p.pageSize.set(10)
  expect(p.cursor()).toBeNull()
  expect(p.prev.disabled()).toBe(true)
})

test('server cursors override local history and stay isolated by context', () => {
  const p = reatomCursorPagination({ cursor: 'initial' })
  p.setPage({ before: 'older', after: 'newer' })
  p.next()
  p.setPage({ before: null, after: null })
  p.prev()
  expect(p.cursor()).toBe('newer')
  context.start(() => expect(p.cursor()).toBe('initial'))
  p.goTo('other')
  expect(p.next.disabled()).toBe(true)
  expect(() => p.setPage({ after: 'other' })).toThrow('advance')
  p.reset()
  expect(p.cursor()).toBe('initial')
})

test('virtual pages turn on scroll, never on mount or viewport resize', () => {
  const paging = reatomIndexPagination({ total: 30, pageSize: 10 })
  const rows = computed(() =>
    Array.from({ length: paging.pageSize() }, (_, i) => paging.offset() + i),
  )
  const list = reatomListVirtual(rows, {
    paging,
    itemSize: 10,
    viewportSize: 30,
    overscan: 0,
  })
  expect(list.items()).toEqual([0, 1, 2])
  list.scrollTo(70)
  expect(paging.index()).toBe(2)
  expect(list.items()).toEqual([10, 11, 12])
  list.scrollTo(20)
  list.scrollTo(0)
  expect(paging.index()).toBe(1)
  expect(list.items()).toEqual([7, 8, 9])
  list.viewportSize.set(200)
  expect(list.scrollOffset()).toBe(0)
  expect(paging.index()).toBe(1)
})

test('cursor viewport waits for the replacement page and respects exhaustion', () => {
  const paging = reatomCursorPagination()
  const rows = atom([1, 2, 3])
  const list = reatomListVirtual(rows, {
    paging,
    itemSize: 10,
    viewportSize: 10,
    overscan: 0,
  })
  paging.setPage({ after: 'token' })
  list.scrollTo(20)
  expect(paging.cursor()).toBe('token')
  expect(list.items()).toEqual([3])
  rows.set([4, 5, 6])
  expect(list.items()).toEqual([4])
  paging.setPage({ after: null })
  list.scrollTo(20)
  expect(list.items()).toEqual([6])
  expect(paging.cursor()).toBe('token')
})

test('a resource can expose navigation and virtualize its data directly', async () => {
  const paging = reatomIndexPagination({ pageSize: 3 })
  const requests: number[] = []
  const resource = computed(async () => {
    const start = paging.offset()
    requests.push(start)
    await wrap(sleep(1))
    paging.total.set(6)
    return [start, start + 1, start + 2]
  }, 'resource').extend(
    withAsyncData({ initState: new Array<number>() }),
    (target) => ({
      paging,
      list: reatomListVirtual(target.data, {
        itemSize: 10,
        viewportSize: 10,
        overscan: 0,
        paging,
      }),
    }),
  )
  expect(requests).toEqual([])
  const stop = resource.list.items.subscribe(noop)
  try {
    await wrap(resource())
    expect(resource.list.items()).toEqual([0])
    resource.list.scrollTo(20)
    await wrap(resource())
    expect(resource.list.items()).toEqual([3])
    expect(resource.paging.next.disabled()).toBe(true)
    expect(requests).toEqual([0, 3])
  } finally {
    stop()
  }
})

test('cursor metadata does not retrigger its own query', async () => {
  const paging = reatomCursorPagination()
  const requests: (string | null)[] = []
  const resource = computed(async () => {
    const cursor = paging.cursor()
    requests.push(cursor)
    await wrap(sleep(1))
    paging.setPage({ after: cursor === null ? 'more' : null })
    return cursor
  }, 'cursorResource').extend(withAsyncData())
  const stop = resource.subscribe(noop, noop)
  try {
    await wrap(resource())
    paging.next()
    await wrap(resource())
    expect(resource.data()).toBe('more')
    expect(paging.next.disabled()).toBe(true)
    paging.prev()
    await wrap(resource())
    expect(requests).toEqual([null, 'more', null])
  } finally {
    stop()
  }
})

test('index paging stays bounded for very large totals and isolates contexts', () => {
  const p = reatomIndexPagination({
    index: 4,
    pageSize: 1,
    total: Number.MAX_SAFE_INTEGER,
    windowSize: 4,
  })
  p.last()
  expect(p.pages()).toEqual(
    [0, 1, 2, 3].map((i) => Number.MAX_SAFE_INTEGER - 3 + i),
  )
  context.start(() => expect(p.index()).toBe(4))
  p.reset()
  p.index.set((i) => i + 1)
  expect(p.index()).toBe(5)
})

test('scrolling while a replacement is pending cannot skip a page', () => {
  const paging = reatomIndexPagination({ total: 30, pageSize: 3 })
  const rows = atom([1, 2, 3])
  const list = reatomListVirtual(rows, {
    paging,
    itemSize: 10,
    viewportSize: 10,
  })
  list.scrollTo(20)
  list.scrollTo(10)
  list.scrollTo(20)
  expect(paging.index()).toBe(2)
  rows.set([4, 5, 6])
  expect(list.scrollOffset()).toBe(0)
  list.scrollTo(20)
  expect(paging.index()).toBe(3)
})
