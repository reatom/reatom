import { atom } from '@reatom/core'
import { render } from 'solid-js/web'
import { expect, test } from 'vitest'

import { useAtom } from './index'

test('a click reads the current value without a render subscription', () => {
  const count = atom(0)
  const root = document.createElement('div')
  document.body.append(root)
  let submitted: number | undefined
  const Submit = () => {
    const [value] = useAtom(count)
    return <button onClick={() => (submitted = value())}>Submit</button>
  }

  const dispose = render(Submit, root)
  try {
    count.set(1)
    root.querySelector('button')!.click()
    expect(submitted).toBe(1)
  } finally {
    dispose()
    root.remove()
  }
})
