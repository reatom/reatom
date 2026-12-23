import assert from 'node:assert/strict'
import { test } from 'node:test'

import { levels } from '../src/levels/index.ts'
import { inspect } from './rules.ts'

for (const level of levels) {
  const { rules, solve, tell, positions } = inspect(level)
  for (const [name, rule] of Object.entries(rules)) {
    test(`${level.id}: ${name}`, () => assert.deepEqual(rule(), []))
  }
  test(`${level.id}: the shortest way`, (t) => {
    t.diagnostic(`${positions().length} positions: ${tell(solve()!)}`)
  })
}
