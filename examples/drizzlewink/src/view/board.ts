import * as T from 'three'
import {
  type Board,
  type Level,
  type Mechanism,
  type Point,
} from '../logic/board'
import type { Palette, Tone } from '../palettes'
import { addCubes, addStair, joints, LIFT } from './blocks'
import { flat, mix, solid } from './color'
import { buildFigures } from './figure'
import { lift } from './framing'
import { addMesh, brush, dispose, matrix, paint, type Brush } from './mesh'
import { buildProps } from './props'
import { up } from './route'

const HANDLE_BELOW_TOP = 0.55

/** Handle geometry around the origin. `at` is its place in the part. */
function buildHandle(m: Mechanism, colors: Palette) {
  const [x, y, z] = m.handle.p
  const dark = mix(colors.accent, '#1b1024', 0.42)
  const bright: Tone = [
    mix(colors.accent, '#ffffff', 0.12),
    colors.accent,
    mix(colors.accent, dark, 0.4),
  ]
  const b = brush()
  const ring = (
    radius: number,
    tube: number,
    tone: Tone,
    at = new T.Matrix4(),
  ) => b.add(new T.TorusGeometry(radius, tube, 12, 40), tone, at)
  let at: Point
  let center: Point
  if (m.kind === 'turn') {
    at = [x, y, z]
    center = [0, 0.28, 0]
    const flatways = (h: number) =>
      matrix([0, h, 0], { rotate: [Math.PI / 2, 0, 0] })
    b.cylinder([0, 0, 0], 0.15, 0.12, 0.22, flat(dark))
    ring(0.36, 0.062, flat(dark), flatways(0.22))
    ring(0.36, 0.05, bright, flatways(0.28))
    for (let i = 0; i < 4; i++) {
      const angle = Math.PI / 4 + (i * Math.PI) / 2
      b.tube(
        [
          [0, 0.28, 0],
          [0.18 * Math.cos(angle), 0.28, 0.18 * Math.sin(angle)],
          [0.36 * Math.cos(angle), 0.28, 0.36 * Math.sin(angle)],
        ],
        0.04,
        bright,
      )
    }
    b.ball([0, 0.3, 0], 0.1, bright)
  } else {
    const side = m.handle.face === 'x'
    at = side
      ? [x + 0.5, y - HANDLE_BELOW_TOP, z]
      : [x, y - HANDLE_BELOW_TOP, z + 0.5]
    center = [0, 0, 0]
    const upright = (out: number) =>
      matrix(side ? [out, 0, 0] : [0, 0, out], {
        rotate: [0, side ? Math.PI / 2 : 0, 0],
      })
    b.add(new T.RingGeometry(0.165, 0.335, 40), flat(dark), upright(0.035))
    ring(0.25, 0.055, bright, upright(0.05))
  }
  return { geometry: b.build(), at, center }
}

export function buildPart(
  m: Mechanism,
  colors: Palette,
  look: { clay: boolean; plain: boolean },
) {
  const b = brush()
  const stairs = m.stairs ?? []
  addCubes(
    b,
    [
      ...m.tiles.map((p) => ({ p, kind: 'path' as const })),
      ...m.solids.map((p) => ({ p, kind: 'hub' as const })),
    ],
    { colors, part: m, stairs, ...look },
  )
  for (const stair of stairs) addStair(b, stair, colors, m)
  const group = new T.Group()
  const body = new T.Group()
  group.add(body)
  addMesh(body, b)
  const { geometry, at, center } = buildHandle(m, colors)
  const lock = paint({ tint: colors.wall[0] })
  const handle = new T.Mesh(geometry, lock)
  handle.position.set(...at)
  body.add(handle)
  // The group sits on the pivot, the body moves back by the same distance.
  if (m.kind === 'turn') {
    group.position.set(...m.pivot)
    body.position.set(-m.pivot[0], -m.pivot[1], -m.pivot[2])
  }
  return {
    group,
    /** Holds the shapes at their places for value 0. */
    body,
    handle,
    /** 0 is bright, 1 is locked. */
    lock(amount: number) {
      lock.uniforms.tint.value.w = amount * 0.55
    },
    place(value: number, target = group) {
      if (m.kind === 'turn') target.rotation.y = (value * Math.PI) / 2
      else target.position.set(...m.axis).multiplyScalar(value)
    },
    /** True if a point of the projection plane is on the handle at a value. */
    onHandle(value: number, [u, v]: readonly [number, number], margin: number) {
      const [x, y, z] = this.handleAt(value)
      const inRing = (dx: number, dy: number, radius: number) =>
        Math.hypot(dx, dy) <= radius + margin
      if (m.kind === 'turn') {
        const [px, , pz] = lift(u, v, y)
        return inRing(px - x, pz - z, 0.42)
      }
      // Meet the view ray with the plane of the side face.
      const [px, py, pz] = lift(u, v, 0)
      const k = m.handle.face === 'x' ? x - px : z - pz
      const along = m.handle.face === 'x' ? pz + k - z : px + k - x
      return inRing(along, py + k - y, 0.335)
    },
    /** World position of the handle at a value. */
    handleAt(value: number): Point {
      const p = at.map((v, i) => v + center[i])
      if (m.kind === 'slide')
        return [
          p[0] + m.axis[0] * value,
          p[1] + m.axis[1] * value,
          p[2] + m.axis[2] * value,
        ]
      const angle = (value * Math.PI) / 2
      const [dx, dz] = [p[0] - m.pivot[0], p[2] - m.pivot[2]]
      return [
        m.pivot[0] + dx * Math.cos(angle) + dz * Math.sin(angle),
        p[1],
        m.pivot[2] - dx * Math.sin(angle) + dz * Math.cos(angle),
      ]
    },
  }
}

/**
 * A line on the bed below a horizontal slide. A short visible piece looks like
 * a stray mark, so a line needs two visible cells in a row.
 */
function addRail(b: Brush, level: Level, m: Mechanism, colors: Palette) {
  if (m.kind !== 'slide' || m.axis[1]) return
  const [dx, , dz] = m.axis
  const cubes = [
    ...level.tiles,
    ...level.solids.map(({ p }) => p),
    ...(level.stairs ?? []).map(({ p }) => up(p, 1)),
  ]
  const cells = new Map<string, { p: Point; visible: boolean }>()
  const [first, last] = [Math.min(...m.detents), Math.max(...m.detents)]
  for (const p of [...m.tiles, ...m.solids])
    for (let value = first; value <= last; value++) {
      const [x, z] = [p[0] + dx * value, p[2] + dz * value]
      const inColumn = (q: Point) => q[0] === x && q[2] === z
      const y = Math.max(...cubes.filter(inColumn).map((q) => q[1]))
      const bed = level.solids.some(
        ({ p: q, kind }) => kind === 'bed' && inColumn(q) && q[1] === y,
      )
      if (!bed || level.props.some((prop) => inColumn(prop.p))) continue
      // A higher cube covers a top that is 0 or 1 cells from it on screen.
      const visible = !cubes.some(
        ([a, h, c]) =>
          h > y &&
          [x - y - (a - h), z - y - (c - h)].every((d) => d === 0 || d === 1),
      )
      cells.set(`${x},${z}`, { p: [x, y + LIFT, z], visible })
    }
  const step = ([x, , z]: Point, k: number) =>
    cells.get(`${x + dx * k},${z + dz * k}`)
  for (const start of cells.values()) {
    if (step(start.p, -1)) continue
    const run = [start]
    for (let next; (next = step(run.at(-1)!.p, 1));) run.push(next)
    if (!run.some((c, i) => c.visible && run[i + 1]?.visible)) continue
    const [[x0, y, z0], [x1, , z1]] = [start.p, run.at(-1)!.p]
    const [a, c] = dx ? [0.5, 0.04] : [0.04, 0.5]
    b.quad(
      [
        [x0 - a, y, z1 + c],
        [x1 + a, y, z1 + c],
        [x1 + a, y, z0 - c],
        [x0 - a, y, z0 - c],
      ],
      flat(mix(colors.move[2], colors.bed[0], 0.55)),
    )
  }
}

export function buildBoard(
  level: Level,
  colors: Palette,
  facing: T.Quaternion,
  /** Without plants and props. */
  bare = false,
) {
  const root = new T.Group()
  const b = brush()
  const stairs = level.stairs ?? []
  const clay = level.floor === 'clay'
  addCubes(
    b,
    [
      ...level.tiles.map((p) => ({ p, kind: 'path' as const })),
      ...level.solids,
    ],
    {
      colors,
      stairs,
      // A hub stands on its column in every pose.
      covered: level.mechanisms.flatMap((m) =>
        m.kind === 'turn' ? [m.pivot] : [],
      ),
      clay,
      highest: Math.max(...level.tiles.map((p) => p[1])),
    },
  )
  for (const stair of stairs) addStair(b, stair, colors)
  for (const m of level.mechanisms) addRail(b, level, m, colors)
  addMesh(root, b)
  const props = buildProps(
    // The great flower stays for the finale. The others become flowers.
    level.props.filter(({ kind }) => !bare || kind === 'great'),
    colors,
    facing,
  )
  root.add(props.group)

  const parts = level.mechanisms.map((m) =>
    buildPart(m, colors, { clay, plain: level.trail?.kind === 'carpet' }),
  )
  for (const { group } of parts) root.add(group)

  const goalBrush = brush()
  goalBrush.disc([0, 0, 0], 0.36, colors.accent, 0.3)
  const goal = addMesh(root, goalBrush)
  const [x, y, z] = level.tiles[level.goal]
  goal.position.set(x, y + 5 * LIFT, z)

  const pads = new Map<number, T.Mesh>()
  for (const { pad } of level.mechanisms) {
    if (pad === undefined || pads.has(pad)) continue
    const p = brush()
    const rim = solid(colors.accent)
    p.cylinder([0, -0.05, 0], 0.36, 0.36, 0.1, [colors.accent, rim[2], rim[2]])
    p.disc([0, 0.05 + LIFT, 0], 0.27, colors.path[0])
    p.disc([0, 0.05 + 2 * LIFT, 0], 0.17, colors.accent)
    const mesh = addMesh(root, p)
    mesh.position.set(...level.tiles[pad])
    pads.set(pad, mesh)
  }

  const figures = buildFigures(level, colors, facing, [
    root,
    ...parts.map(({ body }) => body),
  ])

  const seams = new T.Mesh(new T.BufferGeometry(), paint())
  root.add(seams)
  return {
    root,
    parts,
    goal,
    pads,
    props,
    figures,
    /** Closes hairlines at the joins of a settled board. */
    seal(board: Board, moving?: string) {
      seams.geometry.dispose()
      seams.geometry = joints(board, colors, moving)
    },
    dispose: () => dispose(root),
  }
}
