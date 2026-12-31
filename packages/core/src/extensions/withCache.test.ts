import { expect, expectTypeOf, subscribe, test, vi } from 'test'

import { withAsync } from '../async/withAsync'
import { withAsyncData } from '../async/withAsyncData'
import {
  action,
  atom,
  computed,
  context,
  notify,
  top,
  withActionMiddleware,
} from '../core'
import { abortVar, schedule, wrap } from '../methods'
import { createMemStorage, type PersistRecord, reatomPersist } from '../persist'
import {
  type AbstractRender,
  reatomAbstractRender,
} from '../reatomAbstractRender'
import { withSearchParams } from '../routing'
import {
  type Fn,
  noop,
  type Rec,
  sleep,
  toAbortError,
  withResolvers,
} from '../utils'
import { urlAtom } from '../web'
import { withCache, type WithCacheOptions } from './withCache'

test('withCache', async () => {
  const name = 'withCache.basic'
  const fetchData = action(
    async ({ a, b: _b }: { a: number; b: number }) => a,
    `${name}.fetch`,
  ).extend(withAsyncData({ initState: 0 }), withCache())

  await wrap(fetchData({ a: 400, b: 0 }))

  const promise1 = fetchData({ a: 123, b: 0 })
  expect(fetchData.pending()).toBe(1)
  expect(fetchData.ready()).toBe(false)
  expect(fetchData.data()).toBe(400)

  expect(await wrap(promise1)).toBe(123)
  expect(fetchData.pending()).toBe(0)
  expect(fetchData.ready()).toBe(true)
  expect(fetchData.data()).toBe(123)

  fetchData({ a: 400, b: 0 }).catch(noop)
  expect(fetchData.pending()).toBe(0)
  expect(fetchData.ready()).toBe(true)
  expect(fetchData.data()).toBe(400)

  fetchData({ b: 0, a: 123 })
  expect(fetchData.pending()).toBe(0)
  expect(fetchData.ready()).toBe(true)
  expect(fetchData.data()).toBe(123)
})

test('a call that joins a running request does not stay in `pending`', async () => {
  const request = vi.fn(async (page: number) => page)
  const load = action(request, 'withCache.joinedPending.load').extend(
    withAsyncData(),
    withCache({ ignoreAbort: true }),
  )

  // two components ask for the same page, and a prefetch asks for the next one
  const calls = [load(1), load(1), load(2)]
  expect(request).toHaveBeenCalledTimes(2)
  expect(load.pending()).toBe(2)

  await wrap(Promise.allSettled(calls))
  expect(load.pending()).toBe(0)
  expect(load.ready()).toBe(true)
})

test('status is fulfilled when a user returns to a cached page during a prefetch', async () => {
  const loadPage = action(async (page: number) => {
    await wrap(sleep())
    return page
  }, 'withCache.returnToCached.loadPage').extend(
    withAsyncData({ status: true }),
    withCache(),
  )
  loadPage.status.subscribe()
  await wrap(loadPage(0))

  loadPage(1).catch(noop)
  notify()
  expect(loadPage.status().isPending).toBe(true)

  // both calls are in one batch, and only the last one is cached
  loadPage(2).catch(noop)
  await wrap(loadPage(0))
  await wrap(sleep())

  expect(loadPage.pending()).toBe(0)
  expect(loadPage.status()).toMatchObject({
    isPending: false,
    isFulfilled: true,
    data: 0,
  })
})

test('status is fulfilled by a first answer from a restored cache', async () => {
  const name = 'withCache.restoredStatus'
  const storage = createMemStorage({ name, subscribe: false })
  const request = vi.fn(async () => 'Ann')
  const loadProfile = action(request, `${name}.loadProfile`).extend(
    withAsyncData({ status: true }),
    withCache({ swr: false, withPersist: reatomPersist(storage) }),
  )

  const snapshot = await wrap(
    context.start(async () => {
      await wrap(loadProfile())
      await wrap(sleep())
      return storage.snapshotAtom()
    }),
  )

  await wrap(
    context.start(async () => {
      storage.snapshotAtom.set(snapshot)
      loadProfile.status.subscribe()
      await wrap(loadProfile())

      expect(request).toHaveBeenCalledTimes(1)
      expect(loadProfile.status()).toMatchObject({
        isPending: false,
        isFulfilled: true,
        isSettled: true,
        data: 'Ann',
      })
    }),
  )
})

test('status is fulfilled by a cached page while the first page still loads', async () => {
  const loadPage = action(async (page: number) => {
    await wrap(sleep())
    return page
  }, 'withCache.cachedDuringFirst.loadPage').extend(
    withAsyncData({ status: true }),
    withCache(),
  )
  loadPage.cacheAtom.setWithParams([0], 0)
  loadPage.status.subscribe()

  loadPage(1).catch(noop)
  notify()
  await wrap(loadPage(0))
  await wrap(sleep())

  expect(loadPage.status()).toMatchObject({
    isPending: false,
    isFulfilled: true,
    data: 0,
  })
})

test('two calls for a cached page do not show a loading state', async () => {
  const loadPage = action(
    async (page: number) => page,
    'withCache.cachedTwice.loadPage',
  ).extend(withAsyncData({ status: true }), withCache())
  await wrap(loadPage(0))
  const track = subscribe(loadPage.status)

  loadPage(0).catch(noop)
  await wrap(loadPage(0))
  await wrap(sleep())

  expect(track.mock.calls.some(([status]) => status.isPending)).toBe(false)
  expect(loadPage.status().isFulfilled).toBe(true)
})

test('status is not the first pending after a cached answer in the same tick', async () => {
  const loadPage = action(async (page: number) => {
    await wrap(sleep())
    return page
  }, 'withCache.notFirstPending.loadPage').extend(
    withAsyncData({ status: true }),
    withCache(),
  )
  loadPage.cacheAtom.setWithParams([1], 1)

  loadPage(1).catch(noop)
  const promise = loadPage(0)
  expect(loadPage.status()).toMatchObject({
    isPending: true,
    isFirstPending: false,
    isEverSettled: true,
    data: 1,
  })
  await wrap(promise)
})

test('status shows a cached answer after a reset during pending', async () => {
  const loadPage = action(async (page: number) => {
    await wrap(sleep())
    return page
  }, 'withCache.cachedAfterReset.loadPage').extend(
    withAsyncData({ status: true }),
    withCache(),
  )
  loadPage.cacheAtom.setWithParams([1], 1)

  loadPage(0).catch(noop)
  loadPage.status.reset()
  await wrap(loadPage(1))
  await wrap(sleep())
  expect(loadPage.status()).toMatchObject({
    isPending: false,
    isFulfilled: true,
    data: 1,
  })
})

test('status shows the data of a call that ends after a reset', async () => {
  const load = action(async () => {
    await wrap(sleep())
    return 'data'
  }, 'withCache.dataAfterReset.load').extend(withAsyncData({ status: true }))
  load.status.subscribe()

  const promise = load()
  load.status.reset()
  await wrap(promise)
  await wrap(sleep())
  expect(load.data()).toBe('data')
  // only the flags are reset
  expect(load.status()).toMatchObject({ isEverPending: false, data: 'data' })
})

test('a late refresh does not replace the data of another page', async () => {
  let endRefresh!: (value: string) => void
  let refreshing = false
  // the request does not know about the abort
  const loadPage = action(
    (page: string) =>
      refreshing && page === 'A'
        ? new Promise<string>((resolve) => (endRefresh = resolve))
        : Promise.resolve(page),
    'withCache.lateRefresh.loadPage',
  ).extend(withAsyncData(), withCache({ swr: true }))

  await wrap(loadPage('A'))
  refreshing = true
  loadPage('A').catch(noop)
  await wrap(loadPage('B'))
  expect(loadPage.data()).toBe('B')

  endRefresh('A, but newer')
  await wrap(sleep())
  expect(loadPage.data()).toBe('B')
})

test('data arrives when two components load it at once', async () => {
  const loadProfile = action(async () => {
    await wrap(sleep())
    return 'profile'
  }, 'withCache.together.loadProfile').extend(
    withAsyncData({ status: true }),
    withCache(),
  )
  const track = subscribe(loadProfile.status)

  loadProfile().catch(noop)
  await wrap(loadProfile())

  expect(loadProfile.data()).toBe('profile')
  expect(loadProfile.pending()).toBe(0)
  expect(loadProfile.status()).toMatchObject({
    isPending: false,
    isFulfilled: true,
    data: 'profile',
  })
  expect(track.mock.calls.some(([status]) => status.isPending)).toBe(true)
})

test('an error arrives when two components load the same data at once', async () => {
  const loadProfile = action(async () => {
    await wrap(sleep())
    throw new Error('offline')
  }, 'withCache.togetherFails.loadProfile').extend(
    withAsyncData({ status: true }),
    withCache(),
  )
  loadProfile.status.subscribe()

  loadProfile().catch(noop)
  await wrap(loadProfile().catch(noop))

  expect(loadProfile.error()?.message).toBe('offline')
  expect(loadProfile.status().isRejected).toBe(true)
})

test('a page that is opened again while it loads gets its data', async () => {
  const loadPage = action(async (page: number) => {
    await wrap(sleep())
    return page
  }, 'withCache.openAgain.loadPage').extend(
    withAsyncData(),
    withCache({ ignoreAbort: true }),
  )

  loadPage(1).catch(noop)
  loadPage(2).catch(noop)
  await wrap(loadPage(1))

  expect(loadPage.data()).toBe(1)
  expect(loadPage.pending()).toBe(0)
})

test('a retry of a computed that still loads gets its data', async () => {
  const profile = computed(async () => {
    await wrap(sleep())
    return 'profile'
  }, 'withCache.retryLoading.profile').extend(withAsyncData(), withCache())

  profile().catch(noop)
  await wrap(profile.retry())

  expect(profile.data()).toBe('profile')
})

test('pages that are loaded and prefetched twice at once leave no loading state', async () => {
  const loadPage = action(async (page: number) => {
    await wrap(sleep())
    return page
  }, 'withCache.prefetchTwice.loadPage').extend(
    withAsyncData({ status: true }),
    withCache({ swr: true }),
  )
  loadPage.status.subscribe()
  await wrap(loadPage(1))

  await wrap(
    Promise.allSettled([loadPage(1), loadPage(2), loadPage(1), loadPage(2)]),
  )
  await wrap(sleep())

  expect(loadPage.data()).toBe(2)
  expect(loadPage.pending()).toBe(0)
  expect(loadPage.status()).toMatchObject({
    isPending: false,
    isFulfilled: true,
  })
})

for (const resetError of ['onCall', 'onFulfill'] as const) {
  test(`a cached page is fulfilled after another page failed twice (resetError: ${resetError})`, async () => {
    const loadPage = action(async (page: number) => {
      await wrap(sleep())
      if (page === 1) throw new Error('page 1')
      return page
    }, `withCache.failedTwice.${resetError}.loadPage`).extend(
      withAsyncData({ status: true, resetError }),
      withCache({ ignoreAbort: true }),
    )
    loadPage.status.subscribe()
    await wrap(loadPage(0))

    await wrap(Promise.allSettled([loadPage(1), loadPage(2), loadPage(1)]))
    await wrap(sleep())
    expect(loadPage.status().isRejected).toBe(true)

    await wrap(loadPage(0))
    expect(loadPage.error()).toBeUndefined()
    expect(loadPage.status()).toMatchObject({
      isFulfilled: true,
      isRejected: false,
      data: 0,
    })
  })
}

test('two refreshes of loaded data at once bring the new data', async () => {
  let version = 0
  const loadInbox = action(async () => {
    const result = ++version
    await wrap(sleep())
    return result
  }, 'withCache.refreshTwice.loadInbox').extend(
    withAsyncData({ status: true }),
    withCache(),
  )
  await wrap(loadInbox())
  const track = subscribe(loadInbox.status)

  // the window gets the focus, and a timer ends
  loadInbox().catch(noop)
  await wrap(Promise.resolve())
  const refresh = loadInbox()
  await wrap(Promise.resolve())
  expect(loadInbox.data()).toBe(1)
  expect(loadInbox.status().isSWR).toBe(true)

  await wrap(refresh)
  expect(loadInbox.data()).toBe(2)
  expect(loadInbox.status()).toMatchObject({ isSWR: false, data: 2 })
  // the old data stays on the screen without a loading state
  expect(track.mock.calls.some(([status]) => status.isPending)).toBe(false)
})

test('a page that refreshes old data does not refresh it without end', async () => {
  let requests = 0
  const loadFeed = action(async () => {
    if (++requests > 1) await wrap(new Promise(noop))
    return 'old'
  }, 'withCache.refreshLoop.loadFeed').extend(
    withAsyncData({ status: true }),
    withCache(),
  )
  await wrap(loadFeed())

  loadFeed.status.subscribe(
    wrap(({ isSWR, isPending }) => {
      if (!isSWR && !isPending && requests < 50) loadFeed().catch(noop)
    }),
  )
  await wrap(sleep())
  loadFeed().catch(noop)
  await wrap(sleep())

  expect(requests).toBeLessThan(5)
})

test('a refresh does not replace a newer page after two first calls at once', async () => {
  const requests: Array<{ page: string; resolve: (value: string) => void }> = []
  // the requests do not know about the abort
  const loadPage = action(
    (page: string) =>
      new Promise<string>((resolve) => requests.push({ page, resolve })),
    'withCache.refreshAfterTwo.loadPage',
  ).extend(withAsyncData({ status: true }), withCache({ swr: true }))
  loadPage.status.subscribe()
  const answer = async (page: string, value: string) => {
    for (const request of requests.splice(0)) {
      if (request.page === page) request.resolve(value)
      else requests.push(request)
    }
    await wrap(sleep())
  }

  loadPage('A').catch(noop)
  loadPage('A').catch(noop)
  await wrap(answer('A', 'A'))
  loadPage('A').catch(noop) // a refresh
  await wrap(sleep())
  loadPage('B').catch(noop)
  await wrap(answer('B', 'B'))
  await wrap(answer('A', 'A, but newer'))

  expect(loadPage.data()).toBe('B')
  expect(loadPage.status()).toMatchObject({ isFulfilled: true, data: 'B' })
})

test('polling that is faster than the server shows data and shares requests', async () => {
  const requests: Array<() => void> = []
  const loadList = action(async () => {
    const version = requests.length
    await wrap(new Promise<void>((resolve) => requests.push(resolve)))
    return version
  }, 'withCache.polling.loadList').extend(withAsyncData(), withCache())

  const seen = []
  const started: number[] = []
  for (let i = 0; i < 9; i++) {
    loadList().catch(noop)
    started[i] = requests.length
    await wrap(sleep())
    // the server answers after two polls
    if (i >= 2) requests.slice(0, started[i - 2]).forEach((answer) => answer())
    await wrap(sleep())
    seen.push(loadList.data())
  }

  expect(requests.length).toBe(3)
  expect(seen.at(-1)).toBe(2)
})

test('a joined call does not abort the first one', async () => {
  const request = vi.fn(async () => {
    await wrap(sleep())
    return 'profile'
  })
  const loadProfile = action(request, 'withCache.joinWithoutAbort.load').extend(
    withAsyncData(),
    withCache(),
  )
  const onFulfill = subscribe(loadProfile.onFulfill)

  expect(await wrap(Promise.all([loadProfile(), loadProfile()]))).toEqual([
    'profile',
    'profile',
  ])
  expect(request).toHaveBeenCalledTimes(1)
  expect(onFulfill).toHaveBeenCalledTimes(1)
})

test('invalidate after a save gets the new data, and an old refresh does not replace it', async () => {
  let saved = 'old'
  const answers: Array<() => void> = []
  // the requests do not know about the abort
  const loadList = action(() => {
    const value = saved
    return new Promise<string>((resolve) => answers.push(() => resolve(value)))
  }, 'withCache.invalidateAfterSave.loadList').extend(
    withAsyncData(),
    withCache(),
  )
  const first = loadList()
  answers[0]!()
  await wrap(first)

  loadList().catch(noop) // a refresh that started before the save
  saved = 'new'
  const invalidated = loadList.cacheAtom.invalidate()
  expect(answers.length).toBe(3)

  answers[2]!()
  expect(await wrap(invalidated!)).toBe('new')
  answers[1]!()
  await wrap(sleep())
  expect(loadList.data()).toBe('new')
})

test.each(['resolve', 'reject'] as const)(
  'a late computed refresh cannot change another page (%s)',
  async (finish) => {
    const page = atom('A')
    const refresh = withResolvers<string>()
    let refreshing = false
    const resource = computed(() => {
      const id = page()
      return id === 'A' && refreshing ? refresh.promise : Promise.resolve(id)
    }).extend(withAsyncData({ status: true }), withCache({ swr: true }))

    await wrap(resource())
    refreshing = true
    expect(await wrap(resource.retry())).toBe('A')

    page.set('B')
    await wrap(resource())
    expect(resource.data()).toBe('B')

    if (finish === 'resolve') refresh.resolve('new A')
    else refresh.reject(new Error('A failed'))
    await wrap(sleep())
    expect(resource.data()).toBe('B')
    expect(resource.error()).toBeUndefined()
    expect(resource.status()).toMatchObject({ isFulfilled: true, data: 'B' })

    // The old request can still update its own cache entry.
    refreshing = false
    page.set('A')
    expect(await wrap(resource())).toBe(finish === 'resolve' ? 'new A' : 'A')
  },
)

test('only the newest refresh of a computed page changes its data', async () => {
  const page = atom('A', 'withCache.newestComputedRefresh.page')
  const answers: Array<(value: string) => void> = []
  let isSlow = false
  const resource = computed(() => {
    const id = page()
    return isSlow
      ? new Promise<string>((resolve) => answers.push(resolve))
      : Promise.resolve(id)
  }, 'withCache.newestComputedRefresh.resource').extend(
    withAsyncData(),
    withCache({ swr: true }),
  )
  resource.data.subscribe()
  await wrap(sleep())
  page.set('B')
  await wrap(sleep())

  isSlow = true
  for (const id of ['A', 'B', 'A']) {
    page.set(id)
    await wrap(sleep())
  }
  expect(answers.length).toBe(3)

  answers[2]!('newest A')
  await wrap(sleep())
  answers[0]!('oldest A')
  answers[1]!('B')
  await wrap(sleep())
  expect(resource.data()).toBe('newest A')
  expect(resource.pending()).toBe(0)
})

test('abort stops the refresh of a computed', async () => {
  const refresh = withResolvers<string>()
  let isRefresh = false
  const resource = computed(
    () => (isRefresh ? refresh.promise : Promise.resolve('old')),
    'withCache.abortComputedRefresh.resource',
  ).extend(withAsyncData({ status: true }), withCache())
  await wrap(resource())

  isRefresh = true
  await wrap(resource.retry())
  resource.abort()
  refresh.resolve('new')
  await wrap(sleep())
  expect(resource.data()).toBe('old')
  expect(resource.status()).toMatchObject({ isPending: false, isSWR: false })
})

test('withCache dataAtom mapper', async () => {
  const name = 'withCache.dataMapper'
  const fetchData = action(async (n: number) => n, `${name}.fetch`).extend(
    withAsyncData({
      initState: { payload: 0 },
      mapPayload: (payload) => ({ payload }),
    }),
    withCache(),
  )

  await wrap(fetchData(1))
  expect(fetchData.data().payload).toBe(1)

  await wrap(fetchData(2))
  expect(fetchData.data().payload).toBe(2)

  fetchData(1).catch(noop)
  expect(fetchData.data().payload).toBe(1)
})

test('withCache sync action', () => {
  const name = 'withCache.syncAction'
  const effect = vi.fn((n: number) => n)
  const getValue = action(effect, `${name}.get`).extend(withCache())

  expect(getValue(0)).toBe(0)
  expect(getValue(1)).toBe(1)
  expect(getValue(0)).toBe(0)
  expect(effect.mock.calls.length).toBe(2)
})

test('withCache sync action cache equality', () => {
  const name = 'withCache.syncAction'
  const getValue = action(<T>(value: T): T => value, `${name}.get`).extend(
    withCache(),
  )

  const obj = { lalala: true }

  expect(getValue(obj)).toBe(obj)
  expect(getValue({ lalala: true })).toBe(obj)
})

test('withCache sync computed', () => {
  const name = 'withCache.syncComputed'
  const param = atom(0, `${name}.param`)
  let offset = -1
  const effect = vi.fn((n: number) => {
    offset += 1
    return n + offset
  })
  const resource = computed(() => effect(param()), `${name}.resource`).extend(
    withCache(),
  )

  subscribe(resource)

  expect(resource()).toBe(0)

  param.set(1)
  expect(resource()).toBe(2)

  param.set(0)
  expect(resource()).toBe(0)
})

test('withCache swr false', async () => {
  const name = 'withCache.swrTrue'
  const fetchData = action(async (n: number) => n, `${name}.fetch`).extend(
    withAsyncData({ initState: 0 }),
    withCache({ swr: false }),
  )

  await wrap(
    Promise.all([
      fetchData(1).catch(noop),
      fetchData(2).catch(noop),
      fetchData(3).catch(noop),
    ]),
  )

  expect(fetchData.data()).toBe(3)

  const promise = fetchData(1)
  expect(fetchData.data()).toBe(3)
  await wrap(promise)
  expect(fetchData.data()).toBe(1)
})

test('withCache swr true', async () => {
  const name = 'withCache.swrTrue'
  const fetchData = action(async (n: number) => n, `${name}.fetch`).extend(
    withAsyncData({ initState: 0, status: true }),
    withCache({ swr: true }),
  )

  await wrap(
    Promise.all([
      fetchData(1).catch(noop),
      fetchData(2).catch(noop),
      fetchData(3).catch(noop),
    ]),
  )

  expect(fetchData.data()).toBe(3)

  fetchData(1).catch(noop)
  expect(fetchData.data()).toBe(1)
  expect(fetchData.status().isPending).toBe(false)
  expect(fetchData.status().isSWR).toBe(true)

  fetchData(2).catch(noop)
  expect(fetchData.data()).toBe(2)
  expect(fetchData.ready()).toBe(true)
  expect(fetchData.status().isSWR).toBe(true)
})

test('withCache computed swr false', async () => {
  const name = 'withCache.computedSWRFalse'
  const param = atom(1, `${name}.param`)
  const effect = vi.fn(async (n: number) => n)
  const resource = computed(
    async () => effect(param()),
    `${name}.resource`,
  ).extend(withAsyncData({ initState: 0 }), withCache({ swr: false }))

  subscribe(resource.data)

  await wrap(sleep())
  expect(resource.data()).toBe(1)

  param.set(2)
  await wrap(sleep())
  expect(resource.data()).toBe(2)

  param.set(1)
  expect(resource.data()).toBe(1)
})

test('withCache computed swr false', async () => {
  const name = 'withCache.computedSWRFalse'
  const param = atom(1, `${name}.param`)
  const effect = vi.fn(async (n: number) => n)
  const resource = computed(
    async () => effect(param()),
    `${name}.resource`,
  ).extend(withAsyncData({ initState: 0 }), withCache({ swr: true }))

  subscribe(resource.data)

  await wrap(sleep())
  expect(resource.data()).toBe(1)

  param.set(2)
  param.set(3)
  param.set(4)
  await wrap(sleep())
  expect(resource.data()).toBe(4)

  param.set(1)
  expect(resource.data()).toBe(1)
})

test('withPersist', async () => {
  const name = 'withCache.persist'
  const mockStorage = createMemStorage({ name: 'test' })
  const withMock = reatomPersist(mockStorage)

  const effect = vi.fn(async (a: number, b: number) => a + b)
  const fetchData1 = action(effect, `${name}.fetch1`).extend(
    withAsyncData({ initState: 0 }),
    withCache({
      withPersist: (options) => withMock({ ...options, key: 'fetch' }),
    }),
  )
  const fetchData2 = action(effect, `${name}.fetch2`).extend(
    withAsyncData({ initState: 0 }),
    withCache({
      withPersist: (options) => withMock({ ...options, key: 'fetch' }),
    }),
  )

  await wrap(fetchData1(1, 2))
  expect(fetchData1.data()).toBe(3)

  fetchData2(1, 2).catch(noop)
  expect(fetchData2.data()).toBe(3)
})

test('types: accepts generic persist adapter directly', () => {
  const name = 'withCache.persistTypes'
  const withSSR = reatomPersist(createMemStorage({ name }))
  const resource = computed(async () => '', `${name}.resource`)

  expectTypeOf(withSSR).toExtend<
    NonNullable<WithCacheOptions<typeof resource>['withPersist']>
  >()

  resource.extend(withCache({ withPersist: withSSR }))
})

test('do not cache throwed', async () => {
  const name = 'withCache.noThrowed'

  let shouldThrow = false
  const fetchData = action(async (n: number) => {
    if (shouldThrow) throw 42
    return n
  }, `${name}.fetch`).extend(withAsyncData({ initState: 0 }), withCache({}))

  await wrap(fetchData(1))
  expect(fetchData.data()).toBe(1)

  shouldThrow = true
  await wrap(fetchData(2).catch(noop))
  expect(fetchData.data()).toBe(1)

  shouldThrow = false
  const promise = fetchData(2)
  expect(fetchData.data()).toBe(1)
  await wrap(promise)
  expect(fetchData.data()).toBe(2)

  fetchData(1).catch(noop)
  expect(fetchData.data()).toBe(1)
  fetchData(2).catch(noop)
  expect(fetchData.data()).toBe(2)
})

test('should be able to manage cache manually', async () => {
  const name = 'withCache.manual'
  const effect = vi.fn(async (n: number) => n)
  const fetchData = action(effect, `${name}.fetch`).extend(
    withAsyncData({ initState: 0 }),
    withCache(),
  )

  fetchData(1)
  expect(effect.mock.calls.length).toBe(1)
  expect(fetchData.data()).toBe(0)
  await wrap(sleep())
  expect(fetchData.data()).toBe(1)

  fetchData.cacheAtom.setWithParams([2], 2)
  fetchData(2).catch(noop)
  expect(effect.mock.calls.length).toBe(1)
  expect(fetchData.data()).toBe(2)
  await wrap(sleep())
  expect(effect.mock.calls.length).toBe(1)
  expect(fetchData.data()).toBe(2)

  fetchData(1).catch(noop)
  expect(effect.mock.calls.length).toBe(1)

  fetchData.cacheAtom.deleteWithParams([1])
  fetchData(1).catch(noop)
  expect(effect.mock.calls.length).toBe(2)
})

test('Infinity cache invalidation', async () => {
  const name = 'withCache.infinityStale'
  const effect = vi.fn(async (n: number) => n)
  const fetchData = action(effect, `${name}.fetch`).extend(
    withAsyncData({ initState: 0 }),
    withCache({ swr: false, staleTime: Infinity }),
  )

  await wrap(fetchData(1))
  await wrap(fetchData(2))
  expect(effect.mock.calls.length).toBe(2)

  await wrap(fetchData.cacheAtom.invalidate())
  expect(effect.mock.calls.length).toBe(3)
})

test('public abort reaches the running cache body with the same reason', async () => {
  let signal!: AbortSignal
  const query = computed(async () => {
    signal = abortVar.require().signal
    await wrap(sleep())
    return 1
  }).extend(withAsyncData({ initState: 0 }), withCache())

  const result = query().catch((error) => error)
  const reason = toAbortError('cancel query')
  query.abort(reason)
  expect(signal.reason).toBe(reason)
  expect(await wrap(result)).toBe(reason)
})

test('reactive cache', async () => {
  const name = 'withCache.reactive'
  const myStorage = createMemStorage({ name: 'myModel', subscribe: true })
  const withMyModelPersist = reatomPersist(myStorage)

  const a = atom(0, `${name}.a`).extend(withMyModelPersist('a'))
  const r = computed(async () => {
    const value = a()
    await wrap(sleep())
    return value
  }, `${name}.r`).extend(
    withAsyncData({ initState: 0 }),
    withCache({
      ignoreAbort: false,
      withPersist: (options) => withMyModelPersist(options),
    }),
  )

  subscribe(r.data)
  subscribe(r.cacheAtom)

  await wrap(sleep())
  expect(r.data()).toBe(0)

  const snapshot = await wrap(
    context.start(async () => {
      a.set(3)
      await wrap(r())
      await wrap(sleep())
      expect(r.data()).toBe(3)
      return myStorage.snapshotAtom()
    }),
  )

  myStorage.snapshotAtom.set(snapshot)
  expect(a()).toBe(3)
  expect(r.data()).toBe(3)
})

test('SSR example', async () => {
  const allSettled = (start: Fn) =>
    new Promise<void>((resolve) => {
      let i = 0
      let { root } = top()
      let { pushQueue } = root

      root.pushQueue = (cb, queue) => {
        root[queue].push(async () => {
          try {
            i++
            await cb()
          } finally {
            if (--i === 0) {
              resolve()
              root.pushQueue = pushQueue
            }
          }
        })
      }

      start()
    })

  // same for client and server in this test, different IRL
  const setupUrl = () => {
    urlAtom.sync.set(() => noop)
    urlAtom.set(new URL('https://example.com/?q=test-query'))
  }

  const name = 'withCache.ssr'
  const ssrStorage = createMemStorage({ name: 'ssr' })
  const withSSR = reatomPersist(ssrStorage)

  const params = atom('', `${name}.params`).extend(withSearchParams('q'))
  const resource = computed(async () => {
    const value = params()
    await wrap(schedule(() => sleep(10)))
    return value
  }, `${name}.resource`).extend(
    withAsyncData({ initState: '' }),
    withCache({ withPersist: withSSR }),
  )

  const server = async () => {
    setupUrl()
    await wrap(
      allSettled(() => {
        // trigger explicitly in this test, should call "render" IRL
        resource.data()
      }),
    )
    return ssrStorage.snapshotAtom()
  }

  const client = (snapshot: Rec<PersistRecord<unknown>>) => {
    setupUrl()

    ssrStorage.snapshotAtom.set(snapshot)

    expect(params()).toBe('test-query')
    expect(resource.data()).toBe('test-query')
  }

  const snapshot = await wrap(context.start(() => server()))

  await wrap(client(snapshot))
})

test('pending stays correct after a persist-hydrated cache hit under a computed view', async () => {
  // Repro conditions (all three required — drop any one and it behaves):
  // 1. withCache({ withPersist }) hydrated from a snapshot (SSR handoff);
  // 2. the hydration delivers a cache HIT on the very first computation after mount;
  // 3. `pending` is connected only THROUGH a parent computed (how view bindings read it),
  //    not via a direct `pending.subscribe`.
  // Then the hit leaves `pending` at -1: the +1 of the hydration delivery pair is lost while
  // the -1 of onSettle lands. Every later REAL fetch then runs with `pending === 0` (a view
  // showing skeletons by `pending > 0` shows none) and settles back to -1.
  const name = 'withCache.hydratedPending'
  const storage = createMemStorage({ name, subscribe: false })
  const withSSR = reatomPersist(storage)

  const make = () => {
    const cursor = atom<string | null>(null, `${name}.cursor`)
    const pageSize = computed(
      () => (cursor() === null ? 7 : 20),
      `${name}.pageSize`,
    )
    const query = computed(async () => {
      const cur = cursor()
      const limit = pageSize()
      return await wrap(
        schedule(async () => {
          await sleep(10)
          return `${cur}:${limit}`
        }),
      )
    }, `${name}.query`).extend(
      withAsyncData({ initState: 'INIT' }),
      withCache({ withPersist: withSSR }),
    )
    return { cursor, query }
  }

  // server: fill the cache for the initial params, snapshot
  const snapshot = await wrap(
    context.start(async () => {
      const { query } = make()
      await wrap(query())
      await wrap(sleep(20))
      return storage.snapshotAtom()
    }),
  )

  // client: hydrate, mount a view (a computed reading data + pending), then paginate
  await wrap(
    context.start(async () => {
      const { cursor, query } = make()
      storage.snapshotAtom.set(snapshot)

      const un = computed(() => {
        query.data()
        return query.pending()
      }, `${name}.view`).subscribe(noop)

      await wrap(sleep(20))
      expect(query.data()).toBe('null:7') // hydrated, no refetch
      expect(query.pending()).toBe(0)

      cursor.set('c2') // paginate → a REAL fetch is in flight
      await wrap(sleep(1))
      expect(query.pending()).toBe(1) // ← currently 0: the skeletons-never-show symptom

      await wrap(sleep(40))
      expect(query.data()).toBe('c2:20')
      expect(query.pending()).toBe(0) // ← currently -1: the negative-pending symptom

      un()
    }),
  )
})

test('remount after an SSR-hydrated cache hit must render, not throw the cache AbortError', async () => {
  // A persist-hydrated cache hit aborts the call's own withAbort controller and
  // poisons the query state with a promise rejected by 'cache'. Render-style
  // reads survive, but a direct `await query()` (a route loader on navigating
  // back) throws it. A live-fetched cache record never reproduces this.
  const name = 'withCache.remount'
  const storage = createMemStorage({ name, subscribe: false })
  const withSSR = reatomPersist(storage)

  const make = () => {
    const cursor = atom<string | null>(null, `${name}.cursor`)
    const pageSize = computed(
      () => (cursor() === null ? 7 : 20),
      `${name}.pageSize`,
    )
    const query = computed(async () => {
      const cur = cursor()
      const limit = pageSize()
      return await wrap(
        schedule(async () => {
          await sleep(10)
          return `${cur}:${limit}`
        }),
      )
    }, `${name}.query`).extend(
      withAsyncData({ initState: 'INIT' }),
      withCache({ withPersist: withSSR }),
    )
    return { cursor, query }
  }

  // server: fill the cache, snapshot
  const snapshot = await wrap(
    context.start(async () => {
      const { query } = make()
      await wrap(query())
      await wrap(sleep(20))
      return storage.snapshotAtom()
    }),
  )

  await wrap(
    context.start(async () => {
      const { query } = make()
      storage.snapshotAtom.set(snapshot)

      // what reatom-react's `reatomComponent` does for a list view
      const mountView = () => {
        const view: AbstractRender<Rec, { data: string; pending: number }> =
          reatomAbstractRender({
            frame: top().root.frame,
            render: () => ({ data: query.data(), pending: query.pending() }),
            rerender: () => view.render({}),
            name: `${name}.view`,
            abortOnUnmount: false,
          })
        // React order: render phase, then the mount effect
        const first = view.render({}).result
        const unmount = view.mount()
        return { first, unmount, render: () => view.render({}).result }
      }

      // visit 1: SSR landing — hydration cache hit, no loader on hydration
      const view1 = mountView()
      await wrap(sleep(20))
      expect(view1.render().data).toBe('null:7')
      view1.unmount() // navigate away

      await wrap(sleep(20))

      // visit 2: navigate back — the route loader awaits the query before render
      await wrap(query()) // ← bug: rejects '<name>.query.withAbort cache [#N]'

      const view2 = mountView()
      await wrap(sleep(20))
      expect(view2.render().data).toBe('null:7')
      expect(view2.render().pending).toBe(0)
      view2.unmount()
    }),
  )
})

for (const swr of [false, true]) {
  test(`a cache hit clears the error of the call before it (swr: ${swr})`, async () => {
    const name = `withCache.hitResetsError.${swr}`

    let shouldThrow = false
    const fetchData = action(async (n: number) => {
      if (shouldThrow) throw new Error(`failed ${n}`)
      return n
    }, `${name}.fetch`).extend(
      withAsyncData({ initState: 0 }),
      withCache({ swr }),
    )

    await wrap(fetchData(1))

    shouldThrow = true
    await wrap(fetchData(2).catch(noop))
    expect(fetchData.error()?.message).toBe('failed 2')

    // `1` is answered from the cache: its data is back, so `2`'s error must go
    // with the default `resetError: 'onCall'`, as it does for a call the cache doesn't answer.
    shouldThrow = false
    const promise = fetchData(1)
    expect(fetchData.data()).toBe(1)
    expect(fetchData.error()).toBeUndefined()

    // With `swr: true` the revalidation succeeds too.
    await wrap(promise)
    expect(fetchData.data()).toBe(1)
    expect(fetchData.error()).toBeUndefined()
  })
}

test('control: a call the cache does not answer clears the error of the call before it', async () => {
  const name = 'withCache.missResetsError'

  let shouldThrow = true
  const fetchData = action(async (n: number) => {
    if (shouldThrow) throw new Error(`failed ${n}`)
    return n
  }, `${name}.fetch`).extend(withAsyncData({ initState: 0 }), withCache())

  await wrap(fetchData(1).catch(noop))
  expect(fetchData.error()?.message).toBe('failed 1')

  shouldThrow = false
  const promise = fetchData(2)
  expect(fetchData.error()).toBeUndefined()
  await wrap(promise)
  expect(fetchData.data()).toBe(2)
})

for (const resetError of ['onCall', 'onFulfill'] as const) {
  test(`a cache hit after a rejection makes the status fulfilled (resetError: ${resetError})`, async () => {
    const name = `withCache.hitResetsStatus.${resetError}`

    let shouldThrow = false
    const fetchData = action(async (n: number) => {
      if (shouldThrow) throw new Error(`failed ${n}`)
      return n
    }, `${name}.fetch`).extend(
      withAsyncData({ initState: 0, status: true, resetError }),
      withCache(),
    )
    fetchData.status.subscribe()

    await wrap(fetchData(1))
    shouldThrow = true
    await wrap(fetchData(2).catch(noop))
    expect(fetchData.status()).toMatchObject({
      isRejected: true,
      error: { message: 'failed 2' },
    })

    fetchData(1)
    expect(fetchData.status()).toMatchObject({
      isFulfilled: true,
      isRejected: false,
      isSettled: true,
      data: 1,
      error: undefined,
    })
  })
}

test('a cache hit keeps the error but fulfills the status with `resetError: null`', async () => {
  const fetchData = action(async (n: number) => {
    if (n === 2) throw new Error('failed 2')
    return n
  }, 'withCache.hitKeepsError.fetch').extend(
    withAsyncData({ initState: 0, status: true, resetError: null }),
    withCache(),
  )
  fetchData.status.subscribe()

  await wrap(fetchData(1))
  await wrap(fetchData(2).catch(noop))
  await wrap(fetchData(1))
  expect(fetchData.error()?.message).toBe('failed 2')
  // the same as after a usual success
  expect(fetchData.status()).toMatchObject({
    isFulfilled: true,
    isRejected: false,
    error: undefined,
  })
})

test('an error set by an `onFulfill` middleware stays on a cache hit', async () => {
  let count = 0
  const fetchData = action(
    async (n: number) => n,
    'withCache.deliveryError.fetch',
  ).extend(withAsyncData({ initState: 0 }), withCache())
  fetchData.onFulfill.extend(
    withActionMiddleware(() => (next, payload, params) => {
      fetchData.error.set(new Error(`invalid ${++count}`))
      return next(payload, params)
    }),
  )

  await wrap(fetchData(1))
  expect(fetchData.error()?.message).toBe('invalid 1')

  fetchData(1)
  expect(fetchData.error()?.message).toBe('invalid 2')
})

test('a joined request does not reset the error or fulfill the status', async () => {
  let reject!: (error: Error) => void
  const promise = new Promise<number>((_, rej) => (reject = rej))
  const fetchData = action(
    (n: number) =>
      n === 1 ? promise : Promise.reject<number>(new Error('failed 2')),
    'withCache.joinKeepsError.fetch',
  ).extend(withAsync({ status: true }), withCache({ ignoreAbort: true }))
  fetchData.status.subscribe()

  fetchData(1).catch(noop)
  await wrap(fetchData(2).catch(noop))

  const joined = fetchData(1)
  expect(fetchData.error()?.message).toBe('failed 2')
  expect(fetchData.status()).toMatchObject({
    isPending: true,
    isFulfilled: false,
    isRejected: false,
  })

  reject(new Error('failed 1'))
  await wrap(joined.catch(noop))
  expect(fetchData.status().isFulfilled).toBe(false)
})

test('a failed revalidation after a cache hit keeps the status rejected', async () => {
  let shouldThrow = false
  const fetchData = action(async (n: number) => {
    if (shouldThrow) throw new Error(`failed ${n}`)
    return n
  }, 'withCache.failedRevalidation.fetch').extend(
    withAsyncData({ initState: 0, status: true }),
    withCache({ swr: true }),
  )
  fetchData.status.subscribe()

  await wrap(fetchData(1))
  shouldThrow = true
  await wrap(fetchData(2).catch(noop))

  const revalidation = fetchData(1)
  expect(fetchData.status().isFulfilled).toBe(true)
  await wrap(revalidation.catch(noop))
  expect(fetchData.status()).toMatchObject({
    isRejected: true,
    error: { message: 'failed 1' },
  })

  fetchData.error.set(new Error('replaced'))
  expect(fetchData.status().isRejected).toBe(true)
})

test('two retries at once after a failed refresh leave a valid status', async () => {
  let count = 0
  const fetchData = action(async () => {
    const n = ++count
    await wrap(sleep())
    if (n === 2) throw new Error('offline')
    return n
  }, 'withCache.retryTwice.fetch').extend(
    withAsyncData({ status: true }),
    withCache(),
  )
  fetchData.status.subscribe()

  await wrap(fetchData())
  await wrap(fetchData().catch(noop))
  expect(fetchData.status().error?.message).toBe('offline')

  await wrap(Promise.allSettled([fetchData(), fetchData()]))
  await wrap(sleep())
  expect(fetchData.error()).toBeUndefined()
  expect(fetchData.status()).toMatchObject({
    isFulfilled: true,
    isRejected: false,
    error: undefined,
  })
})

test('reading the error first clears a failed return to the same page', async () => {
  const page = atom('A', 'page')
  const requests = Array.from({ length: 4 }, () =>
    Promise.withResolvers<string>(),
  )
  let calls = 0
  const list = computed(() => {
    page()
    return wrap(requests[calls++]!.promise)
  }, 'list').extend(
    withAsyncData(),
    withCache({ ignoreAbort: true, swr: false }),
  )
  const off = list.data.subscribe()
  const read = (key: string) => {
    page.set(key)
    list.error()
    return list().catch(noop)
  }

  const b = read('B')
  const a = read('A')
  requests[2]!.reject(new Error('offline'))
  await wrap(a)
  expect(list.error()?.message).toBe('offline')

  const c = read('C')
  requests[3]!.resolve('C')
  await wrap(c)
  expect(list.data()).toBe('C')
  expect(list.error()).toBeUndefined()
  requests[0]!.resolve('A')
  requests[1]!.resolve('B')
  await wrap(b)
  off()
})
