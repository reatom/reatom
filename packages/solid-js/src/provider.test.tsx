import { atom, clearStack, context, notify } from '@reatom/core'
import { render } from 'solid-js/web'
import { expect, test } from 'vitest'

import { reatomContext, useAtom } from './index'

clearStack()

test('subscribes in the provided frame without a global context', () => {
  const count = atom(0)
  const frame = context.start()
  const root = document.createElement('div')
  const Counter = () => {
    const [value] = useAtom(count)
    return <span>{value()}</span>
  }

  const dispose = render(
    () => (
      <reatomContext.Provider value={frame}>
        <Counter />
      </reatomContext.Provider>
    ),
    root,
  )
  try {
    frame.run(() => count.set(1))
    frame.run(notify)
    expect(root.textContent).toBe('1')
  } finally {
    dispose()
  }
})
