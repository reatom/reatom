import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  clashes,
  compile,
  findSpot,
  startState,
  type State,
} from '../../lanternfold/src/engine/world.ts'
import { levels } from '../src/levels/index.ts'
import {
  allJoints,
  angleBetween,
  directionOf,
  holdOf,
  placeBlocks,
  type Position,
  pull,
  scenesOf,
  solveTurns,
} from '../src/views.ts'

/** Pim, with the lamp on the head. */
const TALL = 1.35

for (const level of levels) {
  const compiled = compile(level)
  const scenes = scenesOf(compiled, level)
  const start: Position = {
    state: startState(level),
    at: findSpot(compiled.spots, level.start).id,
    view: null,
  }
  const goal = findSpot(compiled.spots, level.goal).id
  const solve = (from: Position, options = {}) =>
    solveTurns(compiled, level, scenes, from, goal, options)

  /** Everything a player can get into. */
  const positions: Position[] = []
  solveTurns(compiled, level, scenes, start, -1, {
    visit: ({ state, at, view }) => positions.push({ state, at, view }),
  })
  const states = [
    ...new Map(
      positions.map((p) => [JSON.stringify(p.state), p.state]),
    ).values(),
  ]
  const movers = level.groups.filter((g) => g.mover)

  test(`${level.id}: needs everything it has`, () => {
    const answer = solve(start)
    assert.ok(answer, 'no solution')
    assert.equal(solve(start, { views: false }), null, 'works without a view')
    if (movers.length) {
      assert.equal(solve(start, { parts: false }), null, 'works without a part')
    }
    let state: State = start.state
    const say = answer.map((m) => {
      if (m.kind === 'walk') return `→${compiled.spots[m.to]!.block.at}`
      if (m.kind === 'part') {
        state = { ...state, [m.id]: m.value }
        return `${m.id}=${m.value}`
      }
      const { yaw, pitch } = scenes(state).views[m.view]!.look
      return `view ${Math.round(yaw)}°/${Math.round(pitch)}°`
    })
    console.log(`${level.id} (${positions.length} positions):`, say.join('  '))
  })

  test(`${level.id}: has exactly the joints that it wants`, () => {
    const name = (state: State, ends: readonly number[]) =>
      `${JSON.stringify(state)} ${[...ends].sort()}`
    const found = states.flatMap((state) =>
      allJoints(compiled, level, state)
        .filter((j) => j.verdict !== 'out of reach')
        .map((j) => {
          assert.equal(
            j.verdict,
            'joined',
            `half hidden: ${name(state, [j.far, j.near])}`,
          )
          return name(state, [j.far, j.near])
        }),
    )
    assert.deepEqual(
      found.sort(),
      level.wanted.map((w) => name(w.state, w.ends)).sort(),
    )
  })

  test(`${level.id}: two views never pull at the same time`, () => {
    for (const state of states) {
      const { views } = scenes(state)
      for (const [i, a] of views.entries()) {
        for (const b of views.slice(i + 1)) {
          const angle = angleBetween(a.direction, b.direction)
          const need = holdOf(a).hold + holdOf(b).hold + holdOf(a).pull * 2
          assert.ok(angle > need, `${angle} ≤ ${need}`)
        }
      }
    }
  })

  test(`${level.id}: the camera begins away from every view`, () => {
    for (const state of states) {
      const { views } = scenes(state)
      assert.ok(pull(level.look, views).warmth < 0.6)
      for (const v of views) {
        assert.ok(angleBetween(directionOf(level.look), v.direction) > 25)
      }
    }
  })

  test(`${level.id}: nobody gets stuck`, () => {
    for (const from of positions) {
      assert.ok(solve(from), JSON.stringify(from))
    }
  })

  test(`${level.id}: parts never cut into anything, also on the way`, () => {
    for (const state of states) assert.deepEqual(clashes(compiled, state), [])
    for (const { id, mover } of movers) {
      assert.ok(mover!.kind === 'turn' && mover!.axis === 'y')
      const [px, , pz] = mover!.pivot!
      const blocks = placeBlocks(compiled, level, start.state)
      const own = blocks.filter((b) => b.group === id)
      // Everything that the part and the robot on it sweep over.
      const reach = Math.max(
        1.35,
        ...own.map(({ min, max }) =>
          Math.hypot(
            Math.max(Math.abs(min[0] - px), Math.abs(max[0] - px)),
            Math.max(Math.abs(min[2] - pz), Math.abs(max[2] - pz)),
          ),
        ),
      )
      const low = Math.min(...own.map((b) => b.min[1])) - 0.35
      const high = Math.max(...own.map((b) => b.max[1])) + TALL
      for (const { group, min, max } of blocks) {
        if (group === id) continue
        const away = Math.hypot(
          Math.max(min[0] - px, px - max[0], 0),
          Math.max(min[2] - pz, pz - max[2], 0),
        )
        const apart = min[1] >= high || max[1] + TALL <= low
        assert.ok(apart || away >= reach, `${id} meets ${group} at ${max}`)
      }
    }
  })
}
