import { action, atom, context, type Frame, top } from '@reatom/core'
import { render } from 'preact'
import { act } from 'preact/test-utils'
import { expect, test } from 'vitest'

import { reatomContext, useWrap } from './reatomComponent'

test('useWrap writes to the current provider after a context change', async () => {
  const count = atom(0)
  const first = context.start()
  const second = context.start()
  const root = document.createElement('div')
  const Counter = () => {
    const add = useWrap(() => count.set((n) => n + 1))
    return <button onClick={add}>Add</button>
  }
  const show = (frame: Frame) =>
    act(() => {
      render(
        <reatomContext.Provider value={frame}>
          <Counter />
        </reatomContext.Provider>,
        root,
      )
    })

  try {
    await show(first)
    await show(second)
    root.querySelector('button')!.click()
    expect(second.run(count)).toBe(1)
    expect(first.run(count)).toBe(0)
  } finally {
    render(null, root)
  }
})

test('useWrap keeps the callback and reads new props in the same store', async () => {
  const root = document.createElement('div')
  const store = context.start()
  const nextFrame = action(() => top())
  let read!: () => string
  const Label = ({ text }: { text: string }) => {
    read = useWrap(() => text)
    return null
  }
  const show = (text: string) =>
    act(() => {
      render(
        <reatomContext.Provider value={store.run(nextFrame)}>
          <Label text={text} />
        </reatomContext.Provider>,
        root,
      )
    })

  try {
    await show('first')
    const initial = read
    await show('second')
    expect.soft(read).toBe(initial)
    expect(initial()).toBe('second')
  } finally {
    render(null, root)
  }
})
