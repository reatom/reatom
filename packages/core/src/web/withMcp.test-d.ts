import { expectTypeOf, test } from 'test'

import { action, atom, type Unsubscribe, withMcp } from '..'

test('withMcp preserves the action signature and writable atom methods', () => {
  let score = atom(0, 'score').extend(withMcp({ description: 'Read score' }))
  let add = action(({ points }: { points: number }) => {
    return score.set((value) => value + points)
  }, 'add').extend(withMcp({ description: 'Add points' }))
  expectTypeOf(add).parameters.toEqualTypeOf<[{ points: number }]>()
  expectTypeOf(add).returns.toEqualTypeOf<number>()
  expectTypeOf(add.registerMcp).returns.toEqualTypeOf<Promise<Unsubscribe>>()
  expectTypeOf(score.registerMcp).returns.toEqualTypeOf<Promise<Unsubscribe>>()
  let addBoth = action((a: number, b: number) => score.set(a + b), 'addBoth')
  // @ts-expect-error WebMCP passes one input object
  withMcp({ description: 'Add points' })(addBoth)
})
