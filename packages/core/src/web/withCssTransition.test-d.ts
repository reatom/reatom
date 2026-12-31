import { expectTypeOf, test } from 'vitest'

import { withAsync } from '../async'
import { action, atom } from '../core'
import { withCssTransition } from './withCssTransition'

test('a shared extension keeps the types of each source', () => {
  const transition = withCssTransition(200)
  const data = atom(Promise.resolve(1)).extend(transition)
  const save = action(async (id: number) => String(id)).extend(
    withAsync(),
    transition,
  )

  expectTypeOf(data.set).toBeCallableWith(Promise.resolve(2))
  expectTypeOf(save).parameters.toEqualTypeOf<[id: number]>()
  expectTypeOf(save).returns.toEqualTypeOf<Promise<string>>()
  expectTypeOf(save.ready).returns.toEqualTypeOf<boolean>()
})
