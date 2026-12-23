/** Finds layouts. `node tools/search.ts cup|sun [seconds] [seed]` */
import { level, one, row, stone, water } from '../src/levels/build.ts'
import {
  add,
  angleBetween,
  DIRS,
  jointsOf,
  lookOf,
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
/** In through one look, then the player turns on while Wink stands on it. */
const sun = (): Level => {
  const [g, h] = [pick(gaps), pick(gaps)]
  const b = add([-1, 0, 0], g, pick([1, -1]))
  const c = add([2, 0, 0], h, pick([1, -1]))
  return level('sun', {
    start: add(b, [-2, 0, 0]),
    goal: add(c, [1, 0, 0]),
    pot: add(c, [2, 0, 0]),
    look: { yaw: 0, pitch: 32 },
    parts: { sunflower: { kind: 'sun', pivot: [0, 0, 0] } },
    blocks: [
      row(add(b, [-2, 0, 0]), b),
      row([0, 0, 0], [0, 0, 1], 'p', { part: 'sunflower' }),
      row(c, add(c, [1, 0, 0])),
      one(add(c, [2, 0, 0]), 'g'),
    ],
    ends: [
      stone('a', b, '+x'),
      stone('back', [0, 0, 0], '-z', { part: 'sunflower' }),
      stone('tip', [0, 0, 1], '+z', { part: 'sunflower' }),
      stone('b', c, '-x'),
    ],
  })
}
const found: { score: number; text: string }[] = []
let tried = 0
for (const end = Date.now() + +seconds * 1000; Date.now() < end; tried++) {
  const l = kind === 'sun' ? sun() : cup()
  const cells = l.blocks.map((b) => b.at)
  if (new Set(cells.map(String)).size < cells.length) continue
  // One free cell above every floor.
  const under = (a: Vec, b: Vec) =>
    a[0] === b[0] && a[2] === b[2] && b[1] > a[1] && b[1] < a[1] + 3
  if (cells.some((a) => cells.some((b) => under(a, b)))) continue
  const r = solve(l)
  if (!r.moves || r.stuck.length) continue
  const turns = r.moves.filter((m) => m.kind === 'turn')
  if (turns.length !== 2 || angleBetween(turns[0].to, turns[1].to) < 50)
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
    score: Math.hypot(wide(0), wide(2)) + wide(1) * 0.7,
    text: `${wide(0)}x${wide(1)}x${wide(2)} ${turns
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
