import { expectTypeOf, test } from 'test'

import { atom } from './'
import { withActions } from './actions'

// These tests pin the CURRENT, broken behavior of #1112, like `test.fails`
// does for runtime tests (type tests can't use `test.fails`). Each marked line
// shows what should happen instead. Once generics survive `withActions`, these
// tests fail: flip each marked line to the expected assertion.

test('withActions erases a generic method of a record (#1112)', () => {
  const box = atom(0, 'box').extend(
    withActions({
      id: <T extends string | number>(value: T): T => value,
    }),
  )

  // Expected: `.toBeString()` and `.toBeNumber()`
  expectTypeOf(box.id('x')).toBeAny()
  expectTypeOf(box.id(1)).toBeAny()
})

test('withActions erases a generic method of a factory (#1112)', () => {
  const box = atom(0, 'box').extend(
    withActions(() => ({
      id: <T extends string | number>(value: T): T => value,
    })),
  )

  // Expected: `.toBeString()` and `.toBeNumber()`
  expectTypeOf(box.id('x')).toEqualTypeOf<string | number>()
  expectTypeOf(box.id(1)).toEqualTypeOf<string | number>()
})

test('withActions accepts params that break a generic constraint (#1112)', () => {
  const callbacks = atom<Array<() => void>>([], 'callbacks').extend(
    withActions((target) => ({
      push: <T extends (...args: any[]) => void>(
        callback: T,
        ...params: Parameters<T>
      ) => target.set((prev) => [...prev, () => callback(...params)]),
    })),
  )

  callbacks.push((value: string) => void value, 'ok')
  // Expected: a type error, `5` is not a `string`
  callbacks.push((value: string) => void value, 5)
})
