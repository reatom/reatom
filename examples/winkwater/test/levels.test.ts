import assert from 'node:assert/strict'
import { test } from 'node:test'

import { levels } from '../src/levels/index.ts'
import {
  angleBetween,
  approachOf,
  directionOf,
  jointsOf,
  linksOf,
  lookOf,
  type Move,
  PITCH,
  place,
  sameView,
  see,
  shown,
  solve,
  startOf,
  type View,
  views,
} from '../src/rules.ts'

const tell = (move: Move) => {
  if (move.kind === 'turn') {
    const { yaw, pitch } = lookOf(move.to)
    return `turn ${Math.round(yaw)}/${Math.round(pitch)}`
  }
  return move.kind === 'part' ? `${move.id} to ${move.value}` : move.kind
}

for (const level of levels) {
  const { moves, states, stuck } = solve(level)
  const story = (moves ?? [])
    .map(tell)
    .filter((m, i, all) => m !== 'walk' || all[i + 1] !== 'walk')
    .join(', ')

  test(`${level.id}: ${story} (${states.length} positions)`, () => {
    assert.ok(moves, 'the flower can be reached')
    assert.equal(stuck.length, 0, 'nobody gets stuck')
  })

  test(`${level.id}: needs its views and all of its parts`, () => {
    const without = (skip: (move: Move) => boolean) =>
      solve(level, startOf(level), skip).moves
    assert.equal(
      without((m) => m.kind === 'turn'),
      null,
      'views',
    )
    if (level.ends.some((e) => e.bud)) {
      // Without buds the same garden cannot be won: a joint does not stay.
      const ends = level.ends.map((e) => ({ ...e, bud: false }))
      assert.equal(solve({ ...level, ends }).moves, null, 'stem')
    }
    for (const id of Object.keys(level.parts)) {
      const { moves } = solve(
        level,
        startOf(level),
        (m, next) =>
          (m.kind === 'part' && m.id === id) ||
          level.blocks[next.at].part === id,
      )
      assert.equal(moves, null, id)
    }
  })

  test(`${level.id}: every joint is clear`, () => {
    for (const state of states) {
      for (const j of jointsOf(level, state)) {
        const name = `${j.a}-${j.b} at ${Math.round(j.look.yaw)}/${Math.round(j.look.pitch)}`
        assert.notEqual(j.verdict, 'half hidden', name)
        // Close to the limit of the camera a gap looks closed, but it is not.
        if (j.verdict === 'steep') {
          const { pitch } = j.look
          assert.ok(pitch < PITCH[0] - 7 || pitch > PITCH[1] + 7, name)
        }
      }
      // Two views need room between them, or the picture pulls to the wrong one.
      const list = views(level, state)
      list.forEach((a, i) => {
        for (const b of list.slice(i + 1)) {
          const angle = angleBetween(a.direction, b.direction)
          assert.ok(angle > 25, `two views only ${angle} degrees apart`)
        }
      })
    }
  })

  test(`${level.id}: both ends stay visible on the way into a view`, () => {
    for (const move of moves ?? []) {
      if (move.kind !== 'turn') continue
      const isIt = (v: View) => sameView(v.direction, move.to)
      const state = states.find((s) => views(level, s).some(isIt))!
      const { joints } = views(level, state).find(isIt)!
      const { boxes, ends } = place(level, see(level, state, null))
      for (const joint of joints) {
        if (joint.kind === 'wings') continue
        const worst = Math.min(...approachOf(boxes, ends, joint))
        assert.ok(worst > 0.5, `${joint.a}-${joint.b}: ${worst}`)
      }
    }
  })

  test(`${level.id}: the start shows Wink, the pot and no solution`, () => {
    const state = startOf(level)
    const { tiles, boxes } = place(level, state)
    const d = directionOf(level.look)
    const floor = (at: (typeof level)['start']) =>
      shown(boxes, [at[0], at[1] + 0.5, at[2]], d)
    assert.ok(shown(boxes, tiles.get(state.at)!.center, d) > 0.9, 'Wink')
    assert.ok(floor(level.goal) > 0.9, 'the goal')
    assert.ok(floor(level.pot) > 0.9, 'the pot')
    for (const { direction } of views(level, state))
      assert.ok(angleBetween(direction, d) > 25, 'a view is too close')
  })
}

test('mega: the wings and the high path meet in one view', () => {
  const level = levels.find((l) => l.id === 'mega')!
  const start = startOf(level)
  const shared = views(level, start).find((v) =>
    v.joints.some((j) => j.kind === 'wings'),
  )!
  const bridge = shared.joints.find((j) => j.kind === 'stone')!
  const joined = see(level, start, shared.direction)
  assert.ok(joined.fly)
  const crosses = (state: typeof start) =>
    linksOf(level, state).some((link) => link.gates?.includes(bridge.a))
  assert.ok(crosses(joined))

  // The butterfly stays alive, but the high path needs the view again.
  const away = see(level, joined, null)
  assert.ok(away.fly)
  assert.ok(!crosses(away))
  assert.ok(crosses(see(level, away, shared.direction)))
})
