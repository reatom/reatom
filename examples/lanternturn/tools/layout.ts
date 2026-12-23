/**
 * Helps to build a level. It uses the same rules as the tests.
 *
 * Node tools/layout.ts joints [level] every joint that exists, and what is
 * wrong node tools/layout.ts free [level] where a garden, a tree or a house can
 * stand node tools/layout.ts search [seconds] [seed] new layouts with a boat
 * and a lift
 */
import {
  add,
  type Dir,
  DIRS,
  scale,
  type Vec,
} from '../../lanternfold/src/engine/world.ts'
import { boatAt, IslandBuilder, liftAt } from '../src/levels/build.ts'
import { levels, type TurnLevel } from '../src/levels/index.ts'
import { angleBetween, directionOf, lookOf } from '../src/views.ts'
import { inspect } from '../test/rules.ts'

const [, , command, ...args] = process.argv
const chosen = levels.filter((l) => !args[0] || l.id === args[0])
const round = Math.round

const NAMES = 'has exactly the joints that it names'
const problems = (level: TurnLevel, skip: string[] = []) =>
  Object.entries(inspect(level).rules).flatMap(([name, rule]) =>
    skip.includes(name) ? [] : rule().map((text) => `${name}: ${text}`),
  )

const joints = (level: TurnLevel) => {
  const { joints, solve, tell } = inspect(level)
  const answer = solve()
  console.log(`\n${level.id}: ${answer ? tell(answer) : 'no solution'}`)
  for (const { state, far, near, look, verdict } of joints()) {
    const ends = [far, near].sort().join(', ')
    const view = `${round(look.yaw)}°/${round(look.pitch)}°`
    console.log(`  ends [${ends}] ${JSON.stringify(state)} ${view} ${verdict}`)
  }
  for (const text of problems(level)) console.log(`  ✖ ${text}`)
}

/** Puts plain cubes next to the paths, as long as every rule still holds. */
const free = (level: TurnLevel) => {
  const land = level.groups[0]!
  const isFree = (cells: Vec[]) => {
    const { length } = land.blocks
    land.blocks.push(
      ...cells.map((at) => ({ kind: 'cube' as const, at, tone: 1 })),
    )
    try {
      return !problems(level).length
    } catch {
      // A cube on an end: there is no floor to stand on any more.
      return false
    } finally {
      land.blocks.length = length
    }
  }
  const taken = new Set(
    level.groups.flatMap((g) => g.blocks.map((b) => b.at.join())),
  )
  const found = new Map<number, string[]>()
  for (const { at, walk, kind } of [...land.blocks]) {
    if (!walk && kind !== 'stair') continue
    for (const dir of ['+x', '-x', '+z', '-z'] as const) {
      const cell = add(at, DIRS[dir])
      if (taken.has(cell.join())) continue
      taken.add(cell.join())
      let high = 0
      const tower = () =>
        Array.from({ length: high + 1 }, (_, i) => add(cell, [0, i, 0]))
      while (high < 5 && isFree(tower())) high++
      found.set(high, [...(found.get(high) ?? []), cell.join()])
    }
  }
  console.log(`\n${level.id}, cubes that fit on top of each other:`)
  for (const [high, cells] of [...found].sort((a, b) => b[0] - a[0])) {
    console.log(`  ${high}: ${cells.join('  ')}`)
  }
}

// ----------------------------------------------------------------- the search

const seconds = Number(args[0] ?? 30)
let seed = Number(args[1] ?? 1) * 7919
const random = () => {
  // A small generator, so the same seed finds the same layouts.
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
}
const int = (from: number, to: number) =>
  from + Math.floor(random() * (to - from + 1))
const pick = <T>(list: readonly T[]) => list[int(0, list.length - 1)]!

const SIDES = ['+x', '-x', '+z', '-z'] as const
const back = (dir: Dir) => ((dir[0] === '+' ? '-' : '+') + dir[1]) as Dir

/** Gaps that are short and look good: not flat, not steep, not from the side. */
const gaps: Vec[] = []
for (let x = -4; x <= 4; x++) {
  for (let y = 1; y <= 4; y++) {
    for (let z = -4; z <= 4; z++) {
      const { yaw, pitch } = lookOf([x, y, z])
      const side = ((yaw % 90) + 90) % 90
      if (Math.hypot(x, y, z) > 5.4 || pitch < 22 || pitch > 50) continue
      if (side > 22 && side < 68) gaps.push([x, y, z])
    }
  }
}
/** The tile behind a gap: its edge is the edge of `at`, moved by the gap. */
const over = (at: Vec, out: Dir, gap: Vec) => add(add(at, DIRS[out]), gap)

/**
 * Start, gap, boat, gap, lift, gap, goal. The chain is built from its joints,
 * so the wanted ones always exist. The rules say whether the rest is right.
 */
const chain = (): TurnLevel => {
  const boat = over([0, 0, 0], '+x', pick(gaps))
  const pivot = add(boat, [1, 0, 0])
  // The pose where the gate of the boat looks away from the first one.
  const pose = pick([0, 1, 3])
  const out = (['+x', '-z', '-x', '+z'] as const)[pose]!
  const meet = over(add(pivot, DIRS[out]), out, pick(gaps))
  const max = int(1, 2)
  const high = int(0, max)
  const low = add(meet, [0, -high, 0])
  const last = pick(SIDES.filter((d) => d !== back(out)))
  const goal = over(add(low, [0, int(0, max), 0]), last, pick(gaps))
  const land = new IslandBuilder('land')
    .path([-2, 0, 0], [0, 0, 0])
    .path(goal, add(goal, DIRS[last]))
    .lantern(...add(goal, DIRS[last], 2))
  const start = { boat: pick([0, 1, 3]), lift: int(0, max) }
  return {
    ...levels[0]!,
    id: 'found',
    groups: [
      land.part,
      boatAt(...pivot, start.boat).part,
      liftAt(...low, { max, start: start.lift, sides: [] }).part,
    ],
    start: { at: [-2, 0, 0], look: '+x' },
    goal: { at: add(goal, DIRS[last], 2) },
    ends: [
      { at: [0, 0, 0], out: '+x' },
      { at: add(pivot, [1, 0, 0]), out: '+x', group: 'boat' },
      { at: low, out: back(out), group: 'lift' },
      { at: low, out: last, group: 'lift' },
      { at: goal, out: back(last) },
    ],
    pitch: [18, 60],
    wanted: [],
  }
}

const search = () => {
  const found: { score: number; text: string }[] = []
  let tried = 0
  for (const end = Date.now() + seconds * 1000; Date.now() < end; tried++) {
    const level = chain()
    const cells = level.groups.flatMap((g) => g.blocks.map((b) => b.at))
    if (new Set(cells.map(String)).size < cells.length) continue
    const { joints, solve, tell } = inspect(level)
    const all = joints()
    // The cheap test first. It rejects most of them.
    if (all.some((j) => j.verdict !== 'joined')) continue
    const answer = solve()
    if (!answer) continue
    level.wanted = all.map(({ state, far, near }) => ({
      state,
      ends: [far, near],
    }))
    // The camera begins as far as possible from every view.
    const away = (yaw: number) =>
      Math.min(
        ...all.map((j) =>
          angleBetween(
            directionOf(j.look),
            directionOf({ yaw, pitch: level.look.pitch }),
          ),
        ),
      )
    const yaw = Array.from({ length: 36 }, (_, i) => i * 10 - 180).reduce(
      (a, b) => (away(b) > away(a) ? b : a),
    )
    level.look = { yaw, pitch: level.look.pitch }
    if (problems(level).length) continue
    const middle = scale(
      cells.reduce((sum, at) => add(sum, at), [0, 0, 0] as Vec),
      1 / cells.length,
    )
    const size = Math.max(
      ...cells.map((at) => Math.hypot(at[0] - middle[0], at[2] - middle[2])),
    )
    const ends = level.ends.map((e) => `${e.at}${e.out} ${e.group ?? ''}`)
    found.push({
      // Small on the screen, up to the goal, and few joints by accident.
      score: level.goal.at[1] * 2 - size * 5 - all.length,
      text: `size ${size.toFixed(1)}, look ${yaw}°\n  ${JSON.stringify(level.groups.slice(1).map((g) => ({ id: g.id, ...g.mover })))}\n  ends ${ends.join('| ')}\n  ${tell(answer)}`,
    })
  }
  found.sort((a, b) => b.score - a.score)
  console.log(`${found.length} good layouts of ${tried}`)
  for (const { text } of found.slice(0, 5)) console.log(`\n${text}`)
}

if (command === 'joints') chosen.forEach(joints)
else if (command === 'free') chosen.forEach(free)
else if (command === 'search') search()
else console.log('joints [level] | free [level] | search [seconds] [seed]')
