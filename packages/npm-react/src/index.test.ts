import React from 'react'
import { createCtx } from '@reatom/core'
import { test, expect, vi, beforeEach, describe } from 'vitest'
import { useCreateCtx } from './index'

// export const Counter = (props) => {
//   const [count, setCount] = useState(props.value ?? 0)
//   const inc = useCallback(() => setCount((s) => s + 1), [setCount])
//   const dec = useCallback(() => setCount((s) => s - 1), [setCount])
//   return (
//     <div>
//       <button onClick={dec}>-</button>
//       <span>{count}</span>
//       <button onClick={inc}>+</button>
//     </div>
//   )
// }
// export const Counter = reatomComponent((initCtx, initProps) => {
//   const countAtom = atom(initProps.value ?? 0)
//   const inc = () => countAtom(initCtx, (v) => v + 1)
//   const dec = () => countAtom(initCtx, (v) => v - 1)
//   return (ctx, props) => (
//     <div>
//       <button onClick={dec}>-</button>
//       <span>{ctx.spy(countAtom)}</span>
//       <button onClick={inc}>+</button>
//     </div>
//   )
// })

describe('useCreateCtx', () => {
  beforeEach(() => {
    // Return the same ref across renders of a single component.
    const ref = vi.spyOn(React, 'useRef').mockReturnValue({ current: null })
    return () => ref.mockRestore()
  })

  test('extends the default context', () => {
    const extend = vi.fn()
    const ctx = useCreateCtx(extend)
    expect(ctx.get).toBeTypeOf('function')
    expect(extend).toHaveBeenCalledWith(ctx)
  })

  test('creates and extends a custom context only once', () => {
    const create = vi.fn(() => Object.assign(createCtx(), { calls: 0 }))
    const render = () => useCreateCtx((ctx) => ctx.calls++, create)
    const ctx = render()

    expect(render()).toBe(ctx)
    expect(create).toHaveBeenCalledTimes(1)
    expect(ctx.calls).toBe(1)
  })
})
