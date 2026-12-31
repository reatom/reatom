import { catalog, expect, reatomCatalog, subscribe, test } from 'test'

import { atom, computed, context, isConnected, notify } from '../core'
import { wrap } from '../methods'
import { sleep } from '../utils'
import { suspense, withSuspense, withSuspenseInit } from './withSuspense'

test('suspense', async () => {
  const data = computed(async () => catalog.page(), 'suspense.data')
  const result = computed(() => {
    return suspense(data)
  }, 'suspense.result')

  const track = subscribe(
    computed(() => {
      try {
        return result()
      } catch {
        return undefined
      }
    }, 'suspense.effect'),
  )

  expect(isConnected(result)).toBe(true)
  expect(isConnected(data)).toBe(true)
  // @ts-expect-error
  expect(isConnected(data.suspended)).toBe(true)

  await wrap(sleep())

  expect(track).toBeCalledTimes(2)
  expect(track).toBeCalledWith(0)

  catalog.page.set(1)
  expect(() => result()).toThrow()

  await wrap(sleep())

  expect(result()).toBe(1)
})

test('suspense with async data', async () => {
  const { list, page } = reatomCatalog('suspenseAsyncData')
  const result = computed(() => suspense(list), 'suspenseAsyncData.result')

  const track = subscribe(
    computed(() => {
      try {
        return result()
      } catch {
        return undefined
      }
    }, 'suspenseAsyncData.effect'),
  )

  await wrap(sleep())

  expect(track).toBeCalledTimes(2)
  expect(track).toBeCalledWith([{ id: 0, title: 'Alpha' }])

  page.set(1)
  expect(() => result()).toThrow()

  await wrap(sleep())

  expect(result()).toEqual([{ id: 1, title: 'Beta' }])
})

test('suspense reject propagation', async () => {
  const name = 'suspenseReject'
  const param = atom(0, `${name}.param`)
  const data = computed(async () => {
    if (param() < 5) throw new Error('error')
    return param()
  }, `${name}.data`)

  let calls = 0
  const result = computed(() => {
    try {
      calls++
      return suspense(data)
    } catch (error) {
      return error
    }
  }, `${name}.result`)

  const track = subscribe(result)

  expect(calls).toBe(1)
  expect(track.mock.lastCall?.[0]).instanceof(Promise)
  await wrap(sleep())
  expect(calls).toBe(2)
  expect(track.mock.lastCall?.[0]).instanceof(Error)

  param.set(10)
  notify()
  expect(calls).toBe(3)
  expect(track.mock.lastCall?.[0]).instanceof(Promise)
  await wrap(sleep())
  expect(calls).toBe(4)
  expect(track).toBeCalledWith(10)
})

test('withSuspense', async () => {
  const name = 'withSuspense'
  const param = atom(0, `${name}.param`)
  const data = computed(async () => param(), `${name}.data`).extend(
    withSuspense(),
  )

  const track = subscribe(data.suspended)
  expect(track).toBeCalledTimes(1)
  await wrap(sleep())
  expect(track).toBeCalledTimes(2)
  expect(track).toBeCalledWith(0)

  param.set(1)
  await wrap(sleep())
  expect(track).toBeCalledTimes(3)
  expect(track).toBeCalledWith(1)
})

test('withSuspenseInit callback', async () => {
  const data = atom<number>(() => null as never).extend(
    withSuspenseInit(async () => {
      await sleep()
      return 1
    }),
  )

  expect(() => data()).toThrowError(Promise)
  await wrap(sleep())
  expect(data()).toBe(1)
})

test('withSuspenseInit unwrap', async () => {
  const data = atom(async () => {
    await sleep()
    return 1
  }).extend(withSuspenseInit())

  expect(() => data()).toThrowError(Promise)
  await wrap(sleep())
  expect(data()).toBe(1)
})

test('withSuspenseInit init params', async () => {
  const data = atom(0).extend(
    withSuspenseInit((init, ...params) =>
      params.length ? init : sleep().then(() => 1),
    ),
  )

  context.start(() => {
    expect(() => data()).toThrowError(Promise)
  })
  context.start(() => {
    // @ts-ignore TODO fix "not" types
    expect(() => data.set(1)).not.toThrow()
    expect(data()).toBe(1)
  })
})

const suspenseRetry = async (cb: () => unknown) => {
  while (true) {
    try {
      return cb()
    } catch (error) {
      if (error instanceof Promise) await wrap(error)
      else throw error
    }
  }
}

test('correct handling of conditional suspense computeds', async () => {
  const suspenseAtom = atom(async () => {
    await wrap(sleep())
    return true
  }).extend(withSuspenseInit())

  const otherSuspenseAtom = atom(async () => {
    await wrap(sleep())
    return false
  }).extend(withSuspenseInit())

  const suspenseProxyDep = atom(0)

  const suspenseProxy = computed(() => {
    suspenseProxyDep()
    return suspenseProxyDep() ? otherSuspenseAtom() : suspenseAtom()
  })

  const component = computed(() => {
    return suspenseProxy()
  })

  await wrap(expect(suspenseRetry(component)).resolves.toBe(true))
  suspenseProxyDep.set(1)
  await wrap(expect(suspenseRetry(component)).resolves.toBe(false))

  suspenseProxyDep.set(0)
  await wrap(sleep())
  expect(component()).toBe(true)

  suspenseProxyDep.set(1)
  await wrap(sleep())
  expect(component()).toBe(false)
})

test('correct handling of immediate sync throw of promise', async () => {
  const suspenseDepAtom = atom(async () => {
    await wrap(sleep())
    return true
  }).extend(withSuspenseInit())

  const otherSuspenseAtom = atom(() => {
    if (suspenseDepAtom()) return true
    return wrap(sleep()).then(() => false)
  }).extend(withSuspenseInit())

  await wrap(expect(suspenseRetry(otherSuspenseAtom)).resolves.toBe(true))
})

test('sync-thrown suspense atom healed via .set notifies passive subscribers', async () => {
  const client = computed(async () => {
    await wrap(sleep())
    return 'CLIENT'
  }).extend(withSuspense())

  const query = atom(() => {
    client.suspended()
    return 'initial'
  }).extend(withSuspenseInit())

  const consumer = computed(() => {
    try {
      return query()
    } catch (error) {
      if (error instanceof Promise) return 'PENDING'
      throw error
    }
  })

  const track = subscribe(consumer)
  expect(track).toHaveBeenCalledWith('PENDING')

  await wrap(sleep())
  query.set('DATA')
  notify()
  await wrap(sleep())

  expect(track).toHaveBeenCalledWith('DATA')
})

test('context.reset during a request gives no unhandled rejection', async () => {
  const errors: unknown[] = []
  const onError = (error: unknown) => errors.push(error)
  process.on('unhandledRejection', onError)

  const user = computed(async () => {
    await sleep(5)
    return 'Ann'
  }, 'user').extend(withSuspense())
  try {
    context.start().run(() => {
      expect(() => user.suspended()).toThrow()
      context.reset() // logout
    })
    await wrap(sleep(20))
  } finally {
    process.off('unhandledRejection', onError)
  }
  expect(errors).toEqual([])
})
