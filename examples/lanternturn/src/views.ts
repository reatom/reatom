/**
 * Free views. The camera is parallel, so two edges land on the same place of
 * the screen in exactly one direction: along the line between them. This makes
 * the search for joints exact. Nobody has to try all angles.
 */
import { canMove } from '../../lanternfold/src/engine/solver.ts'
import {
  add,
  type Compiled,
  type Dir,
  DIRS,
  dot,
  type Edge,
  findSpot,
  type Graph,
  graphOf,
  type LevelShape,
  movePoint,
  normalize,
  poses,
  same,
  scale,
  startState,
  type State,
  turnVec,
  type Vec,
} from '../../lanternfold/src/engine/world.ts'

/** An open end of a path. Only ends can join; other sides have a kerb. */
export interface End {
  at: Vec
  out: Dir
  /** The part that carries it. Without one, it stands still. */
  group?: string
}

export interface Look {
  /** Degrees around the level, and degrees above the horizon. */
  yaw: number
  pitch: number
}

export interface TurnShape extends LevelShape {
  ends: End[]
  /** How low and how high the camera can go. */
  pitch: readonly [number, number]
  /** Where the camera begins. */
  look: Look
  /** The level opens from here, and the camera moves to `look`. */
  opening?: Look
  /**
   * Every joint that exists: poses of the parts, and two ends. A part that is
   * not named does not matter. The tests compare it with what really happens.
   */
  wanted: { state: State; ends: readonly [number, number] }[]
  /** Joints that a part hides completely. */
  covered?: { state: State; ends: readonly [number, number] }[]
}

const RAD = Math.PI / 180

/** From the level to the viewer. */
export const directionOf = ({ yaw, pitch }: Look): Vec => [
  Math.sin(yaw * RAD) * Math.cos(pitch * RAD),
  Math.sin(pitch * RAD),
  Math.cos(yaw * RAD) * Math.cos(pitch * RAD),
]
export const lookOf = (d: Vec): Look => ({
  yaw: Math.atan2(d[0], d[2]) / RAD,
  pitch: Math.asin(d[1] / Math.hypot(...d)) / RAD,
})
/** Shortest way around, in degrees. */
export const turnBy = (from: number, to: number) =>
  ((((to - from) % 360) + 540) % 360) - 180
export const angleBetween = (a: Vec, b: Vec) =>
  Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) / RAD

/** Two ends that can meet, and what the picture is like when they do. */
export interface Joint {
  /** Ends, by index. `far` is behind `near`. */
  far: number
  near: number
  /** From the edge that is far to the edge that is near. */
  gap: Vec
  look: Look
  verdict:
    | 'joined'
    /** The edges meet, but something hides a part of a floor next to them. */
    | 'hidden'
    /** A whole floor is behind something. Nobody can see that they meet. */
    | 'covered'
    /** The camera cannot go there. */
    | 'out of reach'
}

export interface View {
  look: Look
  direction: Vec
  joints: Joint[]
  /** The longest gap: long gaps need a better aim. */
  reach: number
}

/** An end where it is now. Parts take their ends along. */
export interface PlacedEnd {
  spot: number
  port: number
  center: Vec
  edge: Vec
  out: Vec
}

export const placeEnds = (
  compiled: Compiled,
  level: TurnShape,
  state: State,
): PlacedEnd[] => {
  const at = poses(level, state)
  return level.ends.map((end) => {
    const spot = findSpot(compiled.spots, end)
    const port = spot.ports.findIndex((p) => same(p.out, DIRS[end.out]))
    const pose = at.get(spot.group)!
    return {
      spot: spot.id,
      port,
      center: movePoint(pose, spot.center),
      edge: movePoint(pose, spot.ports[port]!.mid),
      out: turnVec(pose, spot.ports[port]!.out),
    }
  })
}

interface Space {
  group: string
  min: Vec
  max: Vec
}

/** All blocks where they are now. */
export const placeBlocks = (
  compiled: Compiled,
  level: TurnShape,
  state: State,
): Space[] => {
  const at = poses(level, state)
  return [...compiled.boxes].flatMap(([group, boxes]) =>
    boxes.map((box) => {
      const a = movePoint(at.get(group)!, box.min)
      const b = movePoint(at.get(group)!, box.max)
      const pick = (f: typeof Math.min) =>
        [f(a[0], b[0]), f(a[1], b[1]), f(a[2], b[2])] as Vec
      return { group, min: pick(Math.min), max: pick(Math.max) }
    }),
  )
}

/** Is anything in front of the point, seen along `d`? */
const isCovered = (blocks: Space[], p: Vec, d: Vec) => {
  for (const { min, max } of blocks) {
    let enter = 0.01
    let leave = Infinity
    for (let i = 0; i < 3 && enter < leave; i++) {
      if (Math.abs(d[i]!) < 1e-9) {
        if (p[i]! <= min[i]! || p[i]! >= max[i]!) leave = -1
        continue
      }
      const a = (min[i]! - p[i]!) / d[i]!
      const b = (max[i]! - p[i]!) / d[i]!
      enter = Math.max(enter, Math.min(a, b))
      leave = Math.min(leave, Math.max(a, b))
    }
    if (leave - enter > 1e-3) return true
  }
  return false
}

const PLACES = [-0.49, -0.33, -0.17, 0, 0.17, 0.33, 0.49]

/**
 * How much of the floor of an end tile is on the screen. Blocks are whole
 * cubes, so a cover that slips between these points is thinner than a kerb.
 */
const shown = (blocks: Space[], { center }: PlacedEnd, d: Vec) => {
  let count = 0
  for (const x of PLACES) {
    for (const z of PLACES) {
      if (!isCovered(blocks, add(center, [x, 0.01, z]), d)) count++
    }
  }
  return count / PLACES.length ** 2
}

/** Every pair of ends that can ever meet. The list is complete. */
export const allJoints = (
  compiled: Compiled,
  level: TurnShape,
  state: State = startState(level),
): Joint[] => {
  const joints: Joint[] = []
  const { pitch } = level
  const ends = placeEnds(compiled, level, state)
  const blocks = placeBlocks(compiled, level, state)
  const judge = (a: PlacedEnd, b: PlacedEnd, look: Look): Joint['verdict'] => {
    if (look.pitch < pitch[0] || look.pitch > pitch[1]) return 'out of reach'
    const d = directionOf(look)
    const least = Math.min(shown(blocks, a, d), shown(blocks, b, d))
    return least > 0.99 ? 'joined' : least < 0.01 ? 'covered' : 'hidden'
  }
  for (const [i, a] of ends.entries()) {
    for (const [k, b] of ends.entries()) {
      if (k <= i || !same(a.out, scale(b.out, -1))) continue
      const way = add(b.edge, a.edge, -1)
      const length = Math.hypot(...way)
      if (length < 1e-6) continue
      // The higher edge is the one that is closer to the viewer.
      const up = way[1] >= 0 ? 1 : -1
      const gap = scale(way, up)
      const [far, near] = up > 0 ? [i, k] : [k, i]
      const look = lookOf(scale(gap, 1 / length))
      joints.push({ far, near, gap, look, verdict: judge(a, b, look) })
    }
  }
  return joints
}

export const viewsOf = (
  compiled: Compiled,
  level: TurnShape,
  state: State = startState(level),
): View[] => {
  const views: View[] = []
  for (const joint of allJoints(compiled, level, state)) {
    if (joint.verdict !== 'joined') continue
    const reach = Math.hypot(...joint.gap)
    const direction = scale(joint.gap, 1 / reach)
    const known = views.find((v) => angleBetween(v.direction, direction) < 1e-3)
    if (known) {
      known.joints.push(joint)
      known.reach = Math.max(known.reach, reach)
    } else {
      views.push({ look: joint.look, direction, joints: [joint], reach })
    }
  }
  return views
}

// ------------------------------------------------------------------- the pull

/** Degrees around a view where the picture holds, and where it pulls. */
export const holdOf = (view: View) => ({
  // Up to 0.45 of a tile on the screen, but never a pixel hunt.
  hold: Math.min(8, Math.max(4, Math.asin(0.45 / view.reach) / RAD)),
  pull: 7,
})

/** The same look, with the yaw closest to another one: no jump of 360°. */
export const nearLook = (look: Look, to: Look): Look => {
  const off = turnBy(look.yaw, to.yaw)
  return Math.abs(off) + Math.abs(to.pitch - look.pitch) < 1e-6
    ? to
    : { yaw: to.yaw - off, pitch: look.pitch }
}

export interface Seen {
  look: Look
  /** The view that holds now, by index. */
  view: number | null
  /** The closest view, and how close: 0 is far, 1 is there. */
  close: number | null
  warmth: number
}

/**
 * What the player sees when the finger asks for `raw`. Close to a view the
 * picture goes there by itself, like a wheel into its notch.
 */
export const pull = (raw: Look, views: View[]): Seen => {
  const d = directionOf(raw)
  let close: number | null = null
  let away = Infinity
  for (const [i, view] of views.entries()) {
    const angle = angleBetween(d, view.direction)
    if (angle < away) {
      away = angle
      close = i
    }
  }
  if (close === null) return { look: raw, view: null, close, warmth: 0 }
  const view = views[close]!
  const zone = holdOf(view)
  const warmth = Math.max(0, 1 - away / 45)
  if (away <= zone.hold)
    return { look: nearLook(view.look, raw), view: close, close, warmth: 1 }
  if (away >= zone.hold + zone.pull) {
    return { look: raw, view: null, close, warmth }
  }
  const k = (away - zone.hold) / zone.pull
  const free = k * k * (3 - 2 * k)
  const yaw = turnBy(view.look.yaw, raw.yaw)
  return {
    look: {
      yaw: raw.yaw - yaw * (1 - free),
      pitch: view.look.pitch + (raw.pitch - view.look.pitch) * free,
    },
    view: null,
    close,
    warmth,
  }
}

// ------------------------------------------------------------------ the graph

/** What the player can do for one pose of the parts. */
export interface Scene {
  state: State
  views: View[]
  ends: PlacedEnd[]
  /** Ends where two parts really touch. */
  docked: ReadonlySet<number>
  /** Without a view, and for each view. */
  still: Graph
  graphs: Graph[]
}

export const sceneOf = (
  compiled: Compiled,
  level: TurnShape,
  state: State,
): Scene => {
  const views = viewsOf(compiled, level, state)
  const ends = placeEnds(compiled, level, state)
  const { spots, edges } = graphOf(compiled, state)
  const isEnd = (spot: number, port: number) =>
    ends.findIndex((e) => e.spot === spot && e.port === port)
  const docked = new Set<number>()
  // Two parts that touch are joined only through their gates.
  const real = edges.map((list, from) =>
    list.filter((e) => {
      if (!e.real) return false
      if (spots[from]!.spot.group === spots[e.to]!.spot.group) return true
      const [a, b] = [isEnd(from, e.out), isEnd(e.to, e.in)]
      if (a === -1 || b === -1) return false
      docked.add(a).add(b)
      return true
    }),
  )
  const graphs = views.map((view): Graph => {
    const all: Edge[][] = real.map((list) => [...list])
    const join = (from: PlacedEnd, to: PlacedEnd) =>
      all[from.spot]!.push({
        to: to.spot,
        out: from.port,
        in: to.port,
        real: false,
        bend: false,
      })
    for (const { far, near } of view.joints) {
      join(ends[far]!, ends[near]!)
      join(ends[near]!, ends[far]!)
    }
    return { spots, edges: all }
  })
  return { state, views, ends, docked, still: { spots, edges: real }, graphs }
}

/** Scenes for all poses, each made once. */
export const scenesOf = (compiled: Compiled, level: TurnShape) => {
  const known = new Map<string, Scene>()
  return (state: State): Scene => {
    const key = JSON.stringify(state)
    let scene = known.get(key)
    if (!scene) known.set(key, (scene = sceneOf(compiled, level, state)))
    return scene
  }
}

/** All poses of all parts. */
export const statesOf = (level: TurnShape): State[] =>
  level.groups.reduce<State[]>(
    (list, { id, mover }) => {
      if (!mover) return list
      const { min = 0, max = 3 } = mover
      return list.flatMap((state) =>
        Array.from({ length: max - min + 1 }, (_, i) => ({
          ...state,
          [id]: min + i,
        })),
      )
    },
    [{}],
  )

export type TurnMove =
  | { kind: 'turn'; view: number }
  | { kind: 'walk'; to: number }
  | { kind: 'part'; id: string; by: 1 | -1; value: number }

export interface Position {
  state: State
  at: number
  view: number | null
}

/**
 * The way with the fewest turns and pulls. Every notch of a part counts, and
 * after it the player turns the camera again. A player can be faster: one pull
 * can go over some notches and land in a view. The options take one of the two
 * away, which shows whether a level needs both.
 */
export const solveTurns = (
  compiled: Compiled,
  level: TurnShape,
  scenes: (state: State) => Scene,
  from: Position,
  goal: number,
  options: {
    views?: boolean
    /** Parts that move. All of them, if nothing is said. */
    parts?: readonly string[]
    visit?: (position: Position) => void
  } = {},
): TurnMove[] | null => {
  const { views = true, parts, visit } = options
  interface Item extends Position {
    back: Item | null
    move: TurnMove | null
  }
  const seen = new Set<string>()
  const movers = level.groups.filter(
    (g) => g.mover && (parts?.includes(g.id) ?? true),
  )
  let now: Item[] = [{ ...from, back: null, move: null }]
  while (now.length) {
    const later: Item[] = []
    for (const item of now) {
      const key = `${item.at}|${item.view}|${JSON.stringify(item.state)}`
      if (seen.has(key)) continue
      seen.add(key)
      visit?.(item)
      if (item.at === goal) {
        const moves: TurnMove[] = []
        for (let i: Item | null = item; i?.move; i = i.back) {
          moves.unshift(i.move)
        }
        return moves.filter(
          (m, i) => m.kind !== 'walk' || moves[i + 1]?.kind !== 'walk',
        )
      }
      const scene = scenes(item.state)
      const graph = item.view === null ? scene.still : scene.graphs[item.view]!
      for (const { to } of graph.edges[item.at]!) {
        now.push({ ...item, at: to, back: item, move: { kind: 'walk', to } })
      }
      if (views) {
        scene.views.forEach((_, view) => {
          if (view === item.view) return
          later.push({
            ...item,
            view,
            back: item,
            move: { kind: 'turn', view },
          })
        })
      }
      for (const { id, mover } of movers) {
        if (!canMove(compiled, scene.still, item.at, id)) continue
        for (const by of [1, -1] as const) {
          const value = normalize(mover!, item.state[id]! + by)
          if (value === item.state[id]) continue
          const state = { ...item.state, [id]: value }
          if (!scenes(state).still.spots[item.at]!.active) continue
          // The camera stays, but the old joint is gone. A new one may be there.
          later.push({
            state,
            at: item.at,
            view: null,
            back: item,
            move: { kind: 'part', id, by, value },
          })
        }
      }
    }
    now = later
  }
  return null
}

/**
 * The next move to show. A walk that only shortens a later walk teaches
 * nothing, so it is left out.
 */
export const nextTurn = (
  compiled: Compiled,
  level: TurnShape,
  scenes: (state: State) => Scene,
  from: Position,
  goal: number,
): TurnMove | null => {
  const solve = (position: Position) =>
    solveTurns(compiled, level, scenes, position, goal)
  const cost = (moves: TurnMove[]) =>
    moves.filter((m) => m.kind !== 'walk').length
  const moves = solve(from)
  const [first, second] = moves ?? []
  if (first?.kind !== 'walk' || !second || second.kind === 'walk') {
    return first ?? null
  }
  const without = solve(
    second.kind === 'turn'
      ? { ...from, view: second.view }
      : {
          ...from,
          view: null,
          state: { ...from.state, [second.id]: second.value },
        },
  )
  return without && cost(without) < cost(moves!) ? second : first
}
