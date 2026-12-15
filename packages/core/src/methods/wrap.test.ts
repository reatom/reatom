import { expect, expectTypeOf, test } from 'test'

import { action, atom, computed, context } from '../core'
import { sleep } from '../utils'
import { getStackTrace } from './'
import { _wrapVar, wrap } from './wrap'

test('wrap captures the decorator only from its own frame', () => {
  let nested = action(() => wrap(() => 'nested'))
  let [direct, indirect] = _wrapVar.run(
    (callback) => () => 'decorated ' + callback(),
    () => [wrap(() => 'direct'), nested()] as const,
  )

  expect(direct()).toBe('decorated direct')
  expect(indirect()).toBe('nested')
  expect(wrap(() => 'outside')()).toBe('outside')
})

test('async frame stack', async () => {
  const name = 'asyncStack'
  const getTrace = () =>
    getStackTrace()
      .replaceAll(`${name}.`, '')
      .replace(/\[#\d*\]/g, '')

  const a0 = atom(0, `${name}.a0`)
  const a1 = computed(() => {
    return a0() + 1
  }, `${name}.a1`)
  const a2 = computed(() => a1() + 1, `${name}.a2`)

  const logs: Array<string> = []

  await wrap(
    new Promise<void>((resolve, reject) => {
      computed(async () => {
        try {
          const v = a2()

          await wrap(sleep())

          if (v < 5) a0.set(v)
          else resolve()
        } catch (error) {
          reject(error)
        }
      }, `${name}.loop`).subscribe()

      computed(() => {
        try {
          logs.push(a0() + ' ' + getTrace())
        } catch (error) {
          reject(error)
        }
      }, `${name}.log`).subscribe()
    }),
  )

  expect(logs).toEqual([
    `
0 ─log
 └─ a0`.trim(),
    `
2 ─log
 └─ a0
    └─ loop
       └─ a2
          └─ a1
             └─ a0`.trim(),
    `
4 ─log
 └─ a0
    └─ loop
       └─ a2
          └─ a1
             └─ a0
                └─ loop
                   └─ a2
                      └─ a1
                         └─ a0`.trim(),
  ])

  expect(context().pubs).toEqual([null])
  expect(context().subs.length).toBe(0)
})

test('types', () => {
  let onEvent = (cb?: (name: string) => void) => cb

  onEvent(
    wrap((value) => {
      expectTypeOf(value).toBeString()
    }),
  )

  let cbWithGeneric = <T extends string | number>(value: T): T => value
  let wrapWithGeneric = wrap(cbWithGeneric)

  let genericParams: Parameters<typeof wrapWithGeneric>

  expectTypeOf(genericParams!).toEqualTypeOf<[string | number]>()
})
