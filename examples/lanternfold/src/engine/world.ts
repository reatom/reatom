/**
 * The rule of the game: if two floors look connected on the screen, they are
 * connected.
 *
 * The camera looks along (1, 1, 1), so points that differ by a multiple of that
 * vector land on the same pixel. Everything here is pure data in, data out: the
 * same functions drive the game, the hints and the tests.
 */

export type Vec = readonly [number, number, number]
export type Dir = '+x' | '-x' | '+y' | '-y' | '+z' | '-z'
export type Axis = 'x' | 'y' | 'z'

export const DIRS: Record<Dir, Vec> = {
  '+x': [1, 0, 0],
  '-x': [-1, 0, 0],
  '+y': [0, 1, 0],
  '-y': [0, -1, 0],
  '+z': [0, 0, 1],
  '-z': [0, 0, -1],
}
const DIR_LIST = Object.keys(DIRS) as Dir[]

export const add = (a: Vec, b: Vec, k = 1): Vec => [
  a[0] + b[0] * k,
  a[1] + b[1] * k,
  a[2] + b[2] * k,
]
export const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k]
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const same = (a: Vec, b: Vec) =>
  Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-3

/** Position on the screen, in world units. Depth does not change it. */
export const project = (p: Vec): [number, number] => [
  (p[0] - p[2]) / Math.SQRT2,
  (2 * p[1] - p[0] - p[2]) / Math.sqrt(6),
]
/** Distance to the camera plane, in steps of (1, 1, 1). Bigger is closer. */
export const depth = (p: Vec) => (p[0] + p[1] + p[2]) / 3

const screenKey = (p: Vec) =>
  `${Math.round((p[0] - p[1]) * 24)},${Math.round((p[2] - p[1]) * 24)}`

/** How a face is painted. The view turns these names into shader patterns. */
export type Paint =
  | 'plain'
  | 'tile'
  | 'trim'
  | 'brick'
  | 'window'
  | 'windows'
  | 'door'
  | 'magnet'
  | 'goal'
  | 'plate'
  | 'grip'
  | 'water'
  | 'fall'
  | 'grass'
  | 'arch'
  | 'none'

export interface Block {
  kind: 'cube' | 'stair' | 'step' | 'water'
  at: Vec
  /** Colour family from the palette of the level. */
  tone: number
  /** The robot can stand on the top. */
  walk?: boolean
  /** Faces where the magnet feet of the robot hold. */
  magnet?: Dir[]
  paint?: Partial<Record<Dir, Paint>>
  /** `stair`: the way up. `step`: the way in and the way out. */
  up?: Dir
  from?: Dir
  to?: Dir
  /** `step`: height of the low and the high edge, and how deep it goes. */
  low?: number
  rise?: number
  deep?: number
  /** `step`: more sides to leave at the height of the top. */
  exits?: Dir[]
  /** Someone sits here, so nobody can pass. */
  taken?: boolean
  /** `water`: sides where the water can enter or leave. */
  open?: Dir[]
}

export interface Mover {
  kind: 'turn' | 'slide'
  /** `turn`: the axis and a point on it. */
  axis?: Axis
  pivot?: Vec
  /** `slide`: the direction of the positive state. */
  dir?: Dir
  /** `slide`: how many floors one state is away from the next. */
  pace?: number
  /** Without limits, a turn goes round. */
  min?: number
  max?: number
  start: number
  /** `turn`: comes out of the wall this far while it turns. */
  pop?: number
  /** It does not move while the robot stands on it. */
  empty?: boolean
  /** Nobody drags it: a plate or water moves it. */
  auto?: boolean
}

export interface Group {
  id: string
  parent?: string
  mover?: Mover
  blocks: Block[]
  /**
   * Moves a point along the view, in steps of (1, 1, 1). It is invisible on the
   * screen and only changes what covers what. This is what makes a closed
   * impossible figure possible to draw: every joint looks right.
   */
  fold?: (p: Vec) => number
  /** The fold works only in these poses. */
  foldWhen?: (state: State) => boolean
}

export interface Plate {
  /** Block with the plate. */
  at: Vec
  group?: string
  set: Record<string, number>
}

export interface Place {
  at: Vec
  group?: string
  face?: Dir
}

export interface LevelShape {
  groups: Group[]
  start: Place & { look?: Dir }
  goal: Place
  /** Fireflies: extra, never needed to win. */
  sparks?: Place[]
  plates?: Plate[]
  /** Moves the `auto` parts that follow from the others, such as a mill. */
  derive?: (state: State, shape: LevelShape) => State
}

/** Snapped pose of every mover. */
export type State = Readonly<Record<string, number>>

// ---------------------------------------------------------------- transforms

export interface Pose {
  /** Rotation, as rows. */
  r: readonly [Vec, Vec, Vec]
  t: Vec
}
const IDENTITY: Pose = {
  r: [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ],
  t: [0, 0, 0],
}
export const turnVec = (pose: Pose, v: Vec): Vec => [
  dot(pose.r[0], v),
  dot(pose.r[1], v),
  dot(pose.r[2], v),
]
export const movePoint = (pose: Pose, p: Vec): Vec =>
  add(turnVec(pose, p), pose.t)

const compose = (a: Pose, b: Pose): Pose => {
  const col = (i: number): Vec => [b.r[0][i]!, b.r[1][i]!, b.r[2][i]!]
  const row = (r: Vec): Vec => [dot(r, col(0)), dot(r, col(1)), dot(r, col(2))]
  return {
    r: [row(a.r[0]), row(a.r[1]), row(a.r[2])],
    t: movePoint(a, b.t),
  }
}

const COS = [1, 0, -1, 0]
const SIN = [0, 1, 0, -1]
const moverPose = (mover: Mover, value: number): Pose => {
  if (mover.kind === 'slide') {
    return {
      r: IDENTITY.r,
      t: scale(DIRS[mover.dir!], value * (mover.pace ?? 1)),
    }
  }
  const q = ((value % 4) + 4) % 4
  const c = COS[q]!
  const s = SIN[q]!
  const r: Pose['r'] =
    mover.axis === 'x'
      ? [
          [1, 0, 0],
          [0, c, -s],
          [0, s, c],
        ]
      : mover.axis === 'y'
        ? [
            [c, 0, s],
            [0, 1, 0],
            [-s, 0, c],
          ]
        : [
            [c, -s, 0],
            [s, c, 0],
            [0, 0, 1],
          ]
  const pivot = mover.pivot!
  const turned = turnVec({ r, t: [0, 0, 0] }, pivot)
  return { r, t: add(pivot, turned, -1) }
}

export const poses = (shape: LevelShape, state: State): Map<string, Pose> => {
  const result = new Map<string, Pose>()
  // Parents come before their children in `groups`.
  for (const group of shape.groups) {
    const own = group.mover
      ? moverPose(group.mover, state[group.id] ?? group.mover.start)
      : IDENTITY
    const parent = group.parent ? result.get(group.parent)! : IDENTITY
    result.set(group.id, compose(parent, own))
  }
  return result
}

export const startState = (shape: LevelShape): State => {
  const state: Record<string, number> = {}
  for (const group of shape.groups) {
    if (group.mover) state[group.id] = group.mover.start
  }
  return settle(shape, state)
}

/** Turns are the same after a full circle. */
export const normalize = (mover: Mover, value: number) =>
  mover.kind === 'turn' && mover.min === undefined
    ? ((value % 4) + 4) % 4
    : Math.max(mover.min ?? 0, Math.min(mover.max ?? 0, value))

export const settle = (shape: LevelShape, state: State): State =>
  shape.derive ? shape.derive(state, shape) : state

// --------------------------------------------------------------------- nodes

export interface Port {
  /** Middle of the edge. */
  mid: Vec
  /** Way out of the tile. */
  out: Vec
}

/** A place to stand, in the coordinates of its group. */
export interface Spot {
  id: number
  group: string
  block: Block
  face: Dir
  kind: 'face' | 'stair' | 'step'
  center: Vec
  normal: Vec
  ports: Port[]
  magnet: boolean
}

interface Box {
  group: Group
  min: Vec
  max: Vec
}

const key = (p: Vec) => p.map(Math.round).join()

export const spotsOf = (shape: LevelShape): Spot[] => {
  const spots: Spot[] = []
  const push = (spot: Omit<Spot, 'id'>) =>
    spots.push({ ...spot, id: spots.length })

  for (const group of shape.groups) {
    const filled = new Set(
      group.blocks.filter((b) => b.kind === 'cube').map((b) => key(b.at)),
    )
    for (const block of group.blocks) {
      if (block.taken) continue
      if (block.kind === 'cube') {
        for (const face of DIR_LIST) {
          const magnet = block.magnet?.includes(face) ?? false
          if (!magnet && !block.walk) continue
          const normal = DIRS[face]
          if (filled.has(key(add(block.at, normal)))) continue
          const center = add(block.at, normal, 0.5)
          push({
            group: group.id,
            block,
            face,
            kind: 'face',
            center,
            normal,
            magnet,
            ports: DIR_LIST.filter((d) => dot(DIRS[d], normal) === 0).map(
              (d) => ({ mid: add(center, DIRS[d], 0.5), out: DIRS[d] }),
            ),
          })
        }
      }
      if (block.kind === 'stair') {
        const up = DIRS[block.up!]
        push({
          group: group.id,
          block,
          face: '+y',
          kind: 'stair',
          center: block.at,
          normal: DIRS['+y'],
          magnet: false,
          ports: [
            {
              mid: add(add(block.at, up, -0.5), DIRS['+y'], -0.5),
              out: scale(up, -1),
            },
            { mid: add(add(block.at, up, 0.5), DIRS['+y'], 0.5), out: up },
          ],
        })
      }
      if (block.kind === 'step') {
        const from = DIRS[block.from!]
        const to = DIRS[block.to!]
        const base: Vec = [block.at[0], block.low!, block.at[2]]
        const top = add(base, DIRS['+y'], block.rise!)
        push({
          group: group.id,
          block,
          face: '+y',
          kind: 'step',
          center: top,
          normal: DIRS['+y'],
          magnet: false,
          ports: [
            { mid: add(base, from, 0.5), out: from },
            { mid: add(top, to, 0.5), out: to },
            ...(block.exits ?? []).map((d) => ({
              mid: add(top, DIRS[d], 0.5),
              out: DIRS[d],
            })),
          ],
        })
      }
    }
  }
  return spots
}

const boxesOf = (group: Group): Box[] => {
  const boxes: Box[] = []
  const box = (min: Vec, max: Vec) => boxes.push({ group, min, max })
  for (const block of group.blocks) {
    const [x, y, z] = block.at
    if (block.kind === 'cube' || block.kind === 'water') {
      box([x - 0.5, y - 0.5, z - 0.5], [x + 0.5, y + 0.5, z + 0.5])
    } else if (block.kind === 'stair') {
      box([x - 0.5, y - 0.5, z - 0.5], [x + 0.5, y, z + 0.5])
      const up = DIRS[block.up!]
      box(
        [x - 0.5 + (up[0] > 0 ? 0.5 : 0), y, z - 0.5 + (up[2] > 0 ? 0.5 : 0)],
        [
          x + 0.5 - (up[0] < 0 ? 0.5 : 0),
          y + 0.5,
          z + 0.5 - (up[2] < 0 ? 0.5 : 0),
        ],
      )
    } else {
      const top = block.low! + block.rise!
      box([x - 0.5, top - (block.deep ?? 1), z - 0.5], [x + 0.5, top, z + 0.5])
    }
  }
  return boxes
}

// --------------------------------------------------------------------- graph

export interface Edge {
  to: number
  /** Index of the ports that touch. */
  out: number
  in: number
  /** The floors touch in space, not only on the screen. */
  real: boolean
  /** The robot turns over an edge to another side of the wall. */
  bend: boolean
}

export interface PlacedSpot {
  spot: Spot
  center: Vec
  normal: Vec
  ports: Port[]
  /** Steps along the view that bring the spot to where it is drawn. */
  fold: number
  active: boolean
  /** Nothing in front of the middle of the tile. */
  visible: boolean
}

export interface Graph {
  spots: PlacedSpot[]
  edges: Edge[][]
}

interface PlacedBox {
  min: Vec
  max: Vec
  home: Box
  pose: Pose
  folded: boolean
}

export interface Compiled {
  shape: LevelShape
  spots: Spot[]
  boxes: Map<string, Box[]>
}

export const compile = (shape: LevelShape): Compiled => ({
  shape,
  spots: spotsOf(shape),
  boxes: new Map(shape.groups.map((g) => [g.id, boxesOf(g)])),
})

const isFolded = (group: Group, state: State) =>
  !!group.fold && (group.foldWhen?.(state) ?? true)

const unmove = (pose: Pose, p: Vec): Vec => {
  const q = add(p, pose.t, -1)
  return [
    pose.r[0][0] * q[0] + pose.r[1][0] * q[1] + pose.r[2][0] * q[2],
    pose.r[0][1] * q[0] + pose.r[1][1] * q[1] + pose.r[2][1] * q[2],
    pose.r[0][2] * q[0] + pose.r[1][2] * q[1] + pose.r[2][2] * q[2],
  ]
}

const placeBoxes = (
  { shape, boxes }: Compiled,
  state: State,
  at: Map<string, Pose>,
): PlacedBox[] =>
  shape.groups.flatMap((group) => {
    const pose = at.get(group.id)!
    const folded = isFolded(group, state)
    return boxes.get(group.id)!.map((home) => {
      const a = movePoint(pose, home.min)
      const b = movePoint(pose, home.max)
      return {
        min: [
          Math.min(a[0], b[0]),
          Math.min(a[1], b[1]),
          Math.min(a[2], b[2]),
        ] as Vec,
        max: [
          Math.max(a[0], b[0]),
          Math.max(a[1], b[1]),
          Math.max(a[2], b[2]),
        ] as Vec,
        home,
        pose,
        folded,
      }
    })
  })

/** How far in front of the point the closest box is. Below 0: nothing. */
const cover = (boxes: PlacedBox[], p: Vec, fold: number): number => {
  let best = -1
  for (const box of boxes) {
    let near = Infinity
    let far = -Infinity
    for (let i = 0; i < 3; i++) {
      near = Math.min(near, box.max[i]! - p[i]!)
      far = Math.max(far, box.min[i]! - p[i]!)
    }
    // The line along the view leaves the box at `near`.
    if (near - far < 1e-3) continue
    const hit = box.folded
      ? near + box.home.group.fold!(unmove(box.pose, add(p, [1, 1, 1], near)))
      : near
    best = Math.max(best, hit - fold)
  }
  return best
}

const inside = (boxes: PlacedBox[], p: Vec) =>
  boxes.some((b) => p.every((v, i) => v > b.min[i]! && v < b.max[i]!))

export const graphOf = (compiled: Compiled, state: State): Graph => {
  const { shape, spots } = compiled
  const at = poses(shape, state)
  const boxes = placeBoxes(compiled, state, at)
  const groups = new Map(shape.groups.map((g) => [g.id, g]))

  const placed = spots.map((spot): PlacedSpot => {
    const pose = at.get(spot.group)!
    const group = groups.get(spot.group)!
    const center = movePoint(pose, spot.center)
    const normal = turnVec(pose, spot.normal)
    const active =
      (normal[1] > 0.5 || (spot.magnet && normal[1] > -0.5)) &&
      !inside(
        boxes,
        add(center, normal, 0.5 + (spot.kind === 'stair' ? 0.3 : 0)),
      )
    const fold = isFolded(group, state) ? group.fold!(spot.center) : 0
    return {
      spot,
      center,
      normal,
      ports: spot.ports.map((port) => ({
        mid: movePoint(pose, port.mid),
        out: turnVec(pose, port.out),
      })),
      fold,
      active,
      visible:
        active &&
        depth(normal) > 0 &&
        cover(boxes, add(center, normal, 0.05), fold) < 0.02,
    }
  })

  /** The strip of the tile next to the edge is on the screen. */
  const shows = (tile: PlacedSpot, port: Port) => {
    if (depth(tile.normal) <= 0) return false
    const { spot } = tile
    const group = groups.get(spot.group)!
    const folded = isFolded(group, state)
    const pose = at.get(spot.group)!
    const side: Vec = [
      port.out[1] * tile.normal[2] - port.out[2] * tile.normal[1],
      port.out[2] * tile.normal[0] - port.out[0] * tile.normal[2],
      port.out[0] * tile.normal[1] - port.out[1] * tile.normal[0],
    ]
    return [-0.35, 0, 0.35].every((k) => {
      // A higher step in front hides a strip as wide as its rise.
      const deep = spot.kind === 'step' ? 0.3 : 0.12
      let p = add(add(port.mid, port.out, -deep), side, k)
      p = add(p, tile.normal, spot.kind === 'stair' ? 0.16 : 0.03)
      if (spot.kind === 'step') {
        p = [p[0], tile.center[1] + 0.03, p[2]]
      }
      const fold = folded ? group.fold!(unmove(pose, p)) : 0
      return cover(boxes, p, fold) < 0.05
    })
  }

  const byKey = new Map<string, { tile: PlacedSpot; index: number }[]>()
  for (const tile of placed) {
    if (!tile.active) continue
    tile.ports.forEach((port, index) => {
      const k = screenKey(port.mid)
      const list = byKey.get(k)
      if (list) list.push({ tile, index })
      else byKey.set(k, [{ tile, index }])
    })
  }

  const edges: Edge[][] = placed.map(() => [])
  for (const list of byKey.values()) {
    for (const a of list) {
      for (const b of list) {
        if (a.tile === b.tile) continue
        const pa = a.tile.ports[a.index]!
        const pb = b.tile.ports[b.index]!
        const flat =
          same(a.tile.normal, b.tile.normal) && same(pa.out, scale(pb.out, -1))
        const magnets = a.tile.spot.magnet && b.tile.spot.magnet
        const over =
          magnets && same(pa.out, b.tile.normal) && same(pb.out, a.tile.normal)
        const corner =
          magnets &&
          same(pa.out, scale(b.tile.normal, -1)) &&
          same(pb.out, scale(a.tile.normal, -1))
        if (!flat && !over && !corner) continue
        const real = same(pa.mid, pb.mid)
        if (!real && !(shows(a.tile, pa) && shows(b.tile, pb))) continue
        edges[a.tile.spot.id]!.push({
          to: b.tile.spot.id,
          out: a.index,
          in: b.index,
          real,
          bend: !flat,
        })
      }
    }
  }
  return { spots: placed, edges }
}

export const findSpot = (spots: Spot[], place: Place): Spot => {
  const spot = spots.find(
    (s) =>
      same(s.block.at, place.at) &&
      (place.group === undefined || s.group === place.group) &&
      s.face === (place.face ?? '+y'),
  )
  if (!spot) throw new Error(`No place to stand at ${place.at}`)
  return spot
}

/** Shortest way, without the first spot. */
export const route = (
  graph: Graph,
  from: number,
  to: number,
): number[] | null => {
  if (from === to) return []
  const back = new Map<number, number>([[from, from]])
  const queue = [from]
  for (const at of queue) {
    for (const edge of graph.edges[at]!) {
      if (back.has(edge.to)) continue
      back.set(edge.to, at)
      if (edge.to === to) {
        const way = [to]
        while (back.get(way[0]!) !== from) way.unshift(back.get(way[0]!)!)
        return way
      }
      queue.push(edge.to)
    }
  }
  return null
}

/** Pairs of boxes from different groups that share space. */
export const clashes = (compiled: Compiled, state: State): string[] => {
  const boxes = placeBoxes(compiled, state, poses(compiled.shape, state))
  const found = new Set<string>()
  for (const [i, a] of boxes.entries()) {
    for (const b of boxes.slice(i + 1)) {
      if (a.home.group === b.home.group) continue
      if (
        [0, 1, 2].every(
          (k) => a.min[k]! < b.max[k]! - 0.01 && b.min[k]! < a.max[k]! - 0.01,
        )
      ) {
        found.add(
          `${a.home.group.id} ${a.min.map((v) => v + 0.5)} × ${b.home.group.id}`,
        )
      }
    }
  }
  return [...found]
}

/** Points on the sides of a box that the camera can see. */
const facePoints = (boxes: PlacedBox[], { min, max }: PlacedBox): Vec[] => {
  const points: Vec[] = []
  const steps = [0.1, 0.3, 0.5, 0.7, 0.9]
  for (const i of [0, 1, 2]) {
    for (const u of steps) {
      for (const v of steps) {
        const p = [0, 0, 0]
        const [j, k] = [(i + 1) % 3, (i + 2) % 3] as const
        p[i] = max[i]!
        p[j] = min[j]! + (max[j]! - min[j]!) * u
        p[k] = min[k]! + (max[k]! - min[k]!) * v
        // A side that touches another block is never drawn.
        const out = [...p]
        out[i]! += 0.02
        if (!inside(boxes, out as unknown as Vec)) {
          points.push(p as unknown as Vec)
        }
      }
    }
  }
  return points
}

const nameOf = ({ home, max }: PlacedBox) =>
  `${home.group.id} ${max.map((v) => Math.round((v - 0.5) * 10) / 10)}`

/**
 * What the fold draws in the wrong order.
 *
 * Blocks that touch in space must cover each other as without a fold. At a
 * false joint it is the other way round: the front floor is far behind, and
 * nothing of the part behind the joint may cover it.
 */
export const misdrawn = (compiled: Compiled, state: State): string[] => {
  const boxes = placeBoxes(compiled, state, poses(compiled.shape, state))
  const flat = boxes.map((box) => ({ ...box, folded: false }))
  const foldAt = (box: PlacedBox, p: Vec) =>
    box.folded ? box.home.group.fold!(unmove(box.pose, p)) : 0
  const found = new Set<string>()

  for (const [i, a] of boxes.entries()) {
    const near = boxes.flatMap((b, k) =>
      k !== i &&
      (a.folded || b.folded) &&
      [0, 1, 2].every(
        (n) => a.min[n]! <= b.max[n]! + 0.01 && b.min[n]! <= a.max[n]! + 0.01,
      )
        ? [k]
        : [],
    )
    if (!near.length) continue
    for (const p of facePoints(boxes, a)) {
      const fold = foldAt(a, p)
      for (const k of near) {
        const b = boxes[k]!
        // The view leaves the block through a side that is never drawn.
        const exits = b.max.map((v, n) => v - p[n]!)
        const side = exits.indexOf(Math.min(...exits))
        const leave = add(p, [1, 1, 1], exits[side]!).map((v, n) =>
          n === side ? v + 0.02 : v - 0.001,
        ) as unknown as Vec
        const kin = boxes.filter((c) => c.home.group === b.home.group)
        if (inside(kin, leave)) continue
        const real = cover([flat[k]!], p, 0)
        // On the edge of a block both answers are fine.
        if (Math.abs(real) < 0.02 || real === -1) continue
        if (real > 0 !== cover([b], p, fold) > 0) {
          found.add(`${nameOf(a)} and ${nameOf(b)}`)
        }
      }
    }
  }

  const { spots, edges } = graphOf(compiled, state)
  for (const [id, list] of edges.entries()) {
    const back = spots[id]!
    const theirs = boxes.filter((b) => b.home.group.id === back.spot.group)
    for (const edge of list) {
      const front = spots[edge.to]!
      const { out } = back.ports[edge.out]!
      if (edge.real || edge.bend || out[0] + out[1] + out[2] < 0) continue
      if (back.spot.group === front.spot.group) continue
      const under = add(front.center, front.normal, -0.2)
      const block = boxes.find(
        (b) =>
          b.home.group.id === front.spot.group &&
          under.every((v, n) => v > b.min[n]! && v < b.max[n]!),
      )!
      for (const p of facePoints(boxes, block)) {
        if (cover(theirs, p, foldAt(block, p)) > -0.02) {
          found.add(
            `${back.spot.block.at} over the false ${front.spot.block.at}`,
          )
        }
      }
    }
  }
  return [...found]
}
