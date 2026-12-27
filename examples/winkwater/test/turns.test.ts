import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  available,
  begin,
  DROPS,
  HUB,
  type Plot,
  plots,
  solved,
  solvePlot,
  turn,
  type TurnMove,
  type TurnState,
} from '../src/turns.ts'

/** Every move that a caller can send, legal or not. */
const attempts = (plot: Plot): TurnMove[] => [
  'view',
  'gravity',
  'stairs',
  HUB,
  ...plot.branches.keys(),
  plot.branches.length,
  -2,
  0.5,
  NaN,
]

/** Every state that a player can reach. */
const statesOf = (plot: Plot) => {
  const states = new Map<string, TurnState>()
  const visit = (state: TurnState) => {
    const key = JSON.stringify(state)
    if (states.has(key)) return
    states.set(key, state)
    for (const move of available(plot, state)) visit(turn(plot, state, move))
  }
  visit(begin(plot))
  return [...states.values()]
}

/** Plays the moves, and fails on one that is not legal. */
const play = (plot: Plot, moves: TurnMove[], from = begin(plot)) =>
  moves.reduce((state, move) => {
    const next = turn(plot, state, move)
    assert.notEqual(next, state, `${move} is not legal`)
    return next
  }, from)

const starts = (plot: Plot, { order }: TurnState) =>
  order.every((flower, i) => flower === plot.sequence[i])

test('the chapter: five gardens, stars and a shortcut', () => {
  assert.deepEqual(
    plots.map((p) => p.branches.length),
    [2, 2, 2, 3, 4],
  )
  assert.equal(new Set(plots.map((p) => p.id)).size, plots.length)
  assert.deepEqual(
    plots.map((p) => p.shortcut),
    [undefined, 3, undefined, undefined, undefined],
  )
  assert.deepEqual(plots[0].sequence, [])
  for (const { id, branches, sequence } of plots.slice(1))
    assert.deepEqual([...sequence].sort(), [...branches.keys()], id)
})

for (const plot of plots) {
  const states = statesOf(plot)
  const hint = solvePlot(plot, begin(plot))
  const star = solvePlot(plot, begin(plot), true)

  test(`${plot.id}: ${hint?.join(' ')} (${states.length} states)`, () => {
    assert.deepEqual(begin(plot), {
      view: 1,
      gravity: 0,
      stairs: 0,
      at: HUB,
      water: 0,
      order: [],
      star: false,
    })
    assert.ok(hint)
    assert.ok(solved(plot, play(plot, hint)))
  })

  test(`${plot.id}: the star: ${star?.join(' ') ?? 'none'}`, () => {
    if (!plot.sequence.length) {
      assert.equal(star, null)
      return
    }
    assert.ok(star && hint)
    const end = play(plot, star)
    assert.ok(end.star)
    assert.deepEqual(end.order, plot.sequence)
    assert.ok(star.length > hint.length, 'the star is harder than the win')
  })

  test(`${plot.id}: no state is a dead end`, () => {
    for (const state of states) {
      const name = JSON.stringify(state)
      const moves = solvePlot(plot, state)
      assert.ok(moves, name)
      assert.ok(solved(plot, play(plot, moves, state)), name)

      // The star is possible exactly until a flower blooms out of order.
      const bonus = solvePlot(plot, state, true)
      const possible = plot.sequence.length > 0 && starts(plot, state)
      assert.equal(bonus !== null, possible, name)
      if (bonus) assert.ok(play(plot, bonus, state).star, name)
    }
  })

  test(`${plot.id}: the gates hold in every state`, () => {
    const has = (key: 'gravity' | 'stairs') =>
      plot.branches.some((branch) => branch[key] !== undefined)
    for (const state of states) {
      const before = JSON.stringify(state)
      const { view, gravity, stairs, at, water, order } = state
      const legal = attempts(plot).filter((move) => {
        if (move === 'view') return true
        if (move === 'gravity' || move === 'stairs')
          return at === HUB && has(move)
        if (move === HUB) return at !== HUB && view === 1
        const branch = plot.branches[move]
        return (
          branch !== undefined &&
          at === HUB &&
          view === 1 &&
          water > 0 &&
          !order.includes(move) &&
          (branch.gravity === undefined || branch.gravity === gravity) &&
          (branch.stairs === undefined || branch.stairs === stairs)
        )
      })
      assert.deepEqual(new Set(available(plot, state)), new Set(legal), before)

      for (const move of attempts(plot)) {
        const next = turn(plot, state, move)
        const name = `${move} in ${before}`
        assert.equal(JSON.stringify(state), before, `${name} changes its input`)
        if (!legal.includes(move)) {
          assert.equal(next, state, name)
          continue
        }
        const isFlower = typeof move === 'number' && move !== HUB
        const fills = next.at === HUB && next.view === 0 && next.gravity === 0
        assert.equal(
          next.water,
          isFlower ? water - 1 : fills ? DROPS : water,
          name,
        )
        assert.deepEqual(next.order, isFlower ? [...order, move] : order, name)
        assert.equal(
          next.star,
          plot.sequence.length > 0 && solved(plot, next) && starts(plot, next),
          name,
        )
      }
    }
  })

  test(`${plot.id}: every control is needed`, () => {
    for (const key of ['gravity', 'stairs'] as const) {
      const without = states.filter((s) => s[key] === 0)
      const isUsed = plot.branches.some((branch) => branch[key] !== undefined)
      if (isUsed) assert.ok(hint?.includes(key), key)
      else assert.equal(without.length, states.length, key)
    }
  })
}

test('the spring fills only at the hub, in view 0 and with gravity 0', () => {
  const plot = plots[2]
  const dry = play(plot, ['gravity', 'view'])
  assert.equal(dry.water, 0)
  // Gravity goes back, the view stays: the spring runs again.
  assert.equal(play(plot, ['gravity'], dry).water, DROPS)

  const away = play(plot, ['view', 'view', 0, 'view'])
  assert.equal(away.water, DROPS - 1)
  assert.equal(turn(plot, away, HUB), away)
  const home = play(plot, ['view', HUB], away)
  assert.equal(home.water, DROPS - 1)
  assert.equal(play(plot, ['view'], home).water, DROPS)
})

test('water stays when the views, the wall and the stairs turn', () => {
  const plot = plots[4]
  const full = play(plot, ['view', 'view', 'gravity', 'stairs'])
  assert.equal(full.water, DROPS)
  assert.equal(play(plot, ['view', 'view'], full).water, DROPS)
})

test('big gardens need more than one can of water', () => {
  for (const plot of plots) {
    const cans = Math.ceil(plot.branches.length / DROPS)
    let state = begin(plot)
    let fills = 0
    for (const move of solvePlot(plot, state)!) {
      const next = turn(plot, state, move)
      if (next.water > state.water) fills++
      state = next
    }
    assert.equal(fills, cans, plot.id)
  }
})

test('the wrong order wins, but gives no star', () => {
  const plot = plots[1]
  const end = play(plot, ['view', 'view', 0, HUB, 'stairs', 1])
  assert.ok(solved(plot, end))
  assert.ok(!end.star)
  assert.deepEqual(solvePlot(plot, end), [])
  assert.equal(solvePlot(plot, end, true), null)
})
