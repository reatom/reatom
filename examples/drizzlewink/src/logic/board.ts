import { occlusion } from './occlusion'

export type Point = readonly [number, number, number] // centre of a tile TOP, Y up
export type Stair = { p: Point; dir: Point }
export type Mechanism = {
  stairs?: readonly Stair[]
  id: string
  tiles: readonly Point[] // walkable members at value 0
  solids: readonly Point[] // non-walkable members at value 0
  handle: { p: Point; face: 'top' | 'x' | 'z' }
  detents: readonly number[]
  start: number // index into detents
  wrap: boolean // 4-detent turns
  pad?: number // tile id that enables it
} & ({ kind: 'slide'; axis: Point } | { kind: 'turn'; pivot: Point })
// IDs: static tiles, static stairs, then each mechanism's tiles and stairs.
// Hidden nodes retain their IDs in every pose.
export type Level = {
  // Ordered node IDs. The last node flows back to the first.
  water?: readonly (readonly number[])[]
  trail?: {
    kind: 'hose' | 'rail' | 'vine' | 'carpet'
    loops: readonly (readonly number[])[]
  }
  floor?: 'clay'
  reach?: readonly Point[]
  stairs?: readonly Stair[]
  n: number
  name: string
  tiles: readonly Point[]
  mechanisms: readonly Mechanism[]
  start: number
  startFacing: Point
  goal: number
  goalFacing: Point
  pot: Point
  flower: { petals: number; color: string }
  solids: readonly {
    p: Point
    kind:
      | 'bed'
      | 'wall'
      | 'pot'
      | 'tower'
      | 'stake'
      | 'house'
      | 'door'
      | 'port'
      | 'earth'
      | 'tunnel'
      | 'storey'
      | 'bluedoor'
  }[]
  props: readonly {
    seed?: number
    p: Point
    kind:
      | 'tuft'
      | 'gourd'
      | 'tree'
      | 'lettuce'
      | 'carrots'
      | 'fence'
      | 'crow'
      | 'climber'
      | 'great'
      | 'bush'
      | 'lamp'
      | 'bloom'
      | 'mush'
      | 'pipe'
  }[]
  extent: readonly [number, number, number, number]
}
export function project([x, y, z]: Point) {
  return [(x - z) / Math.SQRT2, (2 * y - x - z) / Math.sqrt(6)] as const
}

export function offset([x, y, z]: Point, [a, b, c]: Point, k: number): Point {
  return [x + a * k, y + b * k, z + c * k]
}

export function transform(m: Mechanism, point: Point, pose: number): Point {
  const n = m.detents[pose]
  if (!Number.isSafeInteger(n)) throw Error('Expected integer detent')
  if (m.kind === 'slide') return offset(point, m.axis, n)
  const [a, , b] = m.pivot
  let [x, y, z] = point
  for (let i = 0; i < ((n % 4) + 4) % 4; i++) {
    const next = a + z - b
    z = b - x + a
    x = next
  }
  return [x, y, z]
}

export interface Edge {
  to: number
  projected: boolean
  exit: Point
  entry: Point
}

const directions: Point[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 0, 1],
  [0, 0, -1],
]
type Port = { mid: Point; dir: Point }

function portsAt(center: Point, stair?: Stair): Port[] {
  if (!stair)
    return directions.map((dir) => ({ dir, mid: offset(center, dir, 0.5) }))
  const { p, dir } = stair
  return [
    { dir: offset([0, 0, 0], dir, -1), mid: offset(p, dir, -0.5) },
    { dir, mid: offset(offset(p, dir, 0.5), [0, 1, 0], 1) },
  ]
}

// All ports are horizontal unit segments perpendicular to their direction.
// Opposite directions and equal screen midpoints therefore match both ends.
function mates(a: Port, b: Port) {
  const [x, y, z] = a.mid
  const [u, v, w] = b.mid
  return (
    a.dir[0] === -b.dir[0] &&
    a.dir[2] === -b.dir[2] &&
    x - y === u - v &&
    z - y === w - v
  )
}

export function board(level: Level, poses: readonly number[]) {
  const solids = level.solids.map((s) => s.p)
  const points: Point[] = []
  const stairs = new Map<number, Stair>()
  const owners: (string | undefined)[] = []
  function add(p: Point, owner?: string, dir?: Point) {
    if (dir) {
      if (!directions.some((d) => d.every((v, i) => v === dir[i])))
        throw Error('Expected horizontal unit stair direction')
      stairs.set(points.length, { p, dir })
    }
    points.push(dir ? offset(p, [0, 1, 0], 0.5) : p)
    owners.push(owner)
  }
  for (const p of level.tiles) add(p)
  for (const { p, dir } of level.stairs ?? []) add(p, undefined, dir)
  level.mechanisms.forEach((m, i) => {
    const place = (p: Point) => transform(m, p, poses[i])
    for (const p of m.solids) solids.push(place(p))
    for (const p of m.tiles) add(place(p), m.id)
    for (const { p, dir } of m.stairs ?? []) {
      const base = place(p)
      add(base, m.id, offset(place(offset(p, dir, 1)), base, -1))
    }
  })
  const hidden = occlusion(points, stairs, solids)
  const ports = points.map((p, i) => portsAt(p, stairs.get(i)))
  const edges = points.map(() => [] as Edge[])
  for (const [i, from] of ports.entries()) {
    if (hidden.has(i)) continue
    for (let j = i + 1; j < ports.length; j++) {
      if (hidden.has(j)) continue
      for (const a of from)
        for (const b of ports[j]) {
          if (!mates(a, b)) continue
          const projected = a.mid[1] !== b.mid[1]
          edges[i].push({ to: j, projected, exit: a.mid, entry: b.mid })
          edges[j].push({ to: i, projected, exit: b.mid, entry: a.mid })
        }
    }
  }
  return { points, owners, stairs, ports, edges, hidden, solids }
}
export type Board = ReturnType<typeof board>

export function foot(b: Board, from: number, to: number, t: number): Point {
  const edge = b.edges[from].find((e) => e.to === to)!
  const [a, c, k] =
    t < 0.5
      ? ([b.points[from], edge.exit, 2 * t] as const)
      : ([edge.entry, b.points[to], 2 * t - 1] as const)
  return offset(a, offset(c, a, -1), k)
}
