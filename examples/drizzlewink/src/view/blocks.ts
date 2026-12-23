import * as T from 'three'
import type { Board, Level, Mechanism, Point, Stair } from '../logic/board'
import type { Palette, Tone } from '../palettes'
import { flat, mix } from './color'
import { brush, matrix, type Brush } from './mesh'

// Overlays lie this far from their face, so they never fight for depth.
export const LIFT = 0.003
export const TREADS = 4
const RISE = 0.2
const NIGHT = '#120d20'
/** Calmer than the design, so that the line of the figure stays strongest. */
const EARTH: Tone = ['#86a763', '#ad7552', '#84513b']
const GRASS: Tone = ['#86a763', '#789a55', '#5f8046']
/** These have their own faces, without the ribs of a planter. */
const SMOOTH = new Set<Cube['kind']>([
  'bed',
  'house',
  'door',
  'storey',
  'bluedoor',
  'earth',
  'tunnel',
])

type Cube = {
  p: Point
  kind: 'path' | 'hub' | Level['solids'][number]['kind']
}

const key = (p: Point) => p.join()
const both = (tone: Tone, change: (color: string) => string) =>
  tone.map(change) as unknown as Tone

/** Outward directions of the side faces. A fixed part shows only two. */
const SIDES = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
] as const

/** Bamboo pole below a high tile. */
function addStake(b: Brush, [x, y, z]: Point) {
  b.cylinder(
    [x, y - 1, z],
    0.13,
    0.13,
    1,
    ['#dcb878', '#c9a063', '#8f6a3c'],
    20,
  )
  b.cylinder(
    [x, y - 0.53, z],
    0.142,
    0.142,
    0.06,
    ['#96703f', '#7a5630', '#5a3e24'],
    20,
  )
}

interface BlockOptions {
  colors: Palette
  /** Set for the cubes of a moving part. */
  part?: Mechanism
  stairs: readonly Stair[]
  /** Cubes of other parts that cover a top in every pose. */
  covered?: readonly Point[]
  /** Walls and beds get darker below this height. */
  highest?: number
  /** Path tops are clay tiles with a cross. */
  clay?: boolean
  /** The line of the figure covers the tiles of the part. */
  plain?: boolean
}

export function addCubes(
  b: Brush,
  cubes: readonly Cube[],
  {
    colors,
    part,
    stairs,
    covered = [],
    highest,
    clay,
    plain: bare,
  }: BlockOptions,
) {
  // A stake is a thin pole, so it hides nothing.
  const taken = new Set(
    cubes.flatMap((c) => (c.kind === 'stake' ? [] : [key(c.p)])),
  )
  const covers = new Set([
    ...taken,
    ...covered.map(key),
    // A stair fills the cell above the cube that it stands on.
    ...stairs.map(({ p: [x, y, z] }) => key([x, y + 1, z])),
  ])
  const sides = part?.kind === 'turn' ? SIDES : SIDES.slice(0, 2)
  const shade = (tone: Tone, height: number) =>
    highest === undefined
      ? tone
      : both(tone, (color) =>
          mix(
            color,
            NIGHT,
            Math.min(0.24, Math.max(0, highest - height) * 0.035),
          ),
        )
  for (const { p, kind } of cubes) {
    const [x, y, z] = p
    if (kind === 'stake') {
      addStake(b, p)
      continue
    }
    const path = kind === 'path'
    const earth = kind === 'earth' || kind === 'tunnel'
    // The cube below the pot has the bed colors and the ribs of a wall.
    const base = part
      ? colors.move
      : earth
        ? EARTH
        : kind === 'bed' || kind === 'pot'
          ? colors.bed
          : colors.wall
    const light = (left: number, right: number): Tone => [
      base[0],
      mix(base[1], '#ffffff', left),
      mix(base[2], '#ffffff', right),
    ]
    const open = !covers.has(key([x, y + 1, z]))
    for (const [dx, dz] of sides) {
      if (taken.has(key([x + dx, y, z + dz]))) continue
      // u runs along the face from left to right, seen from outside.
      const at = (u: number, h: number, out = 0): Point => [
        x + dx * (0.5 + out) + dz * (u - 0.5),
        h,
        z + dz * (0.5 + out) - dx * (u - 0.5),
      ]
      const face = (
        [u0, u1]: readonly [number, number],
        [h0, h1]: readonly [number, number],
        tone: Tone,
        out = 0,
        plain = false,
      ) =>
        b.quad(
          [at(u0, h0, out), at(u1, h0, out), at(u1, h1, out), at(u0, h1, out)],
          plain ? tone : shade(tone, h0),
          plain ? tone : shade(tone, h1),
        )
      const wallTop = open ? y - (path || earth ? 0.2 : 0.12) : y
      face([0, 1], [y - 1, wallTop], base)
      if (open)
        face(
          [0, 1],
          [wallTop, y],
          path ? colors.path : earth ? GRASS : light(0.16, 0.14),
          0,
          path,
        )
      if (earth) {
        const dark = both(base, (color) => mix(color, '#3a2018', 0.34))
        face([0, 1], [y - 1, y - 0.92], dark, LIFT)
        const odd = (x + y + z) % 2 ? 0.12 : 0
        for (const [u, h] of [
          [0.2 + odd, 0.58],
          [0.62 - odd, 0.34],
        ])
          face([u, u + 0.16], [y - h - 0.08, y - h], light(0.13, 0.1), LIFT)
      }
      if (kind === 'tunnel' && dz > 0) {
        face([0.04, 0.96], [y - 1, y - 0.02], flat('#ffdca0'), 2 * LIFT, true)
        face([0.16, 0.84], [y - 1, y - 0.15], flat('#1a1020'), 3 * LIFT, true)
      }
      if (!SMOOTH.has(kind))
        for (let i = 0; i < 4; i++) {
          const u = i / 4 + 0.07
          face([u, u + 0.11], [y - 1, wallTop], light(0.07, 0.055), LIFT)
        }
      // One pale band per storey, so that a child can count them.
      if (kind === 'tower')
        face([0, 1], [y - 1, y - 0.89], light(0.5, 0.45), 2 * LIFT)
      if (part && open)
        for (const u of [0.18, 0.5, 0.82])
          b.add(
            new T.CircleGeometry(0.045, 12),
            flat(base[0]),
            matrix(at(u, y - 0.32, 2 * LIFT), {
              rotate: [0, Math.atan2(dx, dz), 0],
            }),
          )
    }
    if (!open) continue
    const top = (
      [x0, z0]: readonly [number, number],
      [x1, z1]: readonly [number, number],
      color: string,
      up = 0,
    ) =>
      b.quad(
        [
          [x + x0, y + up, z + z1],
          [x + x1, y + up, z + z1],
          [x + x1, y + up, z + z0],
          [x + x0, y + up, z + z0],
        ],
        flat(color),
      )
    top([-0.5, -0.5], [0.5, 0.5], path ? colors.path[0] : shade(base, y)[0])
    if (!path) continue
    top(
      [-0.43, -0.43],
      [0.43, 0.43],
      mix(colors.path[0], '#ffffff', 0.35),
      LIFT,
    )
    if (clay) {
      // Quieter than the line of the figure.
      const seam = mix(colors.path[0], colors.path[1], 0.55)
      top([-0.43, -0.015], [0.43, 0.015], seam, 1.5 * LIFT)
      top([-0.015, -0.43], [0.015, 0.43], seam, 1.5 * LIFT)
    }
    if (part && !bare) {
      const stitch = 0.032
      top([-0.3, -stitch], [0.3, stitch], base[0], 2 * LIFT)
      top([-stitch, -0.3], [stitch, 0.3], base[0], 2 * LIFT)
      for (const [dx, dz] of SIDES)
        b.disc([x + dx * 0.3, y + 2 * LIFT, z + dz * 0.3], stitch, base[0])
    }
  }
}

/**
 * Coordinates of a stair: s runs from the low edge (0) to the high edge (1), w
 * runs across from -0.5 to 0.5, h is the height above the low edge.
 */
export function stairFrame({ p: [x, y, z], dir: [dx, , dz] }: Stair) {
  return (s: number, h: number, w: number): Point => [
    x + dx * (s - 0.5) + dz * w,
    y + h,
    z + dz * (s - 0.5) - dx * w,
  ]
}
/** Height of the ground along a stair, also just before and after it. */
export const stairHeight = (s: number) =>
  s < 0 ? 0 : s >= 1 ? 1 : RISE * (Math.floor(s * TREADS) + 1)

/** A full wedge of four steps. A turning part can show its back. */
export function addStair(
  b: Brush,
  stair: Stair,
  colors: Palette,
  part?: Mechanism,
) {
  const at = stairFrame(stair)
  const own = part ? colors.move : colors.wall
  const body = both(own, (color) => mix(color, '#ffffff', 0.1))
  const riser: Tone = [
    colors.path[0],
    mix(colors.path[1], part ? own[0] : own[1], 0.38),
    mix(colors.path[2], part ? own[0] : own[2], 0.38),
  ]
  const edge = part ? own[0] : colors.path[1]
  // s, w and up are a right-handed system.
  const front = (s: number, h0: number, h1: number, tone: Tone) =>
    b.quad(
      [at(s, h0, 0.5), at(s, h0, -0.5), at(s, h1, -0.5), at(s, h1, 0.5)],
      tone,
    )
  const back = (h0: number, h1: number, tone: Tone) =>
    b.quad(
      [at(1, h0, -0.5), at(1, h0, 0.5), at(1, h1, 0.5), at(1, h1, -0.5)],
      tone,
    )
  const tread = (s0: number, s1: number, h: number, color: string) =>
    b.quad(
      [at(s0, h, -0.5), at(s1, h, -0.5), at(s1, h, 0.5), at(s0, h, 0.5)],
      flat(color),
    )
  for (let i = 0; i < TREADS; i++) {
    const [s, next, h] = [i / TREADS, (i + 1) / TREADS, RISE * (i + 1)]
    // The first riser goes a little into the ground, to close the seam there.
    // It stands before the ribs of the block below.
    const start = i ? s : -1.5 * LIFT
    front(start, i ? h - RISE : -0.02, h, riser)
    tread(start, next, h, colors.path[0])
    tread(start, s + 0.06, h + LIFT, edge)
    const side = [
      at(s, 0, 0.5),
      at(next, 0, 0.5),
      at(next, h, 0.5),
      at(s, h, 0.5),
    ]
    const other = [
      at(s, 0, -0.5),
      at(next, 0, -0.5),
      at(next, h, -0.5),
      at(s, h, -0.5),
    ]
    b.quad(side.reverse(), body)
    b.quad(other, body)
  }
  // The last riser covers the side face of the block above the stair, with its
  // ribs and bands.
  front(1 - 3 * LIFT, 1 - RISE, 1 + 2.5 * LIFT, riser)
  back(0, 1 - RISE, body)
  back(1 - RISE, 1, colors.path)
}

/**
 * Two tops that meet on screen can leave a hairline between them, because their
 * corners round to different subpixels. A strip of the far top continues below
 * the near top and closes it.
 */
export function joints(board: Board, colors: Palette, moving?: string) {
  const b = brush()
  for (const [i, edges] of board.edges.entries())
    for (const { to, projected, exit } of edges) {
      const [x, , z] = board.points[i]
      const [dx, dz] = [2 * (exit[0] - x), 2 * (exit[2] - z)]
      if (dx + dz < 0) continue
      const [owner, other] = [board.owners[i], board.owners[to]]
      if (!projected && owner === other) continue
      if (moving && (owner === moving || other === moving)) continue
      const at = (side: number, out: number): Point => [
        exit[0] + dx * out + (dz * side) / 2,
        exit[1],
        exit[2] + dz * out - (dx * side) / 2,
      ]
      b.quad(
        [at(-1, -0.02), at(1, -0.02), at(1, 0.03), at(-1, 0.03)].reverse(),
        flat(colors.path[0]),
      )
    }
  return b.build()
}
