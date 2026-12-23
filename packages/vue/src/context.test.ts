import { atom, computed, context, isConnected, STACK } from '@reatom/core'
import { afterEach, expect, test } from 'vitest'
import { createApp, effectScope, nextTick, watchEffect } from 'vue'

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
