import { foot, project, type Board, type Point } from '../logic/board'
import { reach } from '../logic/game'
import { stairHeight, TREADS } from './blocks'
import { clamp, ease } from './effects'
import type { Pose } from './robot'

const TILE_MS = 220
const UP_MS = 320
const DOWN_MS = 280
const TURN = 2 * Math.PI
/** Half length of a step on a flat tile, and its height. */
const STRIDE = 0.15
const STEP_HEIGHT = 0.1

/** Rotation that turns the front of Wink to a direction. */
export const yawOf = ([x, , z]: Point) => Math.atan2(-z, x)
export const between = (a: number, b: number, t: number) => a + (b - a) * t
/** The equivalent of `to` that is nearest to `from`. */
export const near = (from: number, to: number, period: number) =>
  to + Math.round((from - to) / period) * period
export const turnTo = (from: number, to: number, t: number) =>
  between(from, near(from, to, TURN), ease.inOut(clamp(t)))
export const up = ([x, y, z]: Point, by: number): Point => [x, y + by, z]

/** The way of a walk over the board, with a time for each half of a tile. */
export function planWalk(scene: Board, route: readonly number[]) {
  const legs = route.length - 1
  const edges = route
    .slice(1)
    .map((to, i) => scene.edges[route[i]].find((edge) => edge.to === to)!)
  const headings = edges.map(({ exit }, i) => {
    const [x, , z] = scene.points[route[i]]
    return yawOf([exit[0] - x, 0, exit[2] - z])
  })
  /** The stair of a stop on the route, and if this walk climbs it. */
  const stairs = route.map((tile, i): Climb => {
    const stair = scene.stairs.get(tile)
    if (!stair) return
    const heading = headings[Math.min(i, legs - 1)]
    return { climbs: Math.abs(near(0, heading - yawOf(stair.dir), TURN)) < 1 }
  })
  // Two halves for each leg: from a centre to the port, and to the next centre.
  const halves = edges
    .flatMap((_, i) => [stairs[i], stairs[i + 1]])
    .map((stair) => (stair ? (stair.climbs ? UP_MS : DOWN_MS) : TILE_MS) / 2)
  // A soft start and stop take twice the time.
  halves[0] *= 2
  halves[halves.length - 1] *= 2
  const total = halves.reduce((sum, ms) => sum + ms, 0)
  return {
    legs,
    total,
    edges,
    headings,
    stairs,
    line: terrain(stairs),
    /** Tiles walked after a time. */
    walked(ms: number) {
      let rest = clamp(ms, 0, total)
      let i = 0
      while (i < halves.length - 1 && rest > halves[i]) rest -= halves[i++]
      const t = rest / halves[i]
      if (i === 0) return t ** 2 / 2
      if (i === halves.length - 1) return (i + 1 - (1 - t) ** 2) / 2
      return (i + t) / 2
    },
  }
}
export type Walk = ReturnType<typeof planWalk>

/** Pairs of tiles that a moving part joins. */
export function joins(scene: Board) {
  const pairs = new Map<string, readonly [number, number]>()
  scene.edges.forEach((edges, i) => {
    for (const { to } of edges)
      if (i < to && scene.owners[i] !== scene.owners[to])
        pairs.set(`${i},${to}`, [i, to])
  })
  return pairs
}

/** The open edge in reach that is nearest to a tile on screen. */
export function openEdge(scene: Board, robot: number, target: number) {
  const [u, v] = project(scene.points[target])
  let best = Infinity
  let edge = {
    at: scene.points[robot],
    out: [0, 0] as readonly [number, number],
  }
  for (const from of reach(scene, robot).keys())
    for (const { mid, dir } of scene.ports[from]) {
      const used = scene.edges[from].some(({ exit }) =>
        exit.every((v, i) => v === mid[i]),
      )
      if (used) continue
      const [a, b] = project(mid)
      const distance = Math.hypot(a - u, b - v)
      if (distance < best)
        [best, edge] = [distance, { at: mid, out: [dir[0], dir[2]] }]
    }
  return edge
}

type Climb = { climbs: boolean } | undefined

/**
 * The ground under a walk as one line, also over several stairs and false
 * joints. `d` is the distance in nodes, and 0 is the first centre.
 */
function terrain(stops: readonly Climb[]) {
  const rises = stops.map((stop) => (stop ? (stop.climbs ? 1 : -1) : 0))
  const starts = [0]
  for (const rise of rises) starts.push(starts.at(-1)! + rise)
  const locate = (d: number) => {
    const n = clamp(Math.floor(d + 0.5), 0, stops.length - 1)
    return { rise: rises[n], start: starts[n], s: d - n + 0.5 }
  }
  return {
    /** Height of the treads. */
    ground(d: number) {
      const { rise, start, s } = locate(d)
      if (rise > 0) return start + stairHeight(s)
      return rise ? start - 1 + stairHeight(1 - s) : start
    },
    /** Height of the root, on the slope of a stair. */
    root(d: number) {
      const { rise, start, s } = locate(d)
      return start + rise * clamp(s)
    },
    /** 1 on a stair up, -1 on a stair down. Changes near the edges. */
    slope(d: number) {
      const n = clamp(Math.round(d), 0, stops.length - 1)
      const next = rises[n + Math.sign(d - n)] ?? rises[n]
      const change = clamp((Math.abs(d - n) - 0.25) * 2)
      return between(rises[n], next, ease.inOut(change))
    },
    /** 1 on all stairs, and 0 from a quarter before or after them. */
    treads(d: number) {
      const outside = rises.map((rise, n) => (rise ? Math.abs(d - n) - 0.5 : 1))
      return ease.inOut(clamp(1 - Math.max(0, Math.min(...outside)) * 4))
    },
  }
}
type Terrain = ReturnType<typeof terrain>

/**
 * Feet relative to the root. Each foot stands on every second tread, in one
 * sequence for the whole walk.
 */
function treadFeet({ ground, root }: Terrain, d: number): Pose['feet'] {
  const foot = (first: number) => {
    // Stand for a quarter around a tread centre, swing for the next quarter.
    const k = Math.floor((d - first + 0.125) * 2)
    const from = first + k / 2
    const swing = clamp((d - from - 0.125) * 4)
    const [low, high] = [ground(from), ground(from + 0.5)]
    // Go up before the edge of a step, and come down after it.
    const rise =
      high > low
        ? Math.sin((swing * Math.PI) / 2)
        : 1 - Math.cos((swing * Math.PI) / 2)
    return {
      x: from + swing / 2 - d,
      y:
        between(low, high, rise) -
        root(d) +
        STEP_HEIGHT * ease.bump(swing) * 0.8,
    }
  }
  return [foot(-0.375), foot(-0.125)]
}

/**
 * Puts the feet on the treads. `facing` is the cosine between the front of Wink
 * and the way up or down, so a turn on a stair changes the feet smoothly.
 */
function onStairs(pose: Pose, line: Terrain, d: number, facing: number) {
  const share = line.treads(d)
  if (!share) return
  const flat = pose.feet
  const [left, right] = treadFeet(line, d).map(({ x, y }, i) => ({
    x: between(flat[i].x, x, share),
    y: between(flat[i].y, y * facing, share),
  }))
  pose.feet = [left, right]
  const slope = line.slope(d) * facing
  pose.slope = slope
  pose.tilt += (((slope > 0 ? 5 : 4) * Math.PI) / 180) * slope * pose.gait
  // One beat for each tread. The swing of the flat walk goes away.
  const beat = Math.abs(Math.sin((d + 0.5) * TREADS * Math.PI))
  pose.bob = between(
    pose.bob,
    (0.0425 + 0.0075 * slope) * beat * pose.gait,
    share,
  )
}

/** Wink stands still on a tile or a stair. */
export function stand(pose: Pose, scene: Board, tile: number) {
  const stair = scene.stairs.get(tile)
  if (!stair) return
  const facing = Math.cos(pose.yaw - yawOf(stair.dir))
  onStairs(pose, terrain([{ climbs: true }]), 0, facing)
}

/** Moves the pose along a walk and returns the current leg. */
export function follow(
  scene: Board,
  pose: Pose,
  route: readonly number[],
  walk: Walk,
  ms: number,
  start: number,
  reduced: boolean,
) {
  const { legs, edges, headings } = walk
  const d = walk.walked(ms)
  const i = Math.min(Math.floor(d), legs - 1)
  const t = d - i
  pose.at = foot(scene, route[i], route[i + 1], t)
  // Corners take a half tile, centred on the tile centre.
  if (i === 0 && t < 0.5) pose.yaw = turnTo(start, headings[0], t * 2.5)
  else if (t < 0.25 && i > 0)
    pose.yaw = turnTo(headings[i - 1], headings[i], 0.5 + t * 2)
  else if (t > 0.75 && i < legs - 1)
    pose.yaw = turnTo(headings[i], headings[i + 1], (t - 0.75) * 2)
  else pose.yaw = headings[i]
  if (!reduced) {
    const phase = d * TURN
    pose.gait = ease.inOut(clamp(Math.min(d, legs - d) * 3))
    pose.feet = [0, Math.PI].map((shift) => ({
      x: STRIDE * Math.sin(phase + shift) * pose.gait,
      y: STEP_HEIGHT * Math.max(0, Math.cos(phase + shift)) * pose.gait,
    })) as unknown as Pose['feet']
    pose.roll = Math.sin(phase) * 0.07 * pose.gait
    pose.bob = 0.035 * pose.gait * Math.abs(Math.sin(phase + Math.PI / 4))
  }
  onStairs(pose, walk.line, d, Math.cos(pose.yaw - headings[i]))
  const { projected } = edges[i]
  if (projected)
    pose.lid = Math.max(
      pose.lid,
      ease.inOut(clamp((t - 0.15) / 0.2)) * ease.inOut(clamp((0.85 - t) / 0.2)),
    )
  return { walked: d, end: headings[legs - 1], projected }
}
