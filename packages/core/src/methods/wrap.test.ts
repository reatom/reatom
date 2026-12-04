import { expect, expectTypeOf, test } from 'test'

import { action, atom, computed, context } from '../core'
import { sleep } from '../utils'
import { getStackTrace } from './'
import { wrap } from './wrap'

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

test('wrap restores the frame when queueMicrotask is batched', async () => {
  let originalQueueMicrotask = globalThis.queueMicrotask
  let pending: Array<() => void> = []
  globalThis.queueMicrotask = (task) => {
    pending.push(task)
  }

  try {
    let count = atom(0, 'batchedQueueMicrotask.count')
    await wrap(
      action(async () => {
        let value = await wrap(Promise.resolve(1))
        count.set(value)
      }, 'batchedQueueMicrotask')(),
    )
    expect(count()).toBe(1)
  } finally {
    globalThis.queueMicrotask = originalQueueMicrotask
    for (let task of pending) originalQueueMicrotask(task)
  }
})

test('wrap returns a built-in Promise and restores the frame when global Promise.then is delayed', async () => {
  let nativePromise: PromiseConstructor = Object.getPrototypeOf(
    (async () => {})(),
  ).constructor
  let originalPromise = globalThis.Promise

  class DelayedPromise<T> extends originalPromise<T> {
    override then(onFulfilled?: any, onRejected?: any): any {
      return super.then(
        onFulfilled &&
          ((value: T) =>
            originalPromise.resolve().then(() => onFulfilled(value))),
        onRejected &&
          ((error: unknown) =>
            originalPromise.resolve().then(() => onRejected(error))),
      )
    }
  }

  globalThis.Promise = DelayedPromise as PromiseConstructor

  try {
    let wrapped = wrap(nativePromise.resolve(1))
    expect(Object.getPrototypeOf(wrapped).constructor).toBe(nativePromise)

    let count = atom(0, 'delayedPromise.count')
    await wrap(
      action(async () => {
        let value = await wrap(nativePromise.resolve(1))
        count.set(value)
      }, 'delayedPromise')(),
    )
    expect(count()).toBe(1)
  } finally {
    globalThis.Promise = originalPromise
  }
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
