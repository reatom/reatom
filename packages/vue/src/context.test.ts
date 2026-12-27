import {
  atom,
  computed,
  context,
  isConnected,
  notify,
  STACK,
} from '@reatom/core'
import { afterEach, expect, test } from 'vitest'
import {
  createApp,
  createSSRApp,
  effectScope,
  h,
  nextTick,
  watchEffect,
} from 'vue'
import { renderToString } from 'vue/server-renderer'

import { createReatomVue, reatomRef, useAction } from './index'

const globalStack = [...STACK]
afterEach(() => {
  STACK.splice(0, STACK.length, ...globalStack)
})

const update = async () => {
  await new Promise((resolve) => setTimeout(resolve))
  await nextTick()
}

for (const cleared of [false, true]) {
  test(`refs follow the context of the app, global context ${cleared ? 'cleared' : 'kept'}`, async () => {
    if (cleared) STACK.length = 0

    const frame = context.start()
    const count = atom(1, 'count')
    const double = computed(() => count() * 2, 'double')
    const app = createApp({})
    app.use(createReatomVue(frame))

    const scope = effectScope()
    let shown = ''
    const { countRef, add } = app.runWithContext(() =>
      scope.run(() => {
        const countRef = reatomRef(count)
        const doubleRef = reatomRef(double)
        watchEffect(() => {
          shown = `${countRef.value}, ${doubleRef.value}`
        })
        return { countRef, add: useAction(() => count.set((n) => n + 1)) }
      }),
    )!
    expect(shown).toBe('1, 2')

    add()
    await update()
    expect(shown).toBe('2, 4')

    countRef.value = 10
    await update()
    expect(shown).toBe('10, 20')
    expect(frame.run(count)).toBe(10)

    scope.stop()
    expect(frame.run(() => isConnected(count))).toBe(false)
  })
}

test('a ref is a dependency of a computed', () => {
  const count = atom(1, 'count')
  const scope = effectScope()
  const countRef = scope.run(() => reatomRef(count))!
  const double = computed(() => countRef.value * 2, 'double')
  const values: number[] = []
  const stop = double.subscribe((value) => values.push(value))
  count.set(2)
  expect(double()).toBe(4)
  stop()
  scope.stop()
})

test('a ref without a provider follows the context of the caller', () => {
  const count = atom(0, 'count')
  const a = context.start()
  const b = context.start()
  a.run(() => count.set(1))
  b.run(() => count.set(2))

  const scope = effectScope()
  const ref = a.run(() => scope.run(() => reatomRef(count)))!
  const double = computed(() => ref.value * 2, 'double')
  const seen: number[] = []
  const stop = b.run(() => double.subscribe((value) => seen.push(value)))
  b.run(() => {
    count.set(7)
    notify()
  })
  expect(seen).toEqual([4, 14])

  b.run(() => (ref.value = 8))
  expect([a.run(count), b.run(count)]).toEqual([1, 8])
  b.run(stop)
  scope.stop()
})

test('a ref of a module shows each server request its own state', async () => {
  const count = atom(0, 'count')
  const scope = effectScope()
  const ref = scope.run(() => reatomRef(count))!

  const pages = [11, 22].map((state) =>
    context.start(() => {
      count.set(state)
      const app = createSSRApp({ render: () => h('p', String(ref.value)) })
      return renderToString(app)
    }),
  )
  expect(await Promise.all(pages)).toEqual(['<p>11</p>', '<p>22</p>'])
  scope.stop()
})

test('a delayed server render without a provider throws', async () => {
  STACK.length = 0
  const count = atom(0, 'count')
  const scope = effectScope()
  let ref: undefined | { value: number }

  const pages = [11, 22].map((state) =>
    context.start(() => {
      count.set(state)
      ref ??= scope.run(() => reatomRef(count))!
      const setup = async () => {
        await new Promise((resolve) => setTimeout(resolve))
        return () => h('p', String(ref!.value))
      }
      const app = createSSRApp({ setup })
      app.config.warnHandler = () => {}
      return renderToString(app)
    }),
  )
  // An error is better than the state of another request.
  for (const page of await Promise.allSettled(pages)) {
    expect(page).toMatchObject({
      status: 'rejected',
      reason: { message: 'missing async stack' },
    })
  }
  scope.stop()
})

test('a server render reads the request state without subscribing', async () => {
  const count = atom(0, 'count')
  for (const value of [1, 2]) {
    const frame = context.start()
    frame.run(count.set, value)
    const app = createSSRApp({
      setup() {
        const ref = reatomRef(count)
        return () => h('p', ref.value)
      },
    }).use(createReatomVue(frame))

    expect(await renderToString(app)).toBe(`<p>${value}</p>`)
    expect(frame.run(() => isConnected(count))).toBe(false)
  }
})
