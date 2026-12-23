import * as T from 'three'
import { project, type Level, type Point } from '../logic/board'
import type { Palette, Tone } from '../palettes'
import { LIFT } from './blocks'
import { flat, mix } from './color'
import type { Loop, LoopView, Stop } from './figure'
import { dressHouse } from './house'
import { lights, type Lights } from './lights'
import { matrix } from './mesh'

const SLEEPER = '#7d4b2e'
const RAIL = '#5f6d78'
/** Darker than the design. Pale rails disappear on a pale path. */
const RAIL_LIT = '#ffb02e'
const PIPE: Tone = ['#c4d6da', '#a9c0c6', '#5f7b85']
const STEM: Tone = ['#57ad4f', '#3f8f45', '#2f7339']
const STEM_LIT = '#5cc544'
const LEAVES = ['#6cc058', '#439a46']
/** Height of the lowest line above a tread that a stem needs. */
const CLEAR = 0.02
const UP = new T.Vector3(0, 1, 0)

/**
 * The line through a node. `u` runs from -0.5 at the edge where it comes in to
 * 0.5 at the edge where it goes out, `w` is the distance to the side.
 */
function track({ p, dir, into: [ix, iz], out: [ox, oz] }: Stop) {
  const [tx, tz] = [-ix, -iz]
  if (dir || (tx === ox && tz === oz)) {
    const climbs = !!dir && ox === dir[0] && oz === dir[2]
    return (u: number, w: number, h: number): Point => {
      // On a stair the line touches the front edge of each step.
      const s = climbs ? u + 0.5 : 0.5 - u
      const rise = dir ? 0.2 + 0.8 * s : 0
      return [p[0] + ox * u + oz * w, p[1] + rise + h, p[2] + oz * u - ox * w]
    }
  }
  // A quarter circle around the inner corner.
  const [cx, cz] = [p[0] + (ix + ox) / 2, p[2] + (iz + oz) / 2]
  const side = -(tz * ox - tx * oz)
  return (u: number, w: number, h: number): Point => {
    const angle = ((u + 0.5) * Math.PI) / 2
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    const r = 0.5 + side * w
    return [
      cx - (ox * cos + ix * sin) * r,
      p[1] + h,
      cz - (oz * cos + iz * sin) * r,
    ]
  }
}

/** A garden hose: edges, body and shine, each with its dry and wet color. */
const HOSE = [
  [-0.125, 0.125, 2.5, '#86665c', '#8f2018'],
  [-0.085, 0.085, 3.5, '#bd9484', '#ea3c28'],
  [-0.05, -0.02, 4.5, '#dcc0b4', '#ffb5a4'],
] as const
/** A carpet: border and band. */
const CARPET = [
  [0.23, 2.5, '#d6c6a4', '#ffd447'],
  [0.175, 3.5, '#b3a98f', '#2558c4'],
] as const

/** The apple tree on the summit. Its apples turn red at the end. */
function addTree({ b, mark }: Lights, [x, y, z]: Point, order: number) {
  mark(0)
  b.cylinder([x, y, z], 0.17, 0.12, 0.95, ['#a86d40', '#9a6238', '#6b3f28'], 16)
  for (const [dx, dy, dz, r] of [
    [-0.34, 1.15, 0.34, 0.42],
    [0.36, 1.2, -0.36, 0.42],
    [0, 1.05, 0, 0.44],
    [-0.12, 1.6, 0.12, 0.44],
    [0.2, 1.55, -0.2, 0.4],
  ])
    b.ball([x + dx, y + dy, z + dz], r, ['#7cc465', '#549f49', '#3b7b3b'])
  // In front of the crown, seen from the camera.
  for (const [u, v] of [
    [-0.52, 1.05],
    [-0.1, 0.98],
    [0.42, 1.08],
    [-0.28, 1.42],
    [0.12, 1.5],
    [0.38, 1.4],
  ]) {
    mark(order, { lit: '#f0402f' })
    b.ball(
      [x + 0.42 + u / Math.SQRT2, y + v + 0.4, z + 0.42 - u / Math.SQRT2],
      0.115,
      ['#d3e88c', '#b4d263', '#8fae4a'],
    )
    mark(order, { lit: '#ffb9a6' })
    b.ball(
      [
        x + 0.5 + (u - 0.03) / Math.SQRT2,
        y + v + 0.51,
        z + 0.5 - (u - 0.03) / Math.SQRT2,
      ],
      0.03,
      flat('#e9f5b8'),
    )
  }
}

/** Draws the line of a figure on its blocks and down the tower. */
export function buildTrail(
  level: Level,
  kind: NonNullable<Level['trail']>['kind'],
  loop: Loop,
  colors: Palette,
  facing: T.Quaternion,
  parents: readonly T.Object3D[],
): LoopView {
  const pads = new Set(level.mechanisms.map(({ pad }) => pad))
  const groups = parents.map(() => lights(loop.uniforms))
  // A flat shape that looks at the camera, turned by a screen angle.
  const facingShape = (
    { b }: Lights,
    shape: T.BufferGeometry,
    color: string,
    at: Point,
    angle: number,
    size: readonly [number, number],
    depth: number,
    turns: number,
  ) =>
    b.add(
      shape,
      flat(color),
      new T.Matrix4()
        .compose(
          new T.Vector3(...at),
          // A turning part faces the camera in the closed pose.
          new T.Quaternion()
            .setFromAxisAngle(UP, (-turns * Math.PI) / 2)
            .multiply(facing),
          new T.Vector3(1, 1, 1),
        )
        .multiply(
          matrix([0, 0, depth], {
            rotate: [0, 0, angle],
            scale: [size[0], size[1], 1],
          }),
        ),
    )
  const petal = mix(colors.accent, '#ffb000', 0.6)
  const blossom = (
    to: Lights,
    at: Point,
    r: number,
    order: number,
    turns = 0,
  ) => {
    to.mark(order, { origin: at })
    for (let i = 0; i < 5; i++) {
      const angle = (i * 2 * Math.PI) / 5 + Math.PI / 2
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
      const shape = new T.CircleGeometry(r * 0.52, 14)
      shape.translate(r * 0.6 * cos, r * 0.6 * sin, 0.02 + i * 0.002)
      facingShape(
        to,
        shape,
        i % 2 ? petal : mix(petal, '#ffffff', 0.25),
        at,
        0,
        [1, 1],
        0.06,
        turns,
      )
    }
    facingShape(
      to,
      new T.CircleGeometry(r * 0.38, 14),
      '#b5552f',
      at,
      0,
      [1, 1],
      0.1,
      turns,
    )
  }
  /** A leaf that lies flat, so that it looks right from all sides. */
  const leaf = (
    { b }: Lights,
    stem: Point,
    tip: Point,
    dark: boolean,
    size: number,
  ) => {
    const shape = new T.CircleGeometry(1, 14)
    shape.translate(0.85, 0, 0)
    b.add(
      shape,
      flat(LEAVES[+dark]),
      matrix(stem, {
        rotate: [0, Math.atan2(stem[2] - tip[2], tip[0] - stem[0]), 0],
      }).multiply(
        matrix([0, 0, 0], {
          rotate: [-Math.PI / 2, 0, 0],
          scale: [size, size * 0.6, 1],
        }),
      ),
    )
  }
  /** A leaf on a wall faces the camera. */
  const wallLeaf = (to: Lights, stem: Point, tip: Point, dark: boolean) => {
    const [a, b] = [project(stem), project(tip)]
    const shape = new T.CircleGeometry(1, 14)
    shape.translate(0.85, 0, 0)
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0])
    facingShape(to, shape, LEAVES[+dark], stem, angle, [0.13, 0.072], 0.05, 0)
  }

  const tree = level.props.find((prop) => prop.kind === 'tree')
  if (tree) addTree(groups[0], tree.p, loop.length + 0.2)

  for (const node of loop.stops) {
    const stop = { ...node }
    // The hose does not go down the hill. It ends at the tree on the summit.
    if (stop.fall && tree) {
      stop.out = [tree.p[0] - stop.p[0], tree.p[2] - stop.p[2]]
      if (Math.abs(stop.out[0]) + Math.abs(stop.out[1]) !== 1)
        stop.out = node.out
    }
    const to = groups[stop.owner]
    const { b, mark } = to
    const line = track(stop)
    /** Place in the loop. The first node is entered at the end. */
    const order = (u: number) =>
      (u < 0 || (stop.fall && tree) ? stop.enter : stop.at) + u
    /** A flat band along the line. */
    const band = (
      u0: number,
      u1: number,
      w0: number,
      w1: number,
      h: number,
      color: string,
    ) =>
      b.quad(
        [line(u0, w0, h), line(u1, w0, h), line(u1, w1, h), line(u0, w1, h)],
        flat(color),
      )
    if (kind === 'rail') {
      for (const u of [-0.375, -0.125, 0.125, 0.375]) {
        mark(order(u))
        band(u - 0.05, u + 0.05, -0.31, 0.31, 2.5 * LIFT, SLEEPER)
      }
      const pieces = 8
      for (let i = 0; i < pieces; i++) {
        const [u0, u1] = [i / pieces - 0.5, (i + 1) / pieces - 0.5]
        mark(order(u0 + 0.01), { lit: RAIL_LIT })
        for (const w of [-0.19, 0.19])
          band(u0, u1, w - 0.034, w + 0.034, 4 * LIFT, RAIL)
      }
    } else if (kind === 'hose') {
      const pieces = 10
      for (let i = 0; i < pieces; i++) {
        const [u0, u1] = [i / pieces - 0.5, (i + 1) / pieces - 0.5]
        for (const [w0, w1, layer, dry, lit] of HOSE) {
          mark(order(u0 + 0.01), { lit })
          band(u0, u1, w0, w1, layer * LIFT, dry)
        }
      }
    } else if (kind === 'carpet') {
      const arm = ([dx, dz]: Stop['out'], place: (s: number) => number) => {
        for (const [half, layer, dry, lit] of CARPET)
          for (const [s0, s1] of [
            [-half, 0],
            [0, 0.25],
            [0.25, 0.51],
          ]) {
            mark(place(s0), { lit })
            const at = (s: number, w: number): Point => [
              stop.p[0] + dx * s + dz * w,
              stop.p[1] + layer * LIFT,
              stop.p[2] + dz * s - dx * w,
            ]
            b.quad(
              [at(s0, -half), at(s1, -half), at(s1, half), at(s0, half)],
              flat(dry),
            )
          }
      }
      arm(stop.into, (s) => stop.enter - Math.max(s, 0))
      // On the roof the carpet ends in the middle of the tile.
      if (!stop.fall) arm(stop.out, (s) => stop.at + Math.max(s, 0))
    } else {
      mark(0)
      // A pad covers the line in its middle.
      const pad = pads.has(stop.id)
      const low = pad ? 0.004 : 0.034
      const points = [-0.5, -0.25, 0, 0.25, 0.5].map((u) =>
        line(u, 0, stop.dir ? CLEAR : low),
      )
      if (stop.dir) {
        // Down the front of the first step.
        const [lowest, last] = [points[0], points[4]].sort(
          (x, y) => x[1] - y[1],
        )
        const end: Point = [lowest[0], stop.p[1] + 0.034, lowest[2]]
        if (last === points[4]) points.unshift(end)
        else points.push(end)
      }
      for (const [i, from] of points.entries()) {
        mark(order(Math.min(0.49, i / 4 - 0.5)), { lit: STEM_LIT })
        if (points[i + 1]) b.tube([from, points[i + 1]], 0.042, STEM)
        b.ball(from, 0.042, STEM)
      }
      mark(0)
      // Stairs get few small leaves and no blossoms, so that their edges stay
      // easy to see.
      const leaves = stop.dir ? [-0.3, 0.2] : [-0.4, -0.22, -0.04, 0.14, 0.32]
      for (const [i, u] of leaves.entries()) {
        const side = (i + stop.at) % 2 ? 1 : -1
        if (pad && Math.abs(u) < 0.38) continue
        const h = stop.dir ? CLEAR + 0.05 : 0.06
        const size = stop.dir ? 0.09 : 0.14
        leaf(to, line(u, 0, h), line(u + 0.1, side * 0.16, h), side > 0, size)
      }
      for (const u of pad || stop.dir ? [] : [-0.27, 0.23])
        blossom(to, line(u, 0.02, 0.09), 0.12, order(u), stop.turns)
    }

    if (!stop.fall || kind === 'hose' || kind === 'carpet') continue
    // The way down the tower stands on the fixed board.
    const wall = groups[0]
    const { from, out, height } = stop.fall
    const at = (s: number, h: number, w: number): Point => [
      from[0] + out[0] * s + out[1] * w,
      from[1] + h,
      from[2] + out[1] * s - out[0] * w,
    ]
    const down = (h: number) => stop.at + 0.5 + h / height
    if (kind === 'rail') {
      wall.mark(0)
      const pipe = (h0: number, h1: number, r: number, tone: Tone) =>
        wall.b.cylinder(at(0.6, h1, 0.42), r, r, h0 - h1, tone, 16)
      pipe(0.02, 0.06 - height, 0.07, PIPE)
      for (let i = 0; i < height; i++)
        pipe(-0.44 - i, -0.54 - i, 0.095, ['#7d98a0', '#5d7a84', '#3f5862'])
      pipe(0.05, -0.05, 0.1, ['#7d98a0', '#5d7a84', '#3f5862'])
    } else {
      wall.mark(0)
      const points = [at(0.5, 0.03, 0), at(0.54, -0.02, 0)]
      for (let i = 1; i <= height * 2; i++)
        points.push(at(0.54, -i / 2 + 0.03, i % 2 ? 0.05 : -0.05))
      wall.b.tube(points, 0.042, STEM)
      for (let i = 0; i < height * 3; i++) {
        const [h, side] = [-(i / 3 + 0.16), i % 2 ? 1 : -1]
        wallLeaf(
          wall,
          at(0.56, h, 0),
          at(0.56, h - 0.05, side * 0.2),
          i % 2 > 0,
        )
      }
      for (let i = 0; i < height; i++)
        blossom(wall, at(0.58, -i - 0.62, 0.02), 0.145, down(i + 0.6))
    }
  }
  dressHouse(level, colors, loop.length, groups[0])
  for (const [i, group] of groups.entries()) group.addTo(parents[i])
  return {}
}
