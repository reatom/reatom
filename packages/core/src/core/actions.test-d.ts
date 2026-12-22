import { expectTypeOf, test } from 'test'

import { withAsync } from '../async'
import { withAbort, withCallHook } from '../extensions'
import { action, type Atom, atom } from './'
import { withActions } from './actions'

const overloaded: {
  (value: number): number
  (value: string): string
} = (value: any) => value

test('withActions keeps a generic method of a record (#1112)', () => {
  const box = atom(0, 'box').extend(
    withActions({
      id: <T extends string | number>(value: T): T => value,
    }),
  )

  expectTypeOf(box.id('x')).toBeString()
  expectTypeOf(box.id(1)).toBeNumber()
})

test('withActions keeps a generic method of a factory (#1112)', () => {
  const box = atom(0, 'box').extend(
    withActions(() => ({
      id: <T extends string | number>(value: T): T => value,
    })),
  )

  expectTypeOf(box.id('x')).toBeString()
  expectTypeOf(box.id(1)).toBeNumber()
})

test('withActions rejects params that break a generic constraint (#1112)', () => {
  const callbacks = atom<Array<() => void>>([], 'callbacks').extend(
    withActions((target) => ({
      push: <T extends (...args: any[]) => void>(
        callback: T,
        ...params: Parameters<T>
      ) => target.set((prev) => [...prev, () => callback(...params)]),
    })),
  )

  callbacks.push((value: string) => void value, 'ok')
  // @ts-expect-error `5` is not a `string`
  callbacks.push((value: string) => void value, 5)
})

test('withActions keeps overloads, optional and rest params, async generics', () => {
  const methods = {
    overloaded,
    optional: (value?: number) => value,
    rest: (head: string, ...tail: number[]) => [head, tail] as const,
    async: async <T>(value: T) => value,
  }
  const record = atom(0, 'record').extend(withActions(methods))
  const factory = atom(0, 'factory').extend(withActions(() => methods))

  for (const box of [record, factory]) {
    expectTypeOf(box.overloaded(1)).toEqualTypeOf<number>()
    expectTypeOf(box.overloaded('')).toEqualTypeOf<string>()
    // @ts-expect-error no overload for a boolean
    box.overloaded(true)

    expectTypeOf(box.optional()).toEqualTypeOf<number | undefined>()
    expectTypeOf(box.rest('', 1, 2)).toEqualTypeOf<
      readonly [string, number[]]
    >()
    // @ts-expect-error the tail has only numbers
    box.rest('', '')

    const value: number = 1
    expectTypeOf(box.async(value)).toEqualTypeOf<Promise<number>>()
  }
})

test('withActions does not narrow return types to literals', () => {
  const record = atom(0, 'record').extend(withActions({ one: () => 1 }))
  const factory = atom(0, 'factory').extend(
    withActions(() => ({ one: () => 1 })),
  )

  expectTypeOf(record.one()).toEqualTypeOf<number>()
  expectTypeOf(factory.one()).toEqualTypeOf<number>()
})

test('withActions accepts a union of a record and a factory', () => {
  type Methods = { double: (value: number) => number }
  const methods: Methods = { double: (value) => value * 2 }
  const options = methods as Methods | ((target: Atom<number>) => Methods)
  const box = atom(0, 'box').extend(withActions(options))

  expectTypeOf(box.double(1)).toEqualTypeOf<number>()
})

test('withActions does not copy own properties of a method', () => {
  const save = action(async (id: string) => id.length).extend(withAsync())
  const box = atom(0, 'box').extend(withActions({ save }))

  expectTypeOf(box.save('')).toEqualTypeOf<Promise<number>>()
  // @ts-expect-error the new action has no `withAsync` extension
  box.save.pending

  const either = save as
    typeof save | (((id: string) => Promise<number>) & { label: string })
  const union = atom(0, 'union').extend(withActions({ save: either }))
  // @ts-expect-error the same for a union of methods
  void ('pending' in union.save && union.save.pending())
})

test('withActions keeps call signatures after extend', () => {
  const box = atom(0, 'box').extend(
    withActions({
      id: <T extends string | number>(value: T): T => value,
      overloaded,
    }),
  )
  const id = box.id.extend(withAbort()).extend(withCallHook(() => {}))

  expectTypeOf(id('x')).toBeString()
  expectTypeOf(id.abort).toBeFunction()
  expectTypeOf(box.overloaded.extend(withAbort())(1)).toEqualTypeOf<number>()
})
