import {
  afterEach,
  describe,
  expect,
  expectTypeOf,
  test,
  vi,
  viTest,
} from 'test'

import { action, atom, context, notify } from '../../core'
import { wrap } from '../../methods'
import { MAX_SAFE_TIMEOUT, sleep } from '../../utils'
import type { PersistRecord } from '../index'
import {
  reatomPersistWebStorage,
  withLocalStorage,
  withSessionStorage,
} from './localStorage'

const uniqueKey = (label: string) =>
  `local-storage-${label}-${Date.now()}-${Math.random()}`

const createRecord = <State>(data: State): PersistRecord<State> => ({
  data,
  id: 0,
  timestamp: Date.now(),
  to: Date.now() + MAX_SAFE_TIMEOUT,
  version: 0,
})

afterEach(() => {
  vi.restoreAllMocks()
  sessionStorage.clear()
  localStorage.clear()
})

viTest.each([
  {
    storageName: 'localStorage',
    storage: localStorage,
    withStorage: withLocalStorage,
  },
  {
    storageName: 'sessionStorage',
    storage: sessionStorage,
    withStorage: withSessionStorage,
  },
])('basic ($storageName)', ({ storageName, storage, withStorage }) =>
  context.start(() => {
    const key = `test-${storageName}-key`

    storage.setItem(
      key,
      JSON.stringify({
        data: 'test-value',
        id: 1,
        timestamp: Date.now(),
        to: Date.now() + 10000,
        version: 0,
      }),
    )

    const str = atom('', 'str').extend(withStorage(key))

    expect(str()).toBe('test-value')

    str.set('new-value')
    expect(str()).toBe('new-value')

    const persistedValue = storage.getItem(key)
    expect(JSON.parse(persistedValue!).data).toBe('new-value')

    storage.setItem(
      key,
      JSON.stringify({
        data: 'test-value-2',
        id: 2,
        timestamp: Date.now(),
        to: Date.now() + 10000,
        version: 0,
      }),
    )
    expect(str()).not.toBe('test-value-2')
    // TODO
    // withStorage.storageAtom().cache.clear()
    // expect(str()).toBe('test-value-2')
  }),
)

test('storage error handling', () => {
  const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

  // Create a mock storage that throws
  const faultyStorage = {
    getItem: vi.fn(() => {
      throw new Error('Storage error')
    }),
    setItem: vi.fn(() => {
      throw new Error('Storage error')
    }),
    removeItem: vi.fn(() => {
      throw new Error('Storage error')
    }),
  } as any

  const withFaultyStorage = reatomPersistWebStorage('faulty', faultyStorage)

  const testAtom = atom(42, 'faultyStorageTestAtom').extend(
    withFaultyStorage('faulty-key'),
  )

  // Should not throw and use default value
  expect(testAtom()).toBe(42)

  // Should not throw when setting
  testAtom.set(100)
  expect(testAtom()).toBe(100)

  // Should have logged warnings
  expect(consoleSpy).toHaveBeenCalled()

  consoleSpy.mockRestore()
})

test('fromSnapshot and toSnapshot', () => {
  const key = 'test-map-key'

  localStorage.setItem(
    key,
    JSON.stringify({
      data: [
        ['a', 1],
        ['b', 2],
      ],
      id: 1,
      timestamp: Date.now(),
      to: Date.now() + 10000,
      version: 0,
    }),
  )

  const mapAtom = atom(new Map<string, number>(), 'mapAtom').extend(
    withLocalStorage({
      key,
      toSnapshot: (map) => Array.from(map.entries()),
      fromSnapshot: (entries) => {
        expectTypeOf(entries).toEqualTypeOf<[string, number][]>()
        return new Map(entries)
      },
    }),
  )

  expect(mapAtom()).toBeInstanceOf(Map)
  expect(mapAtom().get('a')).toBe(1)
  expect(mapAtom().get('b')).toBe(2)

  mapAtom.set(new Map([['c', 3]]))
  expect(mapAtom().get('c')).toBe(3)

  const persistedValue = localStorage.getItem(key)
  expect(JSON.parse(persistedValue!).data).toEqual([['c', 3]])
})

test('saving a list does not run the actions of its items', () => {
  const key = uniqueKey('models')
  const remove = vi.fn()
  const makeTodo = (id: number) => ({
    id,
    remove: action(() => remove(id), `todo#${id}.remove`),
  })
  const todos = atom<ReturnType<typeof makeTodo>[]>([], 'savedTodos').extend(
    withLocalStorage(key),
  )

  todos.set([makeTodo(1), makeTodo(2)])
  notify()

  expect(JSON.parse(localStorage.getItem(key)!).data).toEqual([
    { id: 1 },
    { id: 2 },
  ])
  expect(remove).toHaveBeenCalledTimes(0)
})

test('localStorage deletion events invalidate subscribers', () => {
  const key = uniqueKey('clear')
  const storedRecord = createRecord('stored')
  localStorage.setItem(key, JSON.stringify(storedRecord))
  const target = atom('initial', 'localStorageClearAtom').extend(
    withLocalStorage(key),
  )
  const unsubscribe = target.subscribe(() => {})
  notify()

  expect(target()).toBe('stored')

  localStorage.removeItem(key)
  globalThis.dispatchEvent(
    new StorageEvent('storage', {
      key,
      oldValue: JSON.stringify(storedRecord),
      newValue: null,
      storageArea: localStorage,
    }),
  )

  unsubscribe()
  expect(target()).toBe('initial')
})

test('localStorage propagates a reset to undefined from another tab', () => {
  const key = uniqueKey('undefined')
  localStorage.setItem(
    key,
    JSON.stringify(createRecord<string | undefined>('stored')),
  )
  const target = atom<string | undefined>(
    'initial',
    'localStorageUndefinedAtom',
  ).extend(withLocalStorage(key))
  const unsubscribe = target.subscribe(() => {})
  notify()

  expect(target()).toBe('stored')

  // `JSON.stringify` drops the `data` key of a record holding `undefined`.
  const newValue = JSON.stringify({
    ...createRecord<string | undefined>(undefined),
    timestamp: Date.now() + 1,
  })
  expect(JSON.parse(newValue)).not.toHaveProperty('data')
  localStorage.setItem(key, newValue)
  globalThis.dispatchEvent(
    new StorageEvent('storage', {
      key,
      newValue,
      storageArea: localStorage,
    }),
  )

  unsubscribe()
  expect(target()).toBeUndefined()
})

test('localStorage ignores malformed storage events', () => {
  const key = uniqueKey('malformed')
  let storageHandler: ((event: StorageEvent) => void) | undefined
  const originalAddEventListener = globalThis.addEventListener.bind(globalThis)
  vi.spyOn(globalThis, 'addEventListener').mockImplementation(
    (
      type: string,
      listener: EventListenerOrEventListenerObject | null,
      options?: boolean | AddEventListenerOptions,
    ) => {
      if (listener === null) return
      if (type === 'storage' && typeof listener === 'function') {
        storageHandler = (event) => listener(event)
      }
      return originalAddEventListener(type, listener, options)
    },
  )
  const target = atom('initial', 'localStorageMalformedAtom').extend(
    withLocalStorage(key),
  )
  const unsubscribe = target.subscribe(() => {})
  notify()

  expect(storageHandler).toBeDefined()
  let thrown: unknown
  try {
    storageHandler?.(
      new StorageEvent('storage', {
        key,
        newValue: '{broken',
        storageArea: localStorage,
      }),
    )
  } catch (error) {
    thrown = error
  }
  expect(thrown).toBeUndefined()

  unsubscribe()
  expect(target()).toBe('initial')
})

describe('a record that another tab changed', () => {
  const write = (key: string, data: unknown) => {
    const newValue = JSON.stringify({
      ...createRecord(data),
      id: Math.random(),
    })
    localStorage.setItem(key, newValue)
    return () =>
      dispatchEvent(
        new StorageEvent('storage', {
          key,
          newValue,
          storageArea: localStorage,
        }),
      )
  }
  const save = (key: string, data: unknown) => write(key, data)()

  test('a write without subscribers keeps the change of the other tab', () => {
    const key = uniqueKey('cart')
    const cart = atom<Array<string>>([], 'cart').extend(withLocalStorage(key))
    const add = (item: string) => cart.set((items) => [...items, item])

    add('milk')
    save(key, ['milk', 'bread'])
    add('eggs')
    expect(cart()).toEqual(['milk', 'bread', 'eggs'])
    expect(JSON.parse(localStorage.getItem(key)!).data).toEqual(cart())
  })

  test('a new subscriber gets the change of the other tab', async () => {
    const key = uniqueKey('theme')
    const theme = atom('light', 'theme').extend(withLocalStorage(key))
    theme.set('dark')
    save(key, 'blue')

    const unsubscribe = theme.subscribe(() => {})
    await wrap(sleep())
    expect(theme()).toBe('blue')
    unsubscribe()
  })

  test('an own write stays when an older event comes late', async () => {
    const key = uniqueKey('late')
    const theme = atom('light', 'theme').extend(withLocalStorage(key))
    const unsubscribe = theme.subscribe(() => {})
    await wrap(sleep())
    const older = JSON.stringify({ ...createRecord('blue'), timestamp: 1 })
    const state = { dark: true }
    const settings = atom<object>({}, 'settings').extend(
      withLocalStorage(`${key}-object`),
    )
    theme.set('dark')
    settings.set(state)
    for (const each of [key, `${key}-object`])
      dispatchEvent(
        new StorageEvent('storage', {
          key: each,
          newValue: older,
          storageArea: localStorage,
        }),
      )
    await wrap(sleep())
    expect(theme()).toBe('dark')
    expect(settings()).toBe(state)
    unsubscribe()
  })

  test('a new subscriber gets a record that was missing before', async () => {
    const key = uniqueKey('missing')
    const theme = atom('light', 'theme').extend(withLocalStorage(key))
    expect(theme()).toBe('light')
    save(key, 'blue')
    const unsubscribe = theme.subscribe(() => {})
    await wrap(sleep())
    expect(theme()).toBe('blue')
    unsubscribe()
  })

  test.each([false, true])(
    'an expired record of another tab is ignored (a write before: %s)',
    (isWritten) => {
      const key = uniqueKey('expired')
      const count = atom(0, 'count').extend(withLocalStorage(key))
      count.set(1)
      if (isWritten) count.set((state) => state)
      const expired = { ...createRecord(5), to: Date.now() - 1 }
      localStorage.setItem(key, JSON.stringify(expired))
      count.set((state) => state + 10)
      expect(count()).toBe(11)
    },
  )

  test('a record that could not be saved is not replaced by the old one', () => {
    const key = uniqueKey('quota')
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const cart = atom<Array<string>>([], 'cart').extend(withLocalStorage(key))
    cart.set(['milk'])
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    cart.set((items) => [...items, 'bread'])
    cart.set((items) => [...items, 'eggs'])
    expect(cart()).toEqual(['milk', 'bread', 'eggs'])
  })

  test('a write before the event keeps the change of the other tab', () => {
    const key = uniqueKey('early')
    const cart = atom<Array<string>>([], 'cart').extend(withLocalStorage(key))
    cart.set(['milk'])
    const deliver = write(key, ['milk', 'bread'])
    cart.set((items) => [...items, 'eggs'])
    deliver()
    expect(cart()).toEqual(['milk', 'bread', 'eggs'])
  })

  test('a late event does not show an older value', async () => {
    const key = uniqueKey('order')
    const theme = atom('light', 'theme').extend(withLocalStorage(key))
    const seen: Array<string> = []
    const unsubscribe = theme.subscribe((state) => seen.push(state))
    await wrap(sleep(2))
    const deliverOld = write(key, 'old')
    await wrap(sleep(2))
    theme.set('own')
    await wrap(sleep(2))
    const deliverFresh = write(key, 'fresh')
    deliverOld()
    deliverFresh()
    await wrap(sleep(2))
    expect(seen).not.toContain('old')
    expect(seen.at(-1)).toBe('fresh')
    unsubscribe()
  })

  test('a broken record does not stop the listener', async () => {
    const key = uniqueKey('broken')
    localStorage.setItem(key, '{broken')
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const theme = atom('light', 'theme').extend(withLocalStorage(key))
    const unsubscribe = theme.subscribe(() => {})
    await wrap(sleep())
    save(key, 'blue')
    await wrap(sleep())
    expect(theme()).toBe('blue')
    unsubscribe()
  })

  test('no listener stays after the last subscriber', async () => {
    const add = vi.spyOn(globalThis, 'addEventListener')
    const remove = vi.spyOn(globalThis, 'removeEventListener')
    const theme = atom('light', 'theme').extend(
      withLocalStorage(uniqueKey('listener')),
    )
    theme.set('dark')
    const unsubscribe = theme.subscribe(() => {})
    await wrap(sleep())
    unsubscribe()
    await wrap(sleep())
    const count = (mock: typeof add | typeof remove) =>
      mock.mock.calls.filter(([type]) => type === 'storage').length
    expect(count(add)).toBe(1)
    expect(count(remove)).toBe(1)
  })

  describe('that this version of the app cannot read', () => {
    const isNumber = (value: unknown): value is number =>
      typeof value === 'number'
    const options = {
      codec: {
        fromSnapshot: (value: unknown) => {
          if (!isNumber(value)) throw new Error('unreadable')
          return value
        },
      },
      schema: {
        schema: {
          '~standard': {
            version: 1,
            vendor: 'test',
            validate: (value: unknown) =>
              isNumber(value) ? { value } : { issues: [{ message: 'bad' }] },
          },
        } as const,
      },
    }
    const stored = (key: string) => JSON.parse(localStorage.getItem(key)!).data

    test.each([
      ['codec', false],
      ['codec', true],
      ['schema', false],
      ['schema', true],
    ] as const)(
      'keeps the good value here and the newer record there (%s, subscribed: %s)',
      async (kind, isSubscribed) => {
        vi.spyOn(console, 'warn').mockImplementation(() => {})
        vi.spyOn(console, 'log').mockImplementation(() => {})
        const key = uniqueKey(`newer-${kind}-${isSubscribed}`)
        const count = atom(0, 'count').extend(
          withLocalStorage({ key, ...options[kind] }),
        )
        if (isSubscribed) count.subscribe(() => {})
        await wrap(sleep())
        count.set(2)
        await wrap(sleep(2))

        save(key, 'two')
        await wrap(sleep(2))
        count.set((state) => state + 1)
        expect(count()).toBe(3)
        await wrap(sleep(2))
        expect(count()).toBe(3)
        expect(stored(key)).toBe('two')

        // The other tab writes a value that this version knows.
        save(key, 7)
        await wrap(sleep(2))
        count.set((state) => state + 1)
        expect(count()).toBe(8)
        expect(stored(key)).toBe(8)
      },
    )

    test.each([true, false])(
      'saves again after the record is removed (subscribed: %s)',
      async (isSubscribed) => {
        vi.spyOn(console, 'warn').mockImplementation(() => {})
        vi.spyOn(console, 'log').mockImplementation(() => {})
        const key = uniqueKey(`newer-removed-${isSubscribed}`)
        const count = atom(0, 'count').extend(
          withLocalStorage({ key, ...options.codec }),
        )
        const unsubscribe = count.subscribe(() => {})
        await wrap(sleep())
        count.set(2)
        await wrap(sleep(2))
        save(key, 'two')
        await wrap(sleep(2))
        if (!isSubscribed) unsubscribe()
        await wrap(sleep())
        count.set(3)
        expect(stored(key)).toBe('two')

        localStorage.removeItem(key)
        count.set(4)
        expect(count()).toBe(4)
        expect(stored(key)).toBe(4)
        count.set(5)
        expect(stored(key)).toBe(5)
      },
    )

    test('the first record still throws', () => {
      const key = uniqueKey('newer-first')
      write(key, 'two')
      const count = atom(0, 'count').extend(
        withLocalStorage({ key, ...options.codec }),
      )
      expect(() => count()).toThrow('unreadable')
    })
  })
})

test('a value that the app stored before without a record gives no error', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const key = uniqueKey('old-value')
  localStorage.setItem(key, JSON.stringify('dark'))

  const theme = atom('light', key).extend(withLocalStorage(key))

  expect(theme()).toBe('light')
  theme.set('dark')
  notify()
  expect(JSON.parse(localStorage.getItem(key)!).data).toBe('dark')
  expect(warn).not.toHaveBeenCalled()
})
