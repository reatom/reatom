import assert from 'node:assert/strict'
import { test } from 'node:test'

import { reachable, solve } from '../src/engine/solver.ts'
import {
  clashes,
  compile,
  findSpot,
  misdrawn,
  startState,
} from '../src/engine/world.ts'
import { levels } from '../src/levels/index.ts'

for (const level of levels) {
  const compiled = compile(level)
  const from = {
    state: startState(level),
    at: findSpot(compiled.spots, level.start).id,
    pressed: [],
  }

  test(`${level.id}: can be solved, and only with an illusion`, () => {
    const answer = solve(compiled, from, level.goal)
    assert.ok(answer, 'no solution')
    assert.equal(solve(compiled, from, level.goal, { honest: true }), null)
    const say = answer.moves.map((m) =>
      m.kind === 'walk'
        ? `→${compiled.spots[m.to]!.block.at}`
        : `${m.group}=${m.value}`,
    )
    console.log(level.id, answer.seen, say.join('  '))
  })

  test(`${level.id}: nobody gets stuck`, () => {
    // Walks through everything a player can do and solves the rest from there.
    for (const place of reachable(compiled, from)) {
      assert.ok(solve(compiled, place, level.goal), JSON.stringify(place))
    }
  })

  test(`${level.id}: the block in front covers the block behind`, () => {
    const states = reachable(compiled, from).map((place) => place.state)
    const poses = new Map(states.map((s) => [JSON.stringify(s), s]))
    for (const state of poses.values()) {
      assert.deepEqual(misdrawn(compiled, state), [], JSON.stringify(state))
    }
  })

  test(`${level.id}: every firefly can be reached`, () => {
    for (const place of level.sparks ?? []) {
      assert.ok(solve(compiled, from, place), `${place.at}`)
    }
  })

  test(`${level.id}: parts do not cut into each other`, () => {
    assert.deepEqual(clashes(compiled, from.state), [])
    const movers = level.groups.filter((g) => g.mover)
    for (const group of movers) {
      const { min = 0, max = 3 } = group.mover!
      for (let v = min; v <= max; v++) {
        assert.deepEqual(
          clashes(compiled, { ...from.state, [group.id]: v }),
          [],
        )
      }
    }
  })
}
