import { describe, expect, test, vi } from 'test'

import { withAsyncData } from '../../async/withAsyncData'
import { computed, context } from '../../core'
import { wrap } from '../../methods'
import { noop, sleep } from '../../utils'
import { abortVar } from '../../methods/abortVar'
import type { PaginationPage, PaginationRequest } from './pagination'
import { reatomCursorPagination } from './reatomCursorPagination'
import { reatomIndexPagination } from './reatomIndexPagination'
import { reatomLinkedList } from '../linkedList'
import { withPagination } from './withPagination'

type Item = { id: number; text?: string }
const record = (id: number): Item => ({ id })
const deferred = <T>() => {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}
const paginated = (
  fetch: (
    request: PaginationRequest<number>,
  ) => Promise<PaginationPage<Item, number>>,
) =>
  reatomLinkedList((item: Item) => item, 'records').extend(
    withPagination(reatomIndexPagination(2), fetch, (item) => item.id),
  )

describe('withPagination', () => {
  test('opens index 128 directly, prepends/appends, and reuses resident pages', async () => {
    const fetch = vi.fn(async ({ position }: PaginationRequest<number>) => ({
      items: [record(position * 2), record(position * 2 + 1)],
      total: 1000,
    }))
    const list = paginated(fetch)
    const nodes = await wrap(list.pagination.seek(128))
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(list.array().map((item) => item.id)).toEqual([256, 257])
    await wrap(list.pagination.before())
    await wrap(list.pagination.after())
    expect(list.array().map((item) => item.id)).toEqual([
      254, 255, 256, 257, 258, 259,
    ])
    expect(await wrap(list.pagination.seek(128))).toBe(nodes)
    expect(list.array()[2]).toBe(nodes[0])
    expect(fetch).toHaveBeenCalledTimes(3)
    expect(list.pagination().before).toBe(126)
    expect(list.pagination().after).toBe(130)
  })

  test.each(['before-first', 'after-first'])(
    'parallel edges preserve the opposite frontier: %s',
    async (order) => {
      const before = deferred<PaginationPage<Item, number>>()
      const after = deferred<PaginationPage<Item, number>>()
      const list = paginated(async ({ position }) => {
        if (position === 127) return await before.promise
        if (position === 129) return await after.promise
        return { items: [record(128)], before: 127, after: 129 }
      })
      await wrap(list.pagination.seek(128))
      const left = list.pagination.before()
      const right = list.pagination.after()
      const finishBefore = async () => {
        before.resolve({ items: [record(127)], before: 126, after: 128 })
        await wrap(left)
      }
      const finishAfter = async () => {
        after.resolve({ items: [record(129)], before: 128, after: 130 })
        await wrap(right)
      }
      if (order === 'before-first') {
        await wrap(finishBefore())
        await wrap(finishAfter())
      } else {
        await wrap(finishAfter())
        await wrap(finishBefore())
      }
      expect(list.pagination()).toMatchObject({ before: 126, after: 130 })
      expect(list.array().map((item) => item.id)).toEqual([127, 128, 129])
    },
  )

  test('overlap and duplicate keys preserve canonical nodes and promise source objects', async () => {
    const shared = record(2)
    const list = paginated(async ({ position }) =>
      position === 2
        ? { items: [shared, record(3)], before: 1, after: 3 }
        : { items: [record(1), record(2), record(2)], before: null, after: 2 },
    )
    await wrap(list.pagination.seek(2))
    const node = list.array()[0]
    const incoming = await wrap(list.pagination.before())
    expect(list.array().map((item) => item.id)).toEqual([1, 2, 3])
    expect(incoming[1]).toBe(node)
    expect(incoming[2]).toBe(node)
    expect(Object.getOwnPropertySymbols(shared)).toHaveLength(0)
  })

  test('duplicate-only pages advance and incompatible overlap rolls back before mutation', async () => {
    const list = paginated(async ({ position }) =>
      position === 2
        ? { items: [record(2), record(3)], before: 1, after: 3 }
        : position === 1
          ? { items: [record(2)], before: null, after: 2 }
          : { items: [record(4), record(3)], before: 2, after: null },
    )
    await wrap(list.pagination.seek(2))
    await wrap(list.pagination.before())
    expect(list.array().map((item) => item.id)).toEqual([2, 3])
    await wrap(expect(list.pagination.after()).rejects.toThrow('overlap'))
    expect(list.array().map((item) => item.id)).toEqual([2, 3])
    expect(list.pagination().after).toBe(3)
  })

  test('deduplicates an active edge request', async () => {
    const result = deferred<PaginationPage<Item, number>>()
    const fetch = vi.fn(async ({ position }: PaginationRequest<number>) =>
      position === 2
        ? { items: [record(2)], before: 1, after: 3 }
        : await result.promise,
    )
    const list = paginated(fetch)
    await wrap(list.pagination.seek(2))
    const first = list.pagination.after()
    const second = list.pagination.after()
    result.resolve({ items: [record(3)], before: 2, after: null })
    expect(await wrap(first)).toBe(await wrap(second))
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  test('new seek rejects stale data even when the source ignores abort', async () => {
    const old = deferred<PaginationPage<Item, number>>()
    const list = paginated(async ({ position }) =>
      position === 128
        ? await old.promise
        : { items: [record(position)], before: null, after: null },
    )
    const pending = list.pagination.seek(128).catch((error) => error)
    await wrap(list.pagination.seek(512))
    old.resolve({ items: [record(128)], before: 127, after: 129 })
    await wrap(pending)
    expect(list.array().map((item) => item.id)).toEqual([512])
    expect(list.pagination.seek.error()).toBeUndefined()
  })

  test('resident seek cancels a pending nonresident activation without replacing nodes', async () => {
    const distant = deferred<PaginationPage<Item, number>>()
    const list = paginated(async ({ position }) =>
      position === 2
        ? { items: [record(2)], before: 1, after: 3 }
        : await distant.promise,
    )
    const current = await wrap(list.pagination.seek(2))
    const pending = list.pagination.seek(512).catch((error) => error)
    expect(await wrap(list.pagination.seek(2))).toBe(current)
    distant.resolve({ items: [record(512)], before: null, after: null })
    await wrap(pending)
    expect(list.array()[0]).toBe(current[0])
    expect(list.pagination().position).toBe(2)
  })

  test.each(['reset', 'external-clear'])(
    'invalidates late work after %s',
    async (mode) => {
      const old = deferred<PaginationPage<Item, number>>()
      const list = paginated(async ({ position }) =>
        position === 2
          ? { items: [record(2)], before: 1, after: 3 }
          : await old.promise,
      )
      await wrap(list.pagination.seek(2))
      const pending = list.pagination.after().catch((error) => error)
      if (mode === 'reset') list.pagination.reset()
      else list.clear()
      old.resolve({ items: [record(3)], before: 2, after: null })
      await wrap(pending)
      expect(list.array()).toEqual([])
      expect(list.pagination.after.error()).toBeUndefined()
    },
  )

  test('retries the failed frontier without destroying loaded data', async () => {
    let failure = true
    const list = paginated(async ({ position }) => {
      if (position === 3 && failure) throw new Error('offline')
      return {
        items: [record(position)],
        before: position - 1,
        after: position + 1,
      }
    })
    const nodes = await wrap(list.pagination.seek(2))
    await wrap(expect(list.pagination.after()).rejects.toThrow('offline'))
    expect(list.array()[0]).toBe(nodes[0])
    expect(list.pagination().after).toBe(3)
    failure = false
    await wrap(list.pagination.after.retry())
    expect(list.array().map((item) => item.id)).toEqual([2, 3])
    expect(list.pagination.after.error()).toBeUndefined()
  })

  test('accepts an ordinary async resource factory', async () => {
    const list = reatomLinkedList((item: Item) => item, 'records').extend(
      withPagination(
        reatomIndexPagination(2),
        ({ position }) =>
          computed(
            async () => ({ items: [record(position)], total: 2 }),
            'page',
          ).extend(withAsyncData()),
        (item) => item.id,
      ),
    )
    await wrap(list.pagination.seek(1))
    expect(list.array()[0]?.id).toBe(1)
  })

  test('isolates raw objects, indexes and resident pages across contexts', async () => {
    const shared = record(1)
    const fetch = vi.fn(async () => ({ items: [shared], total: 1 }))
    const list = paginated(fetch)
    let first!: unknown
    await wrap(
      context.start(async () => {
        first = (await wrap(list.pagination.seek(1)))[0]
      }),
    )
    await wrap(
      context.start(async () => {
        const second = (await wrap(list.pagination.seek(1)))[0]
        expect(second === first).toBe(false)
      }),
    )
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  test('page size change invalidates pending work and forces a new seek', async () => {
    const pending = deferred<PaginationPage<Item, number>>()
    const model = reatomIndexPagination(2)
    const list = reatomLinkedList((item: Item) => item, 'records').extend(
      withPagination(
        model,
        async () => await pending.promise,
        (item) => item.id,
      ),
    )
    const first = list.pagination.seek(1).catch((error) => error)
    model.pageSize.set(4)
    pending.resolve({ items: [record(1)], total: 1 })
    await wrap(first)
    expect(list.array()).toEqual([])
    expect(list.pagination().initialized).toBe(false)
  })

  test('a settled query is not fetched again when command pending is observed', async () => {
    const fetch = vi.fn(async () => ({ items: [record(1)], total: 1 }))
    const list = paginated(fetch)
    await wrap(list.pagination.seek(1))
    expect(list.pagination.seek.pending()).toBe(0)
    await wrap(sleep(0))
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  test('cancelling one consumer preserves a shared flight for the other', async () => {
    const result = deferred<PaginationPage<Item, number>>()
    const fetch = vi.fn(async ({ position }: PaginationRequest<number>) =>
      position === 2
        ? { items: [record(2)], before: 1, after: 3 }
        : await result.promise,
    )
    const list = paginated(fetch)
    await wrap(list.pagination.seek(2))
    const first = abortVar.createAndRun(() => list.pagination.after())
    const ignored = first.catch(noop)
    const second = abortVar.createAndRun(() => list.pagination.after())
    first.controller.abort('first view closed')
    result.resolve({ items: [record(3)], before: 2, after: null })
    expect((await wrap(second))[0]?.id).toBe(3)
    await wrap(ignored)
    expect(list.array().map((item) => item.id)).toEqual([2, 3])
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  test('only the final consumer aborts the shared transport', async () => {
    const page = deferred<PaginationPage<Item, number>>()
    let signal!: AbortSignal
    const list = paginated(() => {
      signal = abortVar.require().signal
      return page.promise
    })
    const first = abortVar.createAndRun(() => list.pagination.seek(2))
    const second = abortVar.createAndRun(() => list.pagination.seek(2))
    const settled = Promise.allSettled([first, second])
    first.controller.abort('first')
    expect(signal.aborted).toBe(false)
    second.controller.abort('last')
    expect(signal.aborted).toBe(true)
    page.resolve({ items: [record(2)], total: 4 })
    await wrap(settled)
    expect(list.array()).toEqual([])
  })

  test('a new consumer immediately replaces a flight abandoned by its last waiter', async () => {
    const result = deferred<PaginationPage<Item, number>>()
    const fetch = vi.fn(async ({ position }: PaginationRequest<number>) =>
      position === 2
        ? { items: [record(2)], before: 1, after: 3 }
        : await result.promise,
    )
    const list = paginated(fetch)
    await wrap(list.pagination.seek(2))
    const first = abortVar.createAndRun(() => list.pagination.after())
    const ignored = first.catch(noop)
    first.controller.abort('consumer closed')
    const replacement = list.pagination.after()
    result.resolve({ items: [record(3)], before: 2, after: null })
    expect((await wrap(replacement))[0]?.id).toBe(3)
    await wrap(ignored)
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  test('public metadata invalidates reactively on external clear and page-size changes', async () => {
    const model = reatomIndexPagination(2)
    const list = reatomLinkedList((item: Item) => item, 'records').extend(
      withPagination(
        model,
        async () => ({ items: [record(2)], before: 1, after: 3 }),
        (item) => item.id,
      ),
    )
    const observed: boolean[] = []
    const stop = list.pagination.subscribe((state) =>
      observed.push(state.initialized),
    )
    await wrap(list.pagination.seek(2))
    expect(list.pagination().initialized).toBe(true)
    list.clear()
    expect(list.pagination()).toMatchObject({
      initialized: false,
      before: null,
      after: null,
    })
    await wrap(sleep(0))
    expect(observed.at(-1)).toBe(false)
    await wrap(list.pagination.seek(2))
    model.pageSize.set(4)
    expect(list.pagination().initialized).toBe(false)
    stop()
  })

  test('edges during a nonresident seek cannot pollute the new range error state', async () => {
    const distant = deferred<PaginationPage<Item, number>>()
    const old = deferred<PaginationPage<Item, number>>()
    old.promise.catch(noop)
    const fetch = vi.fn(async ({ position }: PaginationRequest<number>) =>
      position === 2
        ? { items: [record(2)], before: 1, after: 3 }
        : position === 512
          ? await distant.promise
          : await old.promise,
    )
    const list = paginated(fetch)
    await wrap(list.pagination.seek(2))
    const pending = list.pagination.seek(512)
    const edge = list.pagination.after().catch(noop)
    distant.resolve({ items: [record(512)], before: 511, after: 513 })
    await wrap(pending)
    old.reject(new Error('previous frontier 503'))
    await wrap(edge)
    expect(list.pagination.after.error()).toBeUndefined()
    expect(list.pagination().after).toBe(513)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  test('a new range clears previously rejected edge errors', async () => {
    const list = paginated(async ({ position }) => {
      if (position === 3) throw new Error('old frontier')
      return {
        items: [record(position)],
        before: position - 1,
        after: position + 1,
      }
    })
    await wrap(list.pagination.seek(2))
    await wrap(list.pagination.after().catch(noop))
    expect(list.pagination.after.error()?.message).toBe('old frontier')
    await wrap(list.pagination.seek(512))
    expect(list.pagination.after.error()).toBeUndefined()
  })
})

describe('pagination models', () => {
  test('requires explicit cursor continuation, allowing empty pages and falsy positions', async () => {
    const list = reatomLinkedList((item: Item) => item, 'cursors').extend(
      withPagination(
        reatomCursorPagination<string | number>(2),
        async ({ position }) =>
          position === ''
            ? { items: [], before: null, after: 0 }
            : { items: [record(1)], before: '', after: null },
        (item) => item.id,
      ),
    )
    await wrap(list.pagination.seek(''))
    expect(list.pagination().after).toBe(0)
    await wrap(list.pagination.after())
    expect(list.array()[0]?.id).toBe(1)
    expect(list.pagination().after).toBeNull()
  })

  test('rejects a nonadvancing cursor and keeps the frontier for retry', async () => {
    const list = reatomLinkedList((item: Item) => item, 'cursors').extend(
      withPagination(
        reatomCursorPagination<string>(2),
        async (): Promise<PaginationPage<Item, string>> => ({
          items: [],
          before: null,
          after: 'next',
        }),
        (item) => item.id,
      ),
    )
    await wrap(list.pagination.seek('start'))
    await wrap(
      expect(list.pagination.after()).rejects.toThrow('did not advance'),
    )
    expect(list.pagination().after).toBe('next')
  })

  test('validates invalid index and page-size values before fetching', async () => {
    expect(() => reatomIndexPagination(0)).toThrow('page size')
    const fetch = vi.fn(async () => ({ items: [], total: 0 }))
    const list = paginated(fetch)
    await wrap(expect(list.pagination.seek(-1)).rejects.toThrow('index'))
    expect(fetch).toHaveBeenCalledTimes(0)
  })
})
