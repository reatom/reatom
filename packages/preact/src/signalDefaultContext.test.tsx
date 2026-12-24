import '@preact/signals'
import { effect as preactEffect } from '@preact/signals-core'
import { atom, computed, context, wrap } from '@reatom/core'
import { render } from 'preact'
import { expect, test } from 'vitest'

import { toPreact } from './signal'

// These tests keep the default context, so there is no `clearStack` here.

test('the default context keeps its own state next to a subscribed context', () => {
  const count = atom(0, 'count')
  const signal = toPreact(count)
  const own = context.start()
  own.run(() => count.set(10))
  count.set(20)

  const dispose = own.run(() => preactEffect(() => void signal.value))
  expect(signal.value).toBe(20)
  signal.value = 22
  expect([own.run(count), count()]).toEqual([10, 22])
  own.run(dispose)
})

test('buttons of two roots change only their own context', async () => {
  const count = atom(0, 'count')
  const own = context.start()
  own.run(() => count.set(1))
  count.set(2)

  const roots = [own, context()].map((frame) => {
    const root = document.createElement('div')
    document.body.append(root)
    const add = () => {
      toPreact(count).value++
    }
    frame.run(() =>
      render(
        // The default context needs no `wrap`.
        <button onClick={frame === own ? wrap(add, own) : add}>
          {toPreact(count)}
        </button>,
        root,
      ),
    )
    return root
  })
  const click = async (root: Element) => {
    root.querySelector('button')!.click()
    await new Promise((resolve) => setTimeout(resolve, 50))
    return [own.run(count), count()]
  }

  expect(await click(roots[1]!)).toEqual([1, 3])
  expect(await click(roots[0]!)).toEqual([2, 3])
  for (const root of roots) {
    render(null, root)
    root.remove()
  }
})

test('the default context reads its own state after another root', () => {
  const count = atom(0, 'count')
  const double = computed(() => count() * 2, 'double')
  const own = context.start()
  own.run(() => count.set(10))

  const dispose = own.run(() =>
    preactEffect(() => void [toPreact(count).value, toPreact(double).value]),
  )
  expect([toPreact(count).value, toPreact(double).value]).toEqual([0, 0])
  toPreact(count).value++
  expect([own.run(count), count()]).toEqual([10, 1])
  own.run(dispose)
})
