/**
 * Puts grass, hills, trees and bushes around the ways of a garden, only where
 * nothing changes: the solution, the joints, the way into each view, the
 * start.
 *
 * `node tools/grounds.ts > src/levels/grounds.json`
 */
import { bare } from '../src/levels/index.ts'
import {
  add,
  approachOf,
  type Block,
  directionOf,
  DIRS,
  jointsOf,
  type Level,
  lookOf,
  type Plant,
  place,
  same,
  sameView,
  see,
  shown,
  type Side,
  SIDES,
  solve,
  startOf,
  type State,
  type Vec,
  views,
} from '../src/rules.ts'

const key = (v: Vec) => v.map((x) => Math.round(x)).join()
const plain = (at: Vec): Block => ({ at, type: 'g' })
/** The gardens are small on a phone, and every cell costs time. */
const CELLS = 22

interface Ground {
  grass: Vec[]
  plants: Plant[]
}

const groundOf = (level: Level): Ground => {
  let seed = [...level.id].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) % 99991
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  const { moves, states } = solve(level)
  // The picture depends only on the poses, not on Wink.
  const poses = [
    ...new Map(
      states.map((s) => [
        JSON.stringify([s.parts, s.stems, s.grown, s.fly, s.wet, s.q]),
        s,
      ]),
    ).values(),
  ]
  /** Looks where the player must see something, with these floors. */
  const scenes: {
    state: State
    view: Vec
    tiles: number[]
    approach: boolean
  }[] = []
  let state = startOf(level)
  const first = directionOf(level.look)
  scenes.push({ state, view: first, tiles: [state.at], approach: false })
  for (const move of moves!) {
    if (move.kind !== 'turn' && move.kind !== 'walk') continue
    const next = states.find((s) =>
      move.kind === 'turn'
        ? sameView(s.view, move.to) && s.at === state.at
        : s.at === move.to && sameView(s.view, state.view),
    )
    if (!next) continue
    state = next
    if (state.view)
      scenes.push({
        state,
        view: state.view,
        tiles: [state.at],
        approach: move.kind === 'turn',
      })
  }

  const taken = new Set<string>()
  const take = (at: Vec) => taken.add(key(at))
  for (const s of states) {
    const { boxes, ends, tiles } = place(level, s)
    for (const b of boxes) take(add(b.min, [0.5, 0.5, 0.5]))
    // Wink and the leaf need room.
    for (const { center } of tiles.values())
      for (const y of [0.5, 1.5]) take(add(center, [0, y, 0]))
    // In front of a gate there is only air.
    for (const e of ends)
      for (const y of [-1, 0, 1])
        take(add(add(e.center, e.out), [0, y - 0.5, 0]))
    for (const [from, to] of Object.entries(s.stems)) {
      const [a, b] = [from, to].map((id) => ends.find((e) => e.id === id)!.edge)
      const gap = add(b, a, -1)
      for (let k = 0; k <= 1; k += 0.05)
        for (const side of [[0, 0, 0], ...Object.values(DIRS)] as Vec[])
          for (const y of [-0.45, 0, 0.4])
            take(add(add(add(a, gap, k), side, 0.42), [0, y, 0]))
    }
  }
  for (const b of level.blocks) {
    if (b.spring) for (const y of [1, 2, 3]) take(add(b.at, [0, y, 0]))
    const part = b.part && level.parts[b.part]
    if (!part) continue
    if (part.kind === 'lift')
      for (
        let y = -part.max * part.pace - 4;
        y <= part.max * part.pace + 2;
        y++
      )
        for (const d of [[0, 0, 0], ...Object.values(DIRS)] as Vec[])
          take(add(add(b.at, d), [0, y, 0]))
    if (part.kind === 'boat' || part.kind === 'sun' || part.kind === 'petal')
      for (let x = -2; x <= 2; x++)
        for (let z = -2; z <= 2; z++)
          for (let y = -3; y <= 3; y++)
            if (part.kind !== 'petal' ? Math.hypot(x, z) < 2.3 : !x && !z)
              take(add(part.kind === 'petal' ? b.at : part.pivot, [x, y, z]))
  }
  for (const h of level.halves ?? [])
    for (let x = -1; x <= 1; x++)
      for (let y = -2; y <= 1; y++)
        for (let z = -1; z <= 1; z++) take(add(h.at, [x, y, z]))
  if (level.pond) {
    const { min, max } = level.pond
    for (let x = min[0] - 0.4; x <= max[0] + 0.4; x += 0.4)
      for (let z = min[1] - 0.4; z <= max[1] + 0.4; z += 0.4)
        for (const y of [-2, -1, 0, 1, 2]) take([x, y, z])
  }

  const print = (l: Level) =>
    poses.map((s) =>
      jointsOf(l, s)
        .map((j) => j.verdict)
        .join(),
    )
  const before = print(level)
  /** How much of each important place a player sees, scene by scene. */
  const sights = (l: Level) =>
    scenes.flatMap(({ state, view, tiles, approach }) => {
      const { boxes, tiles: all, ends } = place(l, state)
      const goal = l.blocks.findIndex(
        (b) => b.type === 'p' && same(b.at, l.goal),
      )
      const sight = (center: Vec) => shown(boxes, center, view)
      const wink = all.get(state.at)!.center
      const pot = add(l.pot, [0, 0.5, 0])
      const out = [
        ...[...tiles, goal].map((t) => sight(all.get(t)?.center ?? pot)),
        // The stalk and the petals, and the head of Wink.
        ...[0, 1, 1.6].map((y) => sight(add(pot, [0, y, 0]))),
        sight(add(wink, [0, 0.9, 0])),
      ]
      if (!approach) return out
      const joint = views(level, see(level, state, null))
        .find((v) => sameView(v.direction, view))
        ?.joints.find((j) => j.kind !== 'wings')
      return joint ? [...out, ...approachOf(boxes, ends, joint)] : out
    })
  const bareSights = sights(level)
  /** Nothing that a player needs is hidden more than in the bare garden. */
  const isGood = (more: Vec[]) => {
    const l = { ...level, blocks: [...level.blocks, ...more.map(plain)] }
    return (
      sights(l).every((k, i) => k > Math.min(0.92, bareSights[i] - 0.03)) &&
      print(l).every((p, i) => p === before[i])
    )
  }

  const grass: Vec[] = []
  const solid = new Set(
    level.blocks.filter((b) => !b.part).map((b) => key(b.at)),
  )
  const near = (at: Vec) =>
    SIDES.filter((s: Side) => solid.has(key(add(at, DIRS[s])))).length
  while (grass.length < CELLS) {
    const next = new Map<string, Vec>()
    for (const b of [
      ...level.blocks.filter((b) => !b.part),
      ...grass.map(plain),
    ])
      for (const d of Object.values(DIRS)) {
        const at = add(b.at, d)
        if (!solid.has(key(at)) && !taken.has(key(at))) next.set(key(at), at)
      }
    // Round islands: a place with many neighbours comes first.
    const list = [...next.values()]
      .map((at) => ({ at, score: near(at) + random() * 1.6 }))
      .sort((a, b) => b.score - a.score)
    const found = list.find(({ at }) => {
      const good = isGood([...grass, at])
      if (!good) taken.add(key(at))
      return good
    })
    if (!found) break
    grass.push(found.at)
    solid.add(key(found.at))
  }

  // What fits on the grass. A tree is as high as two blocks.
  const plants: Plant[] = []
  const high: Vec[] = []
  let trees = 0
  for (const at of [...grass].sort(() => random() - 0.5)) {
    const up = (n: number) =>
      Array.from({ length: n }, (_, i) => add(at, [0, i + 1, 0]))
    const isFree = (n: number) =>
      up(n).every((c) => !taken.has(key(c))) &&
      isGood([...grass, ...high, ...up(n)])
    if (trees < 4 && isFree(2)) {
      const kind = trees++ === 1 ? 'dandelion' : 'tree'
      plants.push({
        at,
        kind,
        ...(kind === 'tree' && { size: 1.1 + random() * 0.45 }),
      })
      high.push(...up(2))
    } else if (plants.length < 8 && random() < 0.5 && isFree(1)) {
      plants.push({ at, kind: random() < 0.6 ? 'bush' : 'mushroom' })
      high.push(...up(1))
    }
  }
  console.error(
    level.id.padEnd(7),
    `${grass.length} grass, ${plants.map((p) => p.kind).join(' ')}, first view ${JSON.stringify(lookOf(scenes[1]?.view ?? first))}`,
  )
  return { grass, plants }
}

const out: Record<string, Ground> = {}
for (const level of bare) if (!level.gap) out[level.id] = groundOf(level)
console.log(JSON.stringify(out))
