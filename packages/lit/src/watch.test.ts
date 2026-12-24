import { atom, context, type Frame, notify } from '@reatom/core'
import { html, render } from 'lit'
import { expect, test } from 'vitest'

import { watch } from './watch'

test('watch follows the same atom in another context', () => {
  const name = atom('Bob')
  const first = context.start()
  const second = context.start()
  first.run(() => name.set('Alice'))

  const root = document.createElement('div')
  const show = (frame: Frame) =>
    render(html`<p>${watch(name, frame)}</p>`, root)
  const part = show(first)
  try {
    expect(root.textContent).toBe('Alice')
    show(second)
    expect(root.textContent).toBe('Bob')
    first.run(() => name.set('Carol'))
    first.run(notify)
    expect(root.textContent).toBe('Bob')
    second.run(() => name.set('Dan'))
    second.run(notify)
    expect(root.textContent).toBe('Dan')
  } finally {
    part.setConnected(false)
  }
})
