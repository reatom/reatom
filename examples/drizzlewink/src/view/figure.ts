import type { Object3D } from 'three'
import {
  board as buildScene,
  type Board,
  type Level,
  type Point,
} from '../logic/board'
import type { Palette } from '../palettes'
import { clamp } from './effects'
import { buildTrail } from './trail'
import { buildWater } from './water'

const DRY_MS = 300
const FILL_MS = 1240
const LINKS_PER_MS = 14 / 1000

export type Way = readonly [number, number]

/** The way out of each node and into the next one, and the fall between. */
interface Link {
  out: Way
  into: Way
  fall: number
}

/** All links of a loop, or undefined if the loop is open in this pose. */
function trace(scene: Board, loop: readonly number[]) {
  const links: Link[] = []
  for (const [i, a] of loop.entries()) {
    const b = loop[(i + 1) % loop.length]
    const [p, q] = [scene.points[a], scene.points[b]]
    const edge = scene.edges[a].find(({ to }) => to === b)
    if (edge) {
      const { exit, entry } = edge
      links.push({
        out: [2 * (exit[0] - p[0]), 2 * (exit[2] - p[2])],
        into: [2 * (entry[0] - q[0]), 2 * (entry[2] - q[2])],
        fall: 0,
      })
      continue
    }
    const [dx, dz] = [q[0] - p[0], q[2] - p[2]]
    const flat = !scene.stairs.has(a) && !scene.stairs.has(b)
    if (!flat || q[1] >= p[1] || Math.abs(dx) + Math.abs(dz) !== 1) return
    links.push({ out: [dx, dz], into: [-dx, -dz], fall: p[1] - q[1] })
  }
  return links
}

/** The first pose in which a loop is closed. */
function closedPose(level: Level, loop: readonly number[]) {
  let poses: number[][] = [[]]
  for (const { detents } of level.mechanisms)
    poses = poses.flatMap((pose) => detents.map((_, i) => [...pose, i]))
  for (const pose of poses) {
    const scene = buildScene(level, pose)
    const links = trace(scene, loop)
    if (links) return { pose, scene, links }
  }
}

/** Shared by all shapes of a loop. `fill` grows from 0 to the length. */
export type Uniforms = Record<'fill' | 'wetness' | 'time', { value: number }>

/** One node of a loop. Positions and ways are at value 0 of its part. */
export interface Stop {
  id: number
  p: Point
  /** Set for a stair. */
  dir?: Point
  /** 0 is the fixed board, then one number for each mechanism. */
  owner: number
  /** From the centre to the edge where the line comes in, and goes out. */
  into: Way
  out: Way
  /** Quarter turns of the part in the closed pose. */
  turns: number
  /** Place of the centre in the loop, and of the edge before it plus 0.5. */
  at: number
  enter: number
  /** The way down a tower after this node, in the closed pose. */
  fall?: { from: Point; out: Way; height: number }
}

export interface Loop {
  ids: readonly number[]
  stops: Stop[]
  length: number
  uniforms: Uniforms
}

export interface LoopView {
  /** Water moves for as long as the figure is closed. */
  flows?: boolean
  frame?(): void
}

/**
 * The closed lines of a level: water rings or trails. A line is part of the
 * blocks that it lies on, and each block draws only its own piece. At a false
 * joint two pieces meet on screen only, so the depth buffer needs no
 * exception.
 */
export function buildFigures(
  level: Level,
  colors: Palette,
  facing: Object3D['quaternion'],
  /** The group of the fixed board, then one group for each mechanism. */
  parents: readonly Object3D[],
) {
  // Nodes in the order of their ids.
  const nodes = [
    { tiles: level.tiles, stairs: level.stairs, owner: 0 },
    ...level.mechanisms.map((m, i) => ({ ...m, owner: i + 1 })),
  ].flatMap(({ tiles, stairs = [], owner }) => [
    ...tiles.map((p) => ({ p, dir: undefined, owner })),
    ...stairs.map(({ p, dir }) => ({ p, dir, owner })),
  ])

  const lists = level.trail?.loops ?? level.water ?? []
  const loops = lists.flatMap((ids) => {
    const closed = closedPose(level, ids)
    if (!closed) return []
    const { pose, scene, links } = closed
    const turnsOf = (owner: number) => {
      const m = level.mechanisms[owner - 1]
      return m?.kind === 'turn' ? ((m.detents[pose[owner - 1]] % 4) + 4) % 4 : 0
    }
    const local = ([x, z]: Way, turns: number): Way => {
      for (let i = 0; i < turns; i++) [x, z] = [-z, x]
      return [x, z]
    }
    // A fall counts as one more link.
    const length = links.reduce((sum, { fall }) => sum + (fall ? 2 : 1), 0)
    let at = 0
    const stops = ids.map((id, i): Stop => {
      const turns = turnsOf(nodes[id].owner)
      const { out, fall } = links[i]
      const stop: Stop = {
        id,
        ...nodes[id],
        into: local(links.at(i - 1)!.into, turns),
        out: local(out, turns),
        turns,
        at,
        enter: at || length,
        fall: fall ? { from: scene.points[id], out, height: fall } : undefined,
      }
      at += fall ? 2 : 1
      return stop
    })
    const uniforms: Uniforms = {
      fill: { value: 0 },
      wetness: { value: 0 },
      time: { value: 0 },
    }
    const loop: Loop = { ids, stops, length, uniforms }
    const view: LoopView = level.trail
      ? buildTrail(level, level.trail.kind, loop, colors, facing, parents)
      : buildWater(loop, colors, parents)
    return [{ ...loop, view, on: false, since: -Infinity, openAt: -Infinity }]
  })

  return {
    /**
     * Compares the loops with a settled board. Without a board a part moves,
     * and all loops are open. Returns true if a loop closes.
     */
    check(scene: Board | undefined, now: number, delay = 0) {
      let closed = false
      for (const loop of loops) {
        const on = !!scene && !!trace(scene, loop.ids)
        if (on === loop.on) continue
        loop.on = on
        if (on) loop.since = now + delay
        else loop.openAt = now
        closed ||= on
      }
      return closed
    },
    /** Fills and empties the loops. */
    frame(now: number, still: boolean): 'fast' | 'flow' | undefined {
      let pace: 'fast' | 'flow' | undefined
      for (const { uniforms, length, on, since, openAt, view } of loops) {
        const speed = Math.max(LINKS_PER_MS, length / FILL_MS)
        if (on) {
          uniforms.wetness.value = 1
          uniforms.fill.value = still
            ? length + 1
            : clamp((now - since) * speed, 0, length + 1)
          if (uniforms.fill.value <= length) pace = 'fast'
          else if (!still && view.flows) pace ??= 'flow'
        } else {
          const left = still ? 0 : 1 - clamp((now - openAt) / DRY_MS)
          uniforms.wetness.value = left
          if (left) pace = 'fast'
        }
        // Two tiles of the pattern, so that the number stays small.
        uniforms.time.value = still ? 0 : ((now * 1.6) / 1000) % 1
        view.frame?.()
      }
      return pace
    },
    /** For tests: 0 is open, 1 is a loop that is closed and full. */
    get levels() {
      return loops.map(({ uniforms: { fill, wetness }, length }) =>
        Math.min(1, (wetness.value * fill.value) / length),
      )
    },
    /** The first nodes of the closed loops. */
    get sources() {
      return loops.filter(({ on }) => on).map(({ ids }) => ids[0])
    },
    /** The falls of the closed water rings. Undefined if no water runs. */
    get falls() {
      const rings = loops.filter(({ on, view }) => on && view.flows)
      if (!rings.length) return
      return rings.flatMap(({ stops }) => stops.filter(({ fall }) => fall))
        .length
    },
    isWet: (id: number) =>
      loops.some(
        ({ on, ids, uniforms, length, view }) =>
          on && view.flows && uniforms.fill.value > length && ids.includes(id),
      ),
  }
}
