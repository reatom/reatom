// @vitest-environment jsdom
import { atom, context, isConnected, notify } from '@reatom/core'
import { expect, test } from 'vitest'
import { createSSRApp, h, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'

import { createReatomVue, reatomRef } from './index'

test('hydration subscribes until the app unmounts', async () => {
  const count = atom(0, 'count')
  const frame = context.start()
  const app = () =>
    createSSRApp({
      setup() {
        const ref = reatomRef(count)
        return () => h('p', ref.value)
      },
    }).use(createReatomVue(frame))

  const root = document.createElement('div')
  root.innerHTML = await renderToString(app())
  const node = root.firstChild
  const client = app()
  client.mount(root)
  frame.run(() => {
    count.set(1)
    notify()
  })
  await nextTick()
  expect(root.firstChild).toBe(node)
  expect(root.textContent).toBe('1')

  client.unmount()
  expect(frame.run(() => isConnected(count))).toBe(false)
})
