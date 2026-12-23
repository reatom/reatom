import assert from 'node:assert/strict'
import { test } from 'node:test'

import { compile, findSpot, route } from '../../lanternfold/src/engine/world.ts'
import { levels } from '../src/levels/index.ts'
import {
  allJoints,
  angleBetween,
  directionOf,
  graphFrom,
  holdOf,
  pull,
  solveTurns,
  viewsOf,
} from '../src/views.ts'

for (const level of levels) {
  const compiled = compile(level)
  const views = viewsOf(compiled, level)
  const graphs = {
    still: graphFrom(compiled, level, null),
    views: views.map((v) => graphFrom(compiled, level, v)),
  }
  const start = findSpot(compiled.spots, level.start).id
  const goal = findSpot(compiled.spots, level.goal).id

  test(`${level.id}: can be solved, and not without a view`, () => {
    const answer = solveTurns(graphs, start, goal)
    assert.ok(answer)
    assert.equal(route(graphs.still, start, goal), null)
    console.log(
      level.id,
      answer
        .map((m) =>
          m.kind === 'walk'
            ? `→${compiled.spots[m.to]!.block.at}`
            : `turn ${Math.round(views[m.view]!.look.yaw)}°/${Math.round(views[m.view]!.look.pitch)}°`,
        )
        .join('  '),
    )
  })

  test(`${level.id}: no pair of ends meets half hidden`, () => {
    const joints = allJoints(compiled, level)
    assert.deepEqual(
      joints.filter((j) => j.verdict === 'hidden'),
      [],
    )
  })

  test(`${level.id}: two views never pull at the same time`, () => {
    for (const [i, a] of views.entries()) {
      for (const b of views.slice(i + 1)) {
        const angle = angleBetween(a.direction, b.direction)
        const need = holdOf(a).hold + holdOf(b).hold + holdOf(a).pull * 2
        assert.ok(angle > need, `${angle} ≤ ${need}`)
      }
    }
  })

  test(`${level.id}: the camera begins away from every view`, () => {
    assert.ok(pull(level.look, views).warmth < 0.6)
    for (const v of views) {
      assert.ok(angleBetween(directionOf(level.look), v.direction) > 25)
    }
  })

  test(`${level.id}: nobody gets stuck`, () => {
    for (const { spot, active } of graphs.still.spots) {
      if (!active || !solveTurns(graphs, start, spot.id)) continue
      assert.ok(solveTurns(graphs, spot.id, goal), `${spot.block.at}`)
    }
  })
}
