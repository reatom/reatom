import { expect, test, vi } from 'test'

import { withAsync, withAsyncData } from '../async'
import { action, addGlobalExtension, EXTENSIONS } from '../core'
import { wrap } from '../methods'
import { noop, sleep } from '../utils'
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
