import {
  atom,
  clearStack,
  context,
  isConnected,
  reatomListMap,
} from '@reatom/core'
import { expect, test } from 'vitest'

import { reatomList } from './reatomList'

test('mapped rows survive reorder and are released on removal', () => {
  clearStack()
  context.start(() => {
    const source = atom(['a', 'b', 'c'], 'test.source')
    const view = reatomList(source, 'test.view')
    const rows = reatomListMap(view, (value) => ({ value }))
    expect(isConnected(source)).toBe(false)
    const stop = rows.subscribe()
    const [a, b, c] = rows.array()
    source.set(['c', 'b', 'a'])
    expect(rows.array()[0]).toBe(c)
    expect(rows.array()[1]).toBe(b)
    expect(rows.array()[2]).toBe(a)

    source.set(['c', 'a'])
    expect(rows.array().map((row) => row.value)).toEqual(['c', 'a'])
    source.set(['a', 'b', 'c'])
    expect(rows.array()[0]).toBe(a)
    expect(rows.array()[1]).not.toBe(b)
    expect(rows.array()[2]).toBe(c)
    stop()
    expect(isConnected(source)).toBe(false)
  })
})
