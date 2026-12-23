import { expect, test, vi } from 'test'

import { withAsync, withAsyncData } from '../async'
import { action, addGlobalExtension, atom, EXTENSIONS } from '../core'
import { wrap } from '../methods'
import { noop, sleep } from '../utils'
import { withAbort } from './withAbort'
import { withCallHook } from './withChangeHook'

const lazyHelpers = [
  'ready',
  'onReject',
  'params',
  'retry',
  'abort',
  'reset',
] as const

const isCreated = (target: object, key: string) =>
  'value' in Object.getOwnPropertyDescriptor(target, key)!

test('a helper is one stable instance with its usual name', () => {
  const query = action(async () => 1, 'lazyName').extend(withAsyncData())

  expect(lazyHelpers.map((key) => query[key].name)).toEqual([
    'lazyName.ready',
    'lazyName.onReject',
    'lazyName._params',
    'lazyName.retry',
    'lazyName._abort',
    'lazyName.reset',
  ])
  expect(query.data.reset.name).toBe('lazyName.data.reset')
  for (const key of lazyHelpers) expect(query[key]).toBe(query[key])
  expect(Object.keys(query)).toEqual(expect.arrayContaining([...lazyHelpers]))
})

test('a helper first read in flight follows the running query', async () => {
  const query = action(async (fail: boolean) => {
    await wrap(sleep())
    if (fail) throw new Error('fail')
  }, 'lazyInFlight').extend(withAsync())

  query(true).catch(noop)
  expect(query.ready()).toBe(false)
  const onReject = vi.fn()
  query.onReject.extend(withCallHook(({ error }) => onReject(error.message)))

  await wrap(sleep(5))
  expect(query.ready()).toBe(true)
  expect(query.pending()).toBe(0)
  expect(onReject.mock.calls).toEqual([['fail']])
})

test('global extensions see the same helpers as with eager creation', () => {
  const create = (name: string) =>
    action(async () => 1, name).extend(withAsyncData())
  const seen: string[] = []

  const before = create('lazyBefore')
  addGlobalExtension((target) => {
    seen.push(target.name)
    return target
  })
  try {
    for (const key of lazyHelpers) before[key]
    before.data.reset
    expect(seen).toEqual([])
    expect(EXTENSIONS).toHaveLength(1)

    create('lazyAfter')
    expect(seen).toEqual(
      expect.arrayContaining([
        'lazyAfter.ready',
        'lazyAfter.onReject',
        'lazyAfter._params',
        'lazyAfter.retry',
        'lazyAfter._abort',
        'lazyAfter.reset',
        'lazyAfter.data.reset',
      ]),
    )
  } finally {
    EXTENSIONS.pop()
  }
})

test('a helper keeps the rules of a regular property', async () => {
  const query = action(async () => {
    throw new Error('fail')
  }, 'lazyProperty').extend(withAsync())

  expect(() => query.extend(() => ({ retry: 1 }))).toThrow(
    'extension can not override existing methods: retry',
  )
  expect(() => query.extend(withAsync())).toThrow(
    'extension can not override existing methods: ready',
  )

  const other = action(async () => {
    throw new Error('fail')
  }, 'lazyAssign').extend(withAsync())
  const replaced: any = vi.fn()
  other.onReject = replaced
  expect(isCreated(other, 'onReject')).toBe(true)
  other().catch(noop)
  await wrap(sleep())
  // the query reports to its own action, not to the assigned value
  expect(replaced).not.toBeCalled()
  expect(other.error()?.message).toBe('fail')

  const spied = action(async () => 1, 'lazySpy').extend(withAsync())
  const spy = vi.spyOn(spied, 'retry').mockReturnValue(Promise.resolve(2))
  expect(await wrap(spied.retry())).toBe(2)
  expect(spy).toBeCalledTimes(1)
})

test('withAbort returns its action to a custom extension', () => {
  const query = action(async () => 1, 'lazyAbort').extend((target) => {
    const { abort } = withAbort()(target)
    return { abort: action(() => abort('cancelled'), 'lazyAbort.cancel') }
  })

  expect(query.abort.name).toBe('lazyAbort.cancel')
})

test('helpers are plain properties when a global extension is registered', () => {
  addGlobalExtension((target) => target)
  try {
    const query = action(async () => 1, 'lazyPlain').extend(withAsyncData())
    for (const key of lazyHelpers) expect(isCreated(query, key)).toBe(true)
    expect(isCreated(query.data, 'reset')).toBe(true)
  } finally {
    EXTENSIONS.pop()
  }
})

test('a late helper keeps the name from the creation of the query', () => {
  const query = action(async () => 1, 'lazyRename').extend(withAsyncData())
  Object.defineProperty(query, 'name', { value: 'other' })
  Object.defineProperty(query.data, 'name', { value: 'other' })

  expect(query.retry.name).toBe('lazyRename.retry')
  expect(query.abort.name).toBe('lazyRename._abort')
  expect(query.reset.name).toBe('lazyRename.reset')
  expect(query.data.reset.name).toBe('lazyRename.data.reset')
})

test('an extension can assign a helper and remove itself', () => {
  const query = action(async () => 1, 'lazyOneShot')
  addGlobalExtension((target) => {
    if (target.name === 'lazyOneShot.retry') {
      Object.assign(query, { retry: target })
      EXTENSIONS.pop()
    }
    return target
  })

  expect(query.extend(withAsyncData()).retry.name).toBe('lazyOneShot.retry')
  expect(EXTENSIONS).toHaveLength(0)
})

// The conversion of a custom name is the only user code that runs while a late
// helper is created. `onName` gets the number of the conversion.
const createWithCustomName = (onName: (call: number) => void) => {
  let calls = 0
  const query = action(async () => 1, 'lazyCustom')
  Object.defineProperty(query, 'name', {
    value: {
      toString() {
        onName(++calls)
        return 'lazyCustom'
      },
    },
  })
  const extended = query.extend(withAsync())
  calls = 0
  return extended
}

const trackCreated = () => {
  const seen: string[] = []
  addGlobalExtension((target) => {
    seen.push(target.name)
    return target
  })
  return seen
}

test('only the late helper skips global extensions, not atoms of user code', () => {
  let active = false
  const query = createWithCustomName((call) => {
    if (active && call === 1) atom(0, 'lazyUserAtom')
  })
  const seen = trackCreated()
  try {
    active = true
    expect(query.retry.name).toBe('lazyCustom.retry')
    atom(0, 'lazyAfter')
    expect(seen).toEqual(['lazyUserAtom', 'lazyAfter'])
  } finally {
    EXTENSIONS.pop()
  }
})

test('a failed creation of a late helper leaves nothing behind', () => {
  let active = false
  const query = createWithCustomName((call) => {
    if (active && call === 1) throw new Error('name')
  })
  const seen = trackCreated()
  try {
    active = true
    expect(() => query.retry).toThrow('name')
    atom(0, 'lazyAfterError')
    expect(query.retry.name).toBe('lazyCustom.retry')
    expect(seen).toEqual(['lazyAfterError'])
  } finally {
    EXTENSIONS.pop()
  }
})

test('a late helper can be created inside of another one', () => {
  let active = false
  const nested: unknown[] = []
  const query = createWithCustomName((call) => {
    if (!active) return
    if (call === 1) nested.push(query.retry)
    if (call === 2) nested.push(query.ready)
    if (call === 3) atom(0, 'lazyNestedUserAtom')
  })
  const seen = trackCreated()
  try {
    active = true
    const { retry } = query
    expect(nested).toEqual([query.ready, retry])
    expect(query.retry).toBe(retry)
    expect(seen).toEqual(['lazyNestedUserAtom'])
  } finally {
    EXTENSIONS.pop()
  }
})

test.each([
  ['frozen', (list: unknown[]) => Object.freeze(list)],
  [
    'with a read-only length',
    (list: unknown[]) =>
      Object.defineProperty(list, 'length', { writable: false }),
  ],
])('a late helper ignores a registry that is %s', async (_, lock) => {
  // A lock is permanent, so it needs a separate copy of the library
  const original = globalThis.__REATOM
  globalThis.__REATOM = undefined
  vi.resetModules()
  try {
    const lib = await import('../index')
    expect(lib.EXTENSIONS).not.toBe(EXTENSIONS)
    const query = lib
      .action(async () => 1, 'lazyLocked')
      .extend(lib.withAsyncData())
    const seen: string[] = []
    lib.addGlobalExtension((target) => {
      seen.push(target.name)
      return target
    })
    lock(lib.EXTENSIONS)

    expect(query.retry.name).toBe('lazyLocked.retry')
    expect(seen).toEqual([])
    expect(lib.EXTENSIONS).toHaveLength(1)
    expect(lib.EXTENSIONS[0]).toBeTypeOf('function')
    lib.atom(0, 'lazyLockedAfter')
    expect(seen).toEqual(['lazyLockedAfter'])
  } finally {
    globalThis.__REATOM = original
    vi.resetModules()
  }
})
