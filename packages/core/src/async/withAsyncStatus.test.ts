import { expect, test } from 'test'

import { action, atom, computed } from '../core'
import { withAbort } from '../extensions'
import { wrap } from '../methods'
import { noop, sleep } from '../utils'
import { withAsync } from './withAsync'
import { withAsyncData } from './withAsyncData'
import {
  type AsyncStatusAbortedFulfill,
  type AsyncStatusAbortedPending,
  type AsyncStatusAnotherPending,
  type AsyncStatusFirstAborted,
  type AsyncStatusFirstPending,
  type AsyncStatusFulfilled,
  asyncStatusInitState,
  type AsyncStatusNeverPending,
  type AsyncStatusRejected,
} from './withAsyncStatus'

const neverPending: AsyncStatusNeverPending = {
  isPending: false,
  isFulfilled: false,
  isRejected: false,
  isSettled: false,

  isFirstPending: false,
  // isAnotherPending: false,
  isEverPending: false,
  // isNeverPending: true,
  isEverSettled: false,
  // isNeverSettled: true,

  isSWR: false,

  data: undefined as never,
  error: undefined,
}

const firstPending: AsyncStatusFirstPending = {
  isPending: true,
  isFulfilled: false,
  isRejected: false,
  isSettled: false,

  isFirstPending: true,
  // isAnotherPending: false,
  isEverPending: true,
  // isNeverPending: false,
  isEverSettled: false,
  // isNeverSettled: true,

  isSWR: false,

  data: undefined as never,
  error: undefined,
}

const fulfilled: AsyncStatusFulfilled = {
  isPending: false,
  isFulfilled: true,
  isRejected: false,
  isSettled: true,

  isFirstPending: false,
  // isAnotherPending: false,
  isEverPending: true,
  // isNeverPending: false,
  isEverSettled: true,
  // isNeverSettled: false,

  isSWR: false,

  data: undefined as never,
  error: undefined,
}

const testError = new Error('withAsyncStatus test error')

const rejected: AsyncStatusRejected = {
  isPending: false,
  isFulfilled: false,
  isRejected: true,
  isSettled: true,

  isFirstPending: false,
  // isAnotherPending: false,
  isEverPending: true,
  // isNeverPending: false,
  isEverSettled: true,
  // isNeverSettled: false,

  isSWR: false,

  data: undefined as never,
  error: testError,
}

const firstAborted: AsyncStatusFirstAborted = {
  isPending: false,
  isFulfilled: false,
  isRejected: false,
  isSettled: false,

  isFirstPending: false,
  isEverPending: true,
  isEverSettled: false,

  isSWR: false,

  data: undefined as never,
  error: undefined,
}

const anotherPending: AsyncStatusAnotherPending = {
  isPending: true,
  isFulfilled: false,
  isRejected: false,
  isSettled: false,

  isFirstPending: false,
  // isAnotherPending: true,
  isEverPending: true,
  // isNeverPending: false,
  isEverSettled: true,
  // isNeverSettled: false,

  isSWR: false,

  data: undefined as never,
  error: undefined,
}

test('withAsyncStatus', async () => {
  const fetchData = action(async (shouldTrow = false) => {
    if (shouldTrow) throw testError
  }, 'fetchData').extend(withAsync({ status: true }))

  expect(fetchData.status()).toEqual(neverPending)

  const promise = fetchData()

  expect(fetchData.status()).toEqual(firstPending)

  await wrap(promise)

  expect(fetchData.status()).toEqual(fulfilled)

  const promise2 = fetchData(true)

  expect(fetchData.status()).toEqual(anotherPending)

  await wrap(promise2.catch(() => {}))

  expect(fetchData.status()).toEqual(rejected)
})

test('withAsyncStatus parallel requests', async () => {
  const fetchData = action((delay = 10) => sleep(delay), 'fetchData').extend(
    withAsync({ status: true }),
  )

  expect(fetchData.status()).toEqual(neverPending)

  const p1 = fetchData(0)

  expect(fetchData.status()).toEqual(firstPending)

  const p2 = fetchData(100)

  expect(fetchData.status()).toEqual({
    ...firstPending,
    isFirstPending: false,
  })

  await wrap(p1)

  // Debug pending count
  expect(fetchData.pending()).toBe(1)

  expect(fetchData.status()).toEqual(anotherPending)

  await wrap(p2)

  expect(fetchData.status()).toEqual(fulfilled)
})

test('reset during pending', async () => {
  const fetchData = action(async () => {}, 'fetchData').extend(
    withAsync({ status: true }),
  )

  expect(fetchData.status()).toMatchObject(asyncStatusInitState)

  fetchData()
  expect(fetchData.status().isPending).toBe(true)
  fetchData.status.reset()
  expect(fetchData.status().isPending).toBe(false)
  expect(fetchData.status().isEverPending).toBe(false)
  await wrap(sleep())
  expect(fetchData.status().isEverPending).toBe(false)
})

test('do not reject on abort', async () => {
  const fetchData = action(async () => {
    await sleep()
    const err = new Error('Aborted')
    err.name = 'AbortError'
    throw err
  }, 'fetchData').extend(withAsync({ status: true }))

  expect(fetchData.status()).toMatchObject(asyncStatusInitState)

  fetchData().catch(noop)
  fetchData().catch(noop)
  await wrap(sleep())

  expect(fetchData.status()).toEqual(firstAborted)
})

test('isEverSettled after abort', async () => {
  let shouldAbort = false
  const fetchData = action(async () => {
    await sleep()
    if (shouldAbort) {
      const err = new Error('Aborted')
      err.name = 'AbortError'
      throw err
    }
  }, 'fetchData').extend(withAsync({ status: true }))

  expect(fetchData.status()).toMatchObject(asyncStatusInitState)
  await wrap(fetchData())
  expect(fetchData.status().isFulfilled).toBe(true)
  expect(fetchData.status()).toEqual({
    isPending: false,
    isFulfilled: true,
    isRejected: false,
    isSettled: true,

    isFirstPending: false,
    isEverPending: true,
    isEverSettled: true,

    isSWR: false,

    data: undefined as never,
    error: undefined,
  } satisfies AsyncStatusFulfilled)

  shouldAbort = true
  fetchData().catch(noop)
  fetchData().catch(noop)
  await wrap(null)
  expect(fetchData.status()).toEqual({
    isPending: true,
    isFulfilled: false,
    isRejected: false,
    isSettled: false,

    isFirstPending: false,
    isEverPending: true,
    isEverSettled: true,

    isSWR: false,

    data: undefined as never,
    error: undefined,
  } satisfies AsyncStatusAbortedPending)
})

test('restore isFulfilled after abort', async () => {
  let shouldAbort = false
  const fetchData = action(async () => {
    if (shouldAbort) {
      const err = new Error('Aborted')
      err.name = 'AbortError'
      throw err
    }
  }, 'fetchData').extend(withAsync({ status: true }))

  await wrap(fetchData())
  expect(fetchData.status()).toEqual({
    isPending: false,
    isFulfilled: true,
    isRejected: false,
    isSettled: true,

    isFirstPending: false,
    isEverPending: true,
    isEverSettled: true,

    isSWR: false,

    data: undefined as never,
    error: undefined,
  } satisfies AsyncStatusFulfilled)

  shouldAbort = true
  // Trigger abort
  const p = fetchData()
  p.catch(noop)

  await wrap(p.catch(noop))

  expect(fetchData.status()).toEqual({
    isPending: false,
    isFulfilled: true,
    isRejected: false,
    isSettled: true,

    isFirstPending: false,
    isEverPending: true,
    isEverSettled: true,

    isSWR: false,

    data: undefined as never,
    error: undefined,
  } satisfies AsyncStatusAbortedFulfill)
})

const wrappedRequest = async (ms: number) => {
  await wrap(sleep(ms))
  return ms
}

const plainRequest = (ms: number) => sleep(ms).then(() => ms)

type Request = typeof plainRequest

const withAsyncThenAbort = (request: Request) =>
  action(request, 'withAsyncThenAbort').extend(
    withAsync({ status: true }),
    withAbort(),
  )

const withAbortThenAsync = (request: Request) =>
  action(request, 'withAbortThenAsync').extend(
    withAbort(),
    withAsync({ status: true }),
  )

const extensionOrders = [
  ['withAsync, withAbort', withAsyncThenAbort],
  ['withAbort, withAsync', withAbortThenAsync],
] satisfies Array<[string, (request: Request) => unknown]>

const readAsyncState = (target: ReturnType<typeof withAsyncThenAbort>) => ({
  pending: target.pending(),
  ready: target.ready(),
  status: target.status(),
})

test.each(extensionOrders)(
  'abort() settles status with %s',
  async (_, create) => {
    const fetchData = create(wrappedRequest)

    fetchData(10).catch(noop)
    fetchData.abort()
    await wrap(sleep(20))

    expect(readAsyncState(fetchData)).toEqual({
      pending: 0,
      ready: true,
      status: firstAborted,
    })
  },
)

test.each(extensionOrders)(
  'abort() after a fulfilled call restores the fulfilled status with %s',
  async (_, create) => {
    const fetchData = create(wrappedRequest)

    await wrap(fetchData(0))
    fetchData(10).catch(noop)
    fetchData.abort()
    await wrap(sleep(20))

    expect(readAsyncState(fetchData)).toEqual({
      pending: 0,
      ready: true,
      status: fulfilled,
    })
  },
)

test.each(extensionOrders)(
  'last-in-win cancellation settles status with %s',
  async (_, create) => {
    const fetchData = create(plainRequest)

    fetchData(10).catch(noop)
    await wrap(fetchData(0))
    await wrap(sleep(20))

    expect(readAsyncState(fetchData)).toEqual({
      pending: 0,
      ready: true,
      status: fulfilled,
    })
  },
)

test.each(extensionOrders)(
  'abort() settles status before the cancelled request ends with %s',
  async (_, create) => {
    const fetchData = create(plainRequest)

    fetchData(10).catch(noop)
    fetchData.abort()
    await wrap(sleep())
    const stateAfterAbort = readAsyncState(fetchData)
    await wrap(sleep(20))

    expect(stateAfterAbort).toEqual({
      pending: 0,
      ready: true,
      status: firstAborted,
    })
  },
)

test('a new call after reset during pending is the first one again', async () => {
  const fetchData = action((ms: number) => sleep(ms), 'fetchData').extend(
    withAsync({ status: true }),
  )
  fetchData(0)
  fetchData.status.reset()
  expect(fetchData.status()).toEqual(neverPending)

  const promise = fetchData(10)
  expect(fetchData.status()).toEqual(firstPending)
  await wrap(promise)
  expect(fetchData.status()).toEqual(fulfilled)
})

for (const fail of [false, true]) {
  test(`reset ignores an earlier request (fail: ${fail})`, async () => {
    const save = action((request: Promise<void>) => request, 'save').extend(
      withAsync({ status: true }),
      withAbort('manual'),
    )
    const old = Promise.withResolvers<void>()
    const first = save(old.promise).catch(noop)
    save.status.reset()
    const next = save(new Promise<void>(noop)).catch(noop)

    if (fail) old.reject(testError)
    else old.resolve()
    await wrap(first)
    expect(save.status().isFirstPending).toBe(true)
    expect(save.status().isEverSettled).toBe(false)

    save.abort()
    await wrap(next)
    expect(save.status()).toEqual(firstAborted)
  })
}

test('the first request after reset can finish before the old one', async () => {
  const save = action((request: Promise<void>) => request, 'save').extend(
    withAsync({ status: true }),
  )
  const old = Promise.withResolvers<void>()
  const first = save(old.promise).catch(noop)
  save.status.reset()
  await wrap(save(Promise.resolve()))
  expect(save.status()).toEqual(fulfilled)
  old.reject(testError)
  await wrap(first)
  expect(save.status()).toEqual(fulfilled)
})

for (const value of [null, undefined]) {
  test(`status keeps the rejection when parseError returns ${value}`, async () => {
    const save = action(async () => {
      throw testError
    }, 'save').extend(withAsync({ status: true, parseError: () => value }))

    await wrap(save().catch(noop))
    expect(save.error()).toBe(value)
    expect(save.status().error).toBe(testError)
  })
}

test('clearing an error clears it in status too', async () => {
  const save = action(async () => {
    throw testError
  }, 'save').extend(withAsync({ status: true }))

  await wrap(save().catch(noop))
  expect(save.status().error).toBe(testError)
  save.error.set(undefined)
  expect(save.status().error).toBeUndefined()
})

test('abort() after a rejected call restores the rejected status with its error', async () => {
  const fetchData = action(async (fail: boolean) => {
    if (fail) throw testError
    await wrap(sleep(10))
  }, 'fetchData').extend(withAsync({ status: true }), withAbort())

  await wrap(fetchData(true).catch(noop))
  fetchData(false).catch(noop)
  fetchData.abort()
  await wrap(sleep())

  // the aborted call cleared the error before the abort
  expect(fetchData.error()).toBeUndefined()
  expect(fetchData.status()).toEqual(rejected)
})

test('reset directly after an answer', async () => {
  const fetchData = action(async () => {}, 'fetchData').extend(
    withAsync({ status: true }),
  )
  fetchData.status.subscribe()
  await wrap(fetchData())
  expect(fetchData.status()).toEqual(fulfilled)

  fetchData.status.reset()
  expect(fetchData.status()).toEqual(neverPending)
  await wrap(sleep())
  expect(fetchData.status()).toEqual(neverPending)
})

test('a computed that reads its own status runs once for each key', async () => {
  let calls = 0
  const id = atom(0, 'ownStatus.id')
  const resource = computed(async () => {
    // a circle could run without end
    if (++calls > 20) throw new Error('too many calls')
    const key = id()
    if (key === 1) resource.status()
    await wrap(sleep())
    return key
  }, 'ownStatus.resource').extend(withAsyncData({ status: true }))
  resource.status.subscribe()

  for (const key of [0, 1, 2]) {
    id.set(key)
    await wrap(resource())
    await wrap(sleep())
    expect(calls).toBe(key + 1)
    expect(resource.pending()).toBe(0)
    expect(resource.data()).toBe(key)
    expect(resource.status().isFulfilled).toBe(true)
  }
})
