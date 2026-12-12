import { atom, clearStack, context, sleep, wrap } from '@reatom/core'
import { expect, test } from 'vitest'

import { reatomList } from './reatomList'

test.beforeEach(() => clearStack())

const values = (list: ReturnType<typeof reatomList<string>>) =>
  list.array().map((row) => row.value)

test('reatomList inserts from the source after it is connected', async () => {
  await context.start(async () => {
    const source = atom(['a', 'b'], 'test.source')
    const list = reatomList(() => source(), 'test.list')
    expect(values(list)).toEqual([])

    const unsubscribe = list.subscribe(() => {})
    await wrap(sleep())
    expect(values(list)).toEqual(['a', 'b'])
    unsubscribe()
  })
})

test('reatomList reuses remaining rows across reorder and removal', async () => {
  await context.start(async () => {
    const source = atom(['a', 'b', 'c'], 'test.source')
    const list = reatomList(() => source(), 'test.list')
    const unsubscribe = list.subscribe(() => {})
    await wrap(sleep())

    const [a, b, c] = list.array()
    source.set(['c', 'b', 'a'])
    await wrap(sleep())
    expect(values(list)).toEqual(['c', 'b', 'a'])
    expect(list.array()).toEqual([c, b, a])

    source.set(['c', 'a'])
    await wrap(sleep())
    expect(values(list)).toEqual(['c', 'a'])
    expect(list.array()).toEqual([c, a])

    source.set(['a', 'b', 'c'])
    await wrap(sleep())
    expect(values(list)).toEqual(['a', 'b', 'c'])
    expect(list.array()[0]).toBe(a)
    expect(list.array()[1]).not.toBe(b)
    expect(list.array()[2]).toBe(c)
    unsubscribe()
  })
})

test('reatomList stops following the source after disconnect', async () => {
  await context.start(async () => {
    const source = atom(['a'], 'test.source')
    const list = reatomList(() => source(), 'test.list')
    const unsubscribe = list.subscribe(() => {})
    await wrap(sleep())
    expect(values(list)).toEqual(['a'])

    unsubscribe()
    await wrap(sleep())
    source.set(['a', 'b'])
    await wrap(sleep())
    expect(values(list)).toEqual(['a'])
  })
})
