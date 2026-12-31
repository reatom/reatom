/** Finds layouts. `node tools/search.ts KIND [seconds] [seed]` */
import { level, one, row, stone, water } from '../src/levels/build.ts'
import {
  add,
  angleBetween,
  approachOf,
  DIRS,
  jointsOf,
  lookOf,
  place,
  sameView,
  see,
  startOf,
  type Level,
  type Side,
  SIDES,
  solve,
  type Vec,
  views,
} from '../src/rules.ts'

const [, , kind = 'cup', seconds = '20', seed0 = '1'] = process.argv
let seed = +seed0 * 7919
const random = () =>
  (seed = (Math.imul(seed, 48271) >>> 0) % 2147483647) / 2147483647
const pick = <T>(l: readonly T[]) => l[Math.floor(random() * l.length)]
const back = (s: Side) => ((s[0] === '+' ? '-' : '+') + s[1]) as Side
const gaps: Vec[] = []
for (let x = -4; x <= 4; x++)
  for (let y = 1; y <= 3; y++)
    for (let z = -4; z <= 4; z++) {
      const { yaw, pitch } = lookOf([x, y, z])
      const side = ((yaw % 90) + 90) % 90
      if (
        Math.hypot(x, y, z) < 5.4 &&
        Math.hypot(x, y, z) > 3.3 &&
        pitch > 22 &&
        pitch < 48 &&
        side > 15 &&
        side < 75
      )
        gaps.push([x, y, z])
    }
/** The near island runs to the viewer, so its wall does not hide the seam. */
const gapFor = (out: Side) =>
  pick(gaps.filter((g) => g[0] * DIRS[out][0] + g[2] * DIRS[out][2] > 0))
const over = (at: Vec, out: Side, gap: Vec) => add(add(at, DIRS[out]), gap)

const cup = (): Level => {
  const g1 = gapFor('+x')
  const c = over([0, 0, 0], '+x', g1)
  const o = pick(['+x', '+z', '-z'] as const)
  const g2 = gapFor(o)
  const root = over(c, o, g2)
  const leaf = add(root, DIRS[pick(SIDES.filter((s) => s !== back(o)))])
  const line = pick(SIDES)
  const way = (k: number) => add(leaf, DIRS[line], k)
  return level('cup', {
    start: way(-2),
    goal: way(2),
    pot: way(3),
    look: { yaw: 0, pitch: 32 },
    parts: { fern: { kind: 'fern' } },
    blocks: [
      one([-1, 0, 0], 'w', { spring: true }),
      one([0, 0, 0], 'w'),
      one(c, 'c', { in: 'b', out: 'c' }),
      one(root, 'r', { feeds: 'fern' }),
      row(way(-2), way(-1)),
      one(leaf, 'p', { part: 'fern' }),
      row(way(1), way(2)),
      one(way(3), 'g'),
    ],
    ends: [
      water('a', [0, 0, 0], '+x'),
      water('b', c, '-x'),
      water('c', c, o),
      water('d', root, back(o)),
    ],
  })
}
/** Shorter gaps, so the flower is large on the screen. */
const near: Vec[] = []
for (let x = -3; x <= 3; x++)
  for (const y of [1, 2])
    for (let z = -3; z <= 3; z++) {
      const { pitch } = lookOf([x, y, z])
      const long = Math.hypot(x, y, z)
      if (long > 2.4 && long < 4 && pitch > 20 && pitch < 52)
        near.push([x, y, z])
    }
/** In through one look, then the player turns on while Wink stands on it. */
const sun = (): Level => {
  const [g, h] = [pick(near), pick(near)]
  const b = add([-1, 0, 0], g, pick([1, -1]))
  const c = add([2, 0, 0], h, pick([1, -1]))
  return level('sun', {
    start: add(b, [-1, 0, 0]),
    goal: add(c, [1, 0, 0]),
    pot: add(c, [1, 0, -1]),
    look: { yaw: 0, pitch: 32 },
    parts: { sunflower: { kind: 'sun', pivot: [0, 0, 0] } },
    blocks: [
      row(add(b, [-1, 0, 0]), b),
      row([0, 0, 0], [0, 0, 1], 'p', { part: 'sunflower' }),
      row(c, add(c, [1, 0, 0])),
      one(add(c, [1, 0, -1]), 'g'),
    ],
    ends: [
      stone('a', b, '+x'),
      stone('back', [0, 0, 0], '-z', { part: 'sunflower' }),
      stone('tip', [0, 0, 1], '+z', { part: 'sunflower' }),
      stone('b', c, '-x'),
    ],
  })
}
/** Water lifts the leaf under Wink. */
const stream = (): Level => {
  const b = over([0, 0, 0], '+x', gapFor('+x'))
  const pool = add(b, [1, 0, 0])
  const side = pick(SIDES.filter((s) => s !== '-x'))
  const up = add(add(pool, DIRS[side]), [0, 2, 0])
  return level('stream', {
    start: pool,
    goal: add(up, DIRS[side]),
    pot: add(up, DIRS[side], 2),
    look: { yaw: 0, pitch: 30 },
    parts: { lily: { kind: 'lily', rise: 2 } },
    blocks: [
      one([-1, 0, 0], 'w', { spring: true }),
      one([0, 0, 0], 'w'),
      one(b, 'w'),
      one(pool, 'o'),
      one(pool, 'p', { part: 'lily' }),
      row(up, add(up, DIRS[side])),
      one(add(up, DIRS[side], 2), 'g'),
    ],
    ends: [water('a', [0, 0, 0], '+x'), water('b', b, '-x')],
  })
}
/** One stream over two gaps that never close in the same view. */
const stem = (): Level => {
  const b = over([0, 0, 0], '+x', gapFor('+x'))
  const out = pick(['+x', '+z', '-z'] as const)
  const c = out === '+x' ? add(b, [1, 0, 0]) : b
  const d = over(c, out, gapFor(out))
  const pool = add(d, DIRS[out])
  const side = pick(SIDES.filter((s) => s !== back(out)))
  const up = add(add(pool, DIRS[side]), [0, 2, 0])
  return level('stem', {
    start: pool,
    goal: add(up, DIRS[side]),
    pot: add(up, DIRS[side], 2),
    look: { yaw: 0, pitch: 30 },
    parts: { lily: { kind: 'lily', rise: 2 } },
    blocks: [
      one([-1, 0, 0], 'w', { spring: true }),
      one([0, 0, 0], 'w'),
      row(b, c, 'w'),
      one(d, 'w'),
      one(pool, 'o'),
      one(pool, 'p', { part: 'lily' }),
      row(up, add(up, DIRS[side])),
      one(add(up, DIRS[side], 2), 'g'),
    ],
    ends: [
      water('a', [0, 0, 0], '+x', { bud: true }),
      water('b', b, '-x'),
      water('c', c, out),
      water('d', d, back(out)),
    ],
  })
}
/** A stem and a joint in one stream. With `lift`, the bamboo comes first. */
const pipe = (lift: boolean): Level => {
  const part = lift ? { part: 'bamboo' } : {}
  const n1 = over([0, 0, 0], '+x', gapFor('+x'))
  const n2 = add(n1, [1, 0, 0])
  const o2 = pick(['+x', '+z', '-z'] as const)
  const n3 = o2 === '+x' ? n2 : add(n2, DIRS[o2])
  const b1 = over(n3, o2, gapFor(o2))
  const pool = add(b1, DIRS[o2])
  const [s1, s2, o3] = [pick(SIDES), pick(SIDES), pick(SIDES)]
  const stand = pick([
    [0, 0, 1],
    [0, 0, -1],
  ] as Vec[])
  const begin = pick([add(stand, [-1, 0, 0]), add(stand, [0, 0, stand[2]])])
  const f = add(pool, DIRS[s1])
  const up = add(add(pool, DIRS[s2]), [0, 2, 0])
  const low = (at: Vec) => (lift ? add(at, [0, -2, 0]) : at)
  const mid = [...new Map([n1, n2, n3].map((a) => [a.join(), a])).values()]
  return level(lift ? 'bloom' : 'pipe', {
    start: begin,
    goal: add(up, DIRS[s2]),
    pot: add(up, DIRS[s2], 2),
    look: { yaw: 0, pitch: 30 },
    parts: {
      lily: { kind: 'lily', rise: 2 },
      ...(lift && { bamboo: { kind: 'lift', pace: 2, max: 1 } as const }),
    },
    blocks: [
      one([-1, 0, 0], 'w', { spring: true }),
      one([0, 0, 0], 'w'),
      one(stand),
      one(begin),
      ...mid.map((a) => one(low(a), 'w', part)),
      one(b1, 'w'),
      one(pool, 'o'),
      one(pool, 'p', { part: 'lily' }),
      one(f),
      row(up, add(up, DIRS[s2])),
      one(add(up, DIRS[s2], 2), 'g'),
    ],
    ends: [
      water('bud', [0, 0, 0], '+x', { bud: true }),
      water('b', low(n1), '-x', part),
      water('c', low(n3), o2, part),
      water('d', b1, back(o2)),
      stone('e', pick([stand, begin]), o3),
      stone('f', f, back(o3)),
    ],
  })
}
/** The worst floor on the way into the views of the solution, from 0 to 1. */
const approach = (l: Level, r: ReturnType<typeof solve>) => {
  let worst = 1
  for (const move of r.moves!) {
    if (move.kind !== 'turn') continue
    for (const s of r.states) {
      const v = views(l, s).find((v) => sameView(v.direction, move.to))
      if (!v) continue
      const { boxes, ends } = place(l, see(l, s, null))
      for (const j of v.joints)
        worst = Math.min(worst, ...approachOf(boxes, ends, j))
      break
    }
  }
  return worst
}
const kinds: Record<string, () => Level> = {
  cup,
  sun,
  stream,
  stem,
  pipe: () => pipe(false),
  bloom: () => pipe(true),
}
const turnsOf: Record<string, number> = { stream: 1, pipe: 3, bloom: 3 }
const found: { score: number; text: string }[] = []
let tried = 0
for (const end = Date.now() + +seconds * 1000; Date.now() < end; tried++) {
  const l = kinds[kind]()
  const cells = l.blocks.filter((b) => b.part !== 'lily').map((b) => b.at)
  if (new Set(cells.map(String)).size < cells.length) continue
  // One free cell above every floor.
  const under = (a: Vec, b: Vec) =>
    a[0] === b[0] && a[2] === b[2] && b[1] > a[1] && b[1] < a[1] + 3
  if (cells.some((a) => cells.some((b) => under(a, b)))) continue
  const r = solve(l)
  if (!r.moves || r.stuck.length) continue
  const turns = r.moves.filter((m) => m.kind === 'turn')
  if (turns.length !== (turnsOf[kind] ?? 2)) continue
  if (turns.some((t, i) => i && angleBetween(t.to, turns[i - 1].to) < 50))
    continue
  const seen = approach(l, r)
  if (seen < 0.5) continue
  // Every idea of the garden must be necessary.
  const need = ['turn']
  if (need.some((k) => solve(l, undefined, (m) => m.kind === k).moves)) continue
  if (kind === 'bloom' && solve(l, undefined, (m) => m.kind === 'part').moves)
    continue
  if (
    l.parts.lily &&
    !['stream', 'stem'].includes(kind) &&
    solve(l, startOf(l), (_, s) => l.blocks[s.at].part === 'lily').moves
  )
    continue
  const clear = r.states.every(
    (s) =>
      jointsOf(l, s).every(
        ({ verdict, look }) =>
          verdict !== 'half hidden' &&
          (verdict !== 'steep' || look.pitch < 7 || look.pitch > 67),
      ) &&
      views(l, s).every((a, i, all) =>
        all
          .slice(i + 1)
          .every((b) => angleBetween(a.direction, b.direction) > 40),
      ),
  )
  if (!clear) continue
  // Straight from the front a gap is hard to see.
  const flat = (yaw: number) => Math.abs(((yaw + 405) % 90) - 45) < 14
  if (turns.some((t) => flat(lookOf(t.to).yaw))) continue
  // The sunflower must be necessary.
  if (
    kind === 'sun' &&
    solve(l, undefined, (_, s) => l.blocks[s.at].part === 'sunflower').moves
  )
    continue
  const wide = (i: number) =>
    Math.max(...cells.map((c) => c[i])) -
    Math.min(...cells.map((c) => c[i])) +
    1
  found.push({
    score: -seen * 6 + Math.hypot(wide(0), wide(2)) + wide(1) * 0.7,
    text: `seen ${seen.toFixed(2)} ${wide(0)}x${wide(1)}x${wide(2)} ${turns
      .map((t) => {
        const k = lookOf(t.to)
        return `${Math.round(k.yaw)}/${Math.round(k.pitch)}`
      })
      .join(
        ' ',
      )}\n ${l.blocks.map((b) => b.type + b.at).join(' ')}\n ${l.ends.map((e) => e.id + e.at + e.out).join(' ')}`,
  })
}
found.sort((a, b) => a.score - b.score)
console.log(`${found.length} good layouts of ${tried}`)
for (const text of [...new Set(found.map((f) => f.text))].slice(0, 5))
  console.log(text, '\n')
