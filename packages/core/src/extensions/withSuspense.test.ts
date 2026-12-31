import {
  catalog,
  describe,
  expect,
  reatomCatalog,
  subscribe,
  test,
  vi,
} from 'test'

import { atom, computed, context, isConnected, notify } from '../core'
import { wrap } from '../methods'
import { noop, sleep } from '../utils'
import { withChangeHook } from './withChangeHook'
import { withComputed } from './withComputed'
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

describe('withSuspenseInit and a write during the request', () => {
  type User = null | string
  const setup = () => {
    const request = Promise.withResolvers<User>()
    const user = atom(
      async (): Promise<User> => request.promise,
      'user',
    ).extend(withSuspenseInit())
    const read = () => {
      try {
        return user()
      } catch (error) {
        return error instanceof Promise ? 'loading' : `${error}`
      }
    }
    return { user, read, request }
  }

  test('the answer does not replace the write', async () => {
    const { user, read, request } = setup()
    const track = subscribe(computed(read, 'page'))
    expect(read()).toBe('loading')
    user.set('Ann')
    expect(read()).toBe('Ann')
    request.resolve(null)
    await wrap(sleep())
    expect(read()).toBe('Ann')
    expect(track.mock.calls).toEqual([['loading'], ['Ann']])
  })

  test('the error does not replace the write', async () => {
    const { user, read, request } = setup()
    expect(read()).toBe('loading')
    user.set('Ann')
    request.reject(new Error('401'))
    await wrap(sleep())
    expect(read()).toBe('Ann')
  })

  test('a write before the first read is kept', async () => {
    const { user, read, request } = setup()
    user.set('Ann')
    expect(read()).toBe('Ann')
    request.reject(new Error('401'))
    await wrap(sleep())
    expect(read()).toBe('Ann')
  })

  test('a write in one context keeps the answer in another', async () => {
    const { user, read, request } = setup()
    const [first, second] = [context.start(), context.start()]
    expect(first.run(read)).toBe('loading')
    expect(second.run(read)).toBe('loading')
    first.run(() => user.set('Ann'))
    request.resolve('Bob')
    await wrap(sleep())
    expect(first.run(read)).toBe('Ann')
    expect(second.run(read)).toBe('Bob')
  })

  test('an updater function waits for the initial state', async () => {
    const { user, read, request } = setup()
    expect(() => user.set((name) => `${name}!`)).toThrow()
    request.resolve('Ann')
    await wrap(sleep())
    expect(read()).toBe('Ann')
    user.set((name) => `${name}!`)
    expect(read()).toBe('Ann!')
  })

  test('an updater function during the request does not keep the promise', async () => {
    const { user, read, request } = setup()
    expect(read()).toBe('loading')
    user.set((name) => name)
    request.resolve('Ann')
    await wrap(sleep())
    expect(read()).toBe('Ann')
  })

  test('a write before the first read goes to the next extensions', async () => {
    const hook = vi.fn()
    const user = atom('seed', 'user').extend(
      withSuspenseInit(() => new Promise<string>(noop)),
      withComputed((name) => name.toUpperCase()),
      withChangeHook((name) => hook(name)),
    )
    user.set('Ann')
    expect(user()).toBe('ANN')
    await wrap(sleep())
    expect(hook.mock.calls).toEqual([['ANN']])
  })
})
