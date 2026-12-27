import { expectTypeOf, test } from 'test'

import { withAsync } from '../async'
import { withCallHook } from '../extensions'
import { action, atom } from './'
import { withActions } from './actions'

test('withActions checks a queued callback against its arguments (#1112)', () => {
  const queue = atom<Array<() => void>>([]).extend(
    withActions((target) => ({
      push: <T extends (...args: any[]) => void>(
        cb: T,
        ...args: Parameters<T>
      ) => target.set((prev) => [...prev, () => cb(...args)]),
    })),
  )
  const push = queue.push.extend(withCallHook(() => {}))
  push((value: string) => value.toUpperCase(), 'ok')
  // @ts-expect-error the callback needs a string
  push((value: string) => value.toUpperCase(), 5)
})

test('withActions does not admit a payload its subscriber cannot handle', () => {
  function echo(value: number): number
  function echo(value: string): string
  function echo(value: number | string) {
    return value
  }
  const box = atom(0).extend(withActions({ echo, id: <T>(x: T) => x }))

  box.echo.subscribe((value: string) => value.toUpperCase())
  expectTypeOf(box.echo('ok')).toBeString()
  // @ts-expect-error only the last overload is visible to the subscriber
  box.echo(1)

  expectTypeOf([1, 2].map(box.id)).toExtend<number[]>()
})

test('method overloads cannot widen the subscriber input either', () => {
  const methods: {
    echo(x: string | number): string | number
    echo(x: string): string
  } = { echo: (x: any) => x }
  const box = atom(0).extend(withActions(methods))
  box.echo.subscribe((value: string) => value.toUpperCase())
  // @ts-expect-error a string-only listener cannot handle numbers
  box.echo(1)
})

test('withActions does not copy own properties of a method', () => {
  const save = action(async (id: string) => id.length).extend(withAsync())
  const box = atom(0, 'box').extend(withActions({ save }))

  expectTypeOf(box.save('')).toEqualTypeOf<Promise<number>>()
  // @ts-expect-error the new action has no `withAsync` extension
  box.save.pending

  const either = save as typeof save | ((id: string) => Promise<number>)
  const union = atom(0, 'union').extend(withActions({ save: either }))
  // @ts-expect-error the same for a union of methods
  void ('pending' in union.save && union.save.pending())
})
