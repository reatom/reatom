/**
 * Free views. The camera is parallel, so two edges land on the same place of
 * the screen in exactly one direction: along the line between them. This makes
 * the search for joints exact. Nobody has to try all angles.
 */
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
  same,
  scale,
  type Vec,
} from '../../lanternfold/src/engine/world.ts'

/** An open end of a path. Only ends can join; other sides have a kerb. */
export interface End {
  at: Vec
  out: Dir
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
    /** The edges meet, but something hides a floor next to them. */
    | 'hidden'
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

const edgeOf = ({ at, out }: End): Vec =>
  add(add(at, DIRS['+y'], 0.5), DIRS[out], 0.5)

/** Is anything in front of the point, seen along `d`? */
const isCovered = ({ boxes }: Compiled, p: Vec, d: Vec) => {
  for (const list of boxes.values()) {
    for (const { min, max } of list) {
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
  }
  return false
}

const PLACES = [-0.45, -0.25, 0, 0.25, 0.45]

/** How much of the floor of an end tile is on the screen. */
export const shown = (compiled: Compiled, { at }: End, d: Vec) => {
  let count = 0
  for (const x of PLACES) {
    for (const z of PLACES) {
      const p = add(at, [x, 0.51, z])
      if (!isCovered(compiled, p, d)) count++
    }
  }
  return count / PLACES.length ** 2
}

/** Every pair of ends that can ever meet. The list is complete. */
export const allJoints = (compiled: Compiled, level: TurnShape): Joint[] => {
  const joints: Joint[] = []
  const { ends, pitch } = level
  for (const [i, a] of ends.entries()) {
    for (const [k, b] of ends.entries()) {
      if (k <= i || !same(DIRS[a.out], scale(DIRS[b.out], -1))) continue
      const way = add(edgeOf(b), edgeOf(a), -1)
      const length = Math.hypot(...way)
      if (length < 1e-6) continue
      // The higher edge is the one that is closer to the viewer.
      const up = way[1] >= 0 ? 1 : -1
      const gap = scale(way, up)
      const [far, near] = up > 0 ? [i, k] : [k, i]
      const direction = scale(gap, 1 / length)
      const look = lookOf(direction)
      const verdict =
        look.pitch < pitch[0] || look.pitch > pitch[1]
          ? 'out of reach'
          : shown(compiled, a, direction) > 0.99 &&
              shown(compiled, b, direction) > 0.99
            ? 'joined'
            : 'hidden'
      joints.push({ far, near, gap, look, verdict })
    }
  }
  return joints
}

export const viewsOf = (compiled: Compiled, level: TurnShape): View[] => {
  const views: View[] = []
  for (const joint of allJoints(compiled, level)) {
    if (joint.verdict !== 'joined') continue
    const reach = Math.hypot(...joint.gap)
    const direction = scale(joint.gap, 1 / reach)
    const known = views.find((v) => angleBetween(v.direction, direction) < 0.2)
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
    return { look: view.look, view: close, close, warmth: 1 }
  if (away >= zone.hold + zone.pull) {
    return { look: raw, view: null, close, warmth }
  }
  const k = (away - zone.hold) / zone.pull
  const free = k * k * (3 - 2 * k)
  const yaw = turnBy(view.look.yaw, raw.yaw)
  return {
    look: {
      yaw: view.look.yaw + yaw * free,
      pitch: view.look.pitch + (raw.pitch - view.look.pitch) * free,
    },
    view: null,
    close,
    warmth,
  }
}

// ------------------------------------------------------------------ the graph

/** Real floors, and the false joints of the view that holds. */
export const graphFrom = (
  compiled: Compiled,
  level: TurnShape,
  view: View | null,
): Graph => {
  const { spots, edges } = graphOf(compiled, {})
  const all: Edge[][] = edges.map((list) => list.filter((e) => e.real))
  for (const { far, near } of view?.joints ?? []) {
    const [a, b] = [level.ends[far]!, level.ends[near]!].map((end) => {
      const spot = findSpot(compiled.spots, { at: end.at })
      const port = spot.ports.findIndex((p) => same(p.out, DIRS[end.out]))
      return { spot: spot.id, port }
    }) as [{ spot: number; port: number }, { spot: number; port: number }]
    const join = (from: typeof a, to: typeof a) =>
      all[from.spot]!.push({
        to: to.spot,
        out: from.port,
        in: to.port,
        real: false,
        bend: false,
      })
    join(a, b)
    join(b, a)
  }
  return { spots, edges: all }
}

export type TurnMove =
  { kind: 'turn'; view: number } | { kind: 'walk'; to: number }

/** The way with the fewest turns. Without `views` nobody turns anything. */
export const solveTurns = (
  graphs: { still: Graph; views: Graph[] },
  from: number,
  goal: number,
  start: number | null = null,
): TurnMove[] | null => {
  interface Item {
    at: number
    view: number | null
    back: Item | null
    move: TurnMove | null
  }
  const seen = new Set<string>()
  let now: Item[] = [{ at: from, view: start, back: null, move: null }]
  while (now.length) {
    const later: Item[] = []
    for (const item of now) {
      const key = `${item.at}|${item.view}`
      if (seen.has(key)) continue
      seen.add(key)
      if (item.at === goal) {
        const moves: TurnMove[] = []
        for (let i: Item | null = item; i?.move; i = i.back)
          moves.unshift(i.move)
        return moves.filter(
          (m, i) => m.kind === 'turn' || moves[i + 1]?.kind !== 'walk',
        )
      }
      const graph = item.view === null ? graphs.still : graphs.views[item.view]!
      for (const { to } of graph.edges[item.at]!) {
        now.push({
          at: to,
          view: item.view,
          back: item,
          move: { kind: 'walk', to },
        })
      }
      graphs.views.forEach((_, view) => {
        if (view === item.view) return
        later.push({
          at: item.at,
          view,
          back: item,
          move: { kind: 'turn', view },
        })
      })
    }
    now = later
  }
  return null
}
