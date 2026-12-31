import * as THREE from 'three'

import { add, type Vec } from '../rules.ts'
import { isCalm } from './look.ts'
import { aim, mix, type Pen, randomOf } from './shapes.ts'

const { PI, sin, cos } = Math
const grade =
  (a: THREE.ColorRepresentation, b: THREE.ColorRepresentation) => (k: number) =>
    mix(a, b, k)

/** Leaves of a crown: a ball with bumps and soft light. */
const puff = (
  pen: Pen,
  r: number,
  dark: string,
  light: string,
  p: Vec,
  seed: number,
) => {
  const g = new THREE.IcosahedronGeometry(r, 2)
  const { position, normal } = g.attributes
  const v = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i)
    const k =
      1 + 0.1 * sin((v.x * 9) / r + seed) * cos((v.z * 7) / r + seed * 2)
    normal.setXYZ(i, v.x / r, v.y / r, v.z / r)
    position.setXYZ(i, v.x * k, v.y * k, v.z * k)
  }
  pen.add(g, grade(dark, light), { p }, 'matte')
}

const TREES = [
  ['#2c8748', '#a9dc5c'],
  ['#e0628c', '#ffd0dc'],
  ['#1f8578', '#86dca4'],
  ['#4c9c3e', '#cfe95e'],
]
export const tree = (pen: Pen, at: Vec, high: number, seed: number) => {
  if (isCalm) {
    pen.alive = 0
    pen.rod(
      0.045,
      0.035,
      high * 0.6,
      '#9a6a78',
      { p: add(at, [0, high * 0.3, 0]) },
      'calm',
      8,
    )
    pen.alive = 1
    const [dark, light] = [
      ['#5fa88f', '#a8dcb0'],
      ['#e08a8a', '#ffc9b8'],
    ][seed % 2]
    pen.ball(
      0.36,
      grade(dark, light),
      { p: add(at, [0, high * 0.82, 0]), s: [1, 1.45, 1] },
      'calm',
      20,
    )
    return
  }
  const r = randomOf(seed)
  const [dark, light] = TREES[seed % 4]
  pen.inside({ p: at, r: [0, r() * 6, 0] }, () => {
    pen.alive = 0.35
    pen.tube(
      [
        [0, 0, 0],
        [0.05, high * 0.35, 0],
        [0, high * 0.66, 0.02],
      ],
      0.075,
      '#8a5a3c',
      'matte',
      6,
      7,
    )
    pen.alive = 1
    pen.sway = 0.35
    pen.ground = at[1]
    puff(pen, 0.38, dark, light, [0, high * 0.96, 0], seed)
    const n = high > 1.2 ? 6 : 4
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2
      const size = 0.25 + r() * 0.07
      const p: Vec = [cos(a) * 0.25, high * (0.62 + r() * 0.16), sin(a) * 0.25]
      puff(pen, size, dark, light, p, seed + i)
    }
    pen.sway = 0
  })
}
export const bush = (pen: Pen, at: Vec, seed: number) => {
  if (isCalm) {
    pen.alive = 1
    pen.ball(
      0.3,
      grade('#5fa88f', '#a8dcb0'),
      { p: add(at, [0, 0.12, 0]) },
      'calm',
      16,
    )
    return
  }
  const r = randomOf(seed)
  pen.alive = 1
  pen.sway = 0.25
  pen.ground = at[1]
  for (let i = 0; i < 4; i++) {
    const p = add(at, [r() * 0.5 - 0.25, 0.13, r() * 0.5 - 0.25])
    puff(pen, 0.17 + r() * 0.1, '#2f8a50', '#a0da62', p, seed + i)
  }
  pen.sway = 0
}
export const tuft = (pen: Pen, at: Vec, seed: number) => {
  const r = randomOf(seed)
  pen.alive = 1
  pen.sway = 1.1
  pen.ground = at[1]
  for (let i = 0; i < 6; i++) {
    const a = r() * 7
    const high = 0.15 + r() * 0.15
    pen.add(
      new THREE.ConeGeometry(0.028, high, 3, 1, true).translate(0, high / 2, 0),
      grade('#4f9f42', '#c2ea68'),
      {
        p: add(at, [cos(a) * 0.07, -0.01, sin(a) * 0.07]),
        r: [sin(a) * 0.42, 0, -cos(a) * 0.42],
      },
      'matte',
    )
  }
  pen.sway = 0
}
/** A small flower. It comes out of the ground when life arrives. */
export const flower = (
  pen: Pen,
  at: Vec,
  {
    color,
    high = 0.28,
    r = 0.15,
    petals = 6,
  }: { color: string; high?: number; r?: number; petals?: number },
) => {
  pen.root = at
  pen.alive = 0
  pen.sway = 0.9
  pen.ground = at[1]
  pen.rod(
    0.016,
    0.014,
    high,
    '#58a84a',
    { p: add(at, [0, high / 2, 0]) },
    'bloom',
    4,
  )
  pen.inside({ p: add(at, [0, high, 0]), q: aim([0.25, 0.9, 0.3]) }, () => {
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * PI * 2
      pen.add(
        new THREE.CircleGeometry(r * 0.52, 7)
          .scale(0.85, 1.15, 1)
          .rotateX(-PI / 2 + 0.25),
        grade(color, '#ffffff'),
        { p: [sin(a) * r * 0.62, 0.012, cos(a) * r * 0.62], r: [0, a, 0] },
        'bloom',
      )
    }
    pen.ball(
      r * 0.36,
      '#ffd34d',
      { p: [0, r * 0.14, 0], s: [1, 0.7, 1] },
      'bloom',
      8,
    )
  })
  pen.root = null
  pen.sway = 0
}
export const mushroom = (pen: Pen, at: Vec, s = 1) =>
  pen.inside({ p: at, s }, () => {
    pen.alive = 0.5
    pen.rod(0.07, 0.05, 0.22, '#fff1dc', { p: [0, 0.11, 0] }, 'matte', 10)
    pen.add(
      new THREE.SphereGeometry(0.17, 14, 7, 0, 7, 0, PI / 2),
      '#ec5a4c',
      { p: [0, 0.2, 0], s: [1, 0.85, 1] },
      'gloss',
    )
    for (const [x, z] of [
      [0.08, 0.05],
      [-0.07, 0.07],
      [0, -0.09],
    ])
      pen.ball(
        0.03,
        '#fff6e8',
        { p: [x, 0.33 - Math.hypot(x, z) * 0.5, z] },
        'matte',
        6,
      )
  })

/** A dandelion. Each dry garden hangs on some of them. */
export const dandelion = (pen: Pen, at: Vec, s = 1) =>
  pen.inside({ p: at, s }, () => {
    pen.alive = 0
    pen.tube(
      [
        [0, 0, 0],
        [0.07, 0.6, 0],
        [0, 1.2, 0.03],
      ],
      0.026,
      '#a9b86a',
      'matte',
      6,
      5,
    )
    pen.inside({ p: [0, 1.25, 0] }, () => {
      pen.ball(0.06, '#c9a878', {}, 'matte', 7)
      const n = 46
      for (let i = 0; i < n; i++) {
        const y = 1 - ((i + 0.5) / n) * 2
        const a = i * 2.39996
        const flat = Math.sqrt(1 - y * y)
        const d: Vec = [cos(a) * flat, y, sin(a) * flat]
        const q = aim(d)
        pen.rod(
          0.007,
          0.005,
          0.3,
          '#fffaf0',
          { p: add([0, 0, 0], d, 0.2), q },
          'glow',
          3,
        )
        // Three thin lines are one parachute.
        for (let k = 0; k < 3; k++)
          pen.inside({ p: add([0, 0, 0], d, 0.35), q }, () =>
            pen.add(
              new THREE.CylinderGeometry(0.006, 0.002, 0.14, 3, 1, true),
              '#ffffff',
              { r: [0, (k * PI) / 3, PI / 2] },
              'glow',
            ),
          )
      }
    })
  })

const BLOSSOM = ['#ff8fb4', '#ffffff', '#ffd45c', '#ff9f6b']
/**
 * Half of a vine arch in the plane of x and y. It comes from the ground at `at`
 * and ends in the middle above `at + side * wide`.
 */
export const halfArch = (
  pen: Pen,
  at: Vec,
  { side, wide, high }: { side: 1 | -1; wide: number; high: number },
) => {
  const point = (k: number, turn = 0): Vec => {
    const a = (k * PI) / 2
    const wave = 0.07 * sin(k * 15 + turn)
    return add(at, [
      side * wide * (1 - cos(a)) + wave * sin(a) * side,
      high * sin(a) + 0.02,
      0.07 * cos(k * 15 + turn),
    ])
  }
  pen.alive = 0.6
  for (const turn of [0, PI])
    pen.tube(
      Array.from({ length: 15 }, (_, i) => point(i / 14, turn)),
      0.07,
      grade('#7a5238', '#a9784e'),
      'matte',
      34,
      7,
    )
  const r = randomOf(side + 5)
  for (let i = 1; i < 30; i++) {
    const k = i / 30
    const p = point(k, r() * 6)
    const a = r() * PI * 2
    // Some leaves are there also in the dry time.
    pen.alive = i % 2 ? 1 : 0
    pen.root = i % 2 ? null : p
    pen.petal(
      0.3,
      0.11,
      0.7,
      grade('#3f944a', '#a8e060'),
      {
        p,
        r: [0.7 + r(), a, r() * 0.8 - 0.4],
      },
      i % 2 ? 'leaf' : 'bloom',
    )
    pen.root = null
    if (i % 2) continue
    pen.root = p
    pen.alive = 0
    pen.inside(
      {
        p: add(p, [sin(a) * 0.08, 0.04, 0.12]),
        q: aim([sin(a) * 0.5, 0.5, 1]),
      },
      () => {
        for (let j = 0; j < 5; j++) {
          const b = (j / 5) * PI * 2
          pen.add(
            new THREE.CircleGeometry(0.075, 7).rotateX(-PI / 2 + 0.3),
            BLOSSOM[((i / 2) % 4) | 0],
            { p: [sin(b) * 0.08, 0, cos(b) * 0.08], r: [0, b, 0] },
            'bloom',
          )
        }
        pen.ball(0.045, '#ffe27a', { p: [0, 0.02, 0] }, 'bloom', 7)
      },
    )
    pen.root = null
  }
}
