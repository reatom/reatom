import * as THREE from 'three'

import type { Plot } from '../turns.ts'
import { directionOf } from '../rules.ts'
import { flower, mushroom, tuft } from './plants.ts'
import { mix, Pen, randomOf, v3 } from './shapes.ts'

export const colours = ['#fa3e65', '#ffc22c', '#449bff', '#bb63f1']
export const YAW = 34
export const PITCH = 30
export const SEAM = 2.52
export const STOP = 3.55
export const FLOWER = 4.82
export const LIP = 2.28
export const CHANNEL = 2.35
export const ray = (yaw: number) => v3(directionOf({ yaw, pitch: PITCH }))
type Materials = Record<string, THREE.Material>
const { sin, cos, PI } = Math
const TAU = 2 * PI

/** The little islands have just enough room for the flower and Wink's feet. */
export function island(hub: boolean, seed: number) {
  const p = new Pen(),
    r = hub ? 1.35 : 1.26
  const rng = randomOf(seed + 9)
  p.rod(
    r * 0.48,
    r,
    0.92,
    (k) => mix('#804f70', '#ce8254', k),
    { p: [0, -0.7, 0] },
    'matte',
    12,
  )
  for (let i = 0; i < 9; i++) {
    const a = (TAU * i) / 9
    p.add(
      new THREE.IcosahedronGeometry(0.46, 1),
      (k) => mix('#87496d', '#db9256', k),
      { p: [0.59 * sin(a), -0.77, 0.59 * cos(a)], s: [1, 1 + rng() * 0.84, 1] },
    )
  }
  p.rod(r - 0.04, r, 0.23, '#508e47', { p: [0, -0.23, 0] }, 'matte', 32)
  p.rod(r, r - 0.03, 0.11, '#98ce4a', { p: [0, -0.09, 0] }, 'matte', 32)
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24
    const x = (r - 0.11) * sin(a),
      z = (r - 0.11) * cos(a)
    if (Math.abs(z) < 0.57) continue
    p.ball(
      0.2,
      (k) => mix('#5e9d45', '#b5dd58', k),
      { p: [x, -0.14, z], s: [1.32, 1, 1.3] },
      'matte',
      9,
    )
    if (i % 3 === 0) tuft(p, [x, -0.05, z], i)
    else
      flower(p, [x, -0.07, z], {
        color: i % 2 ? '#ff8b74' : '#ffdc4c',
        high: 0.23 + rng() * 0.15,
        r: 0.12,
      })
  }
  p.alive = 0
  if (hub) {
    p.rod(0.9, 0.94, 0.06, '#f8deb4', { p: [0, -0.03, 0] }, 'matte', 28)
    p.ring(0.76, 0.035, '#edab53', { p: [0, 0.006, 0] }, 'gloss')
    p.ring(0.61, 0.025, '#fff7d1', { p: [0, 0.01, 0] }, 'glow')
  } else {
    mushroom(p, [0.22, 0, -0.87], 1)
  }
  return p
}

function plant(i: number, m: Materials) {
  const stem = new Pen()
  stem.rod(0.34, 0.45, 0.43, (k) => mix('#b34837', '#f69750', k), {
    p: [0, 0.18, 0],
  })
  stem.rod(0.49, 0.49, 0.11, '#ffb866', { p: [0, 0.41, 0] }, 'gloss')
  stem.rod(0.42, 0.42, 0.04, '#854c38', { p: [0, 0.47, 0] })
  stem.rod(0.054, 0.05, 0.79, '#54932d', { p: [0, 0.8, 0] })
  for (const s of [-1, 1])
    stem.petal(
      0.67,
      0.19,
      0.53,
      '#79b535',
      { p: [0, 0.78 + s * 0.11, 0], r: [0.28, 0, s * 1.12] },
      'leaf',
    )
  const root = stem.build(m)
  const bud = new Pen()
  for (let j = 0; j < 5; j++) {
    const a = (TAU * j) / 5
    bud.ball(
      0.24,
      (k) => mix(colours[i], '#fff4c4', k * 0.34),
      { p: [0.16 * sin(a), 0.18, 0.16 * cos(a)], s: [1, 1.8, 1] },
      'gloss',
    )
    bud.petal(
      0.46,
      0.22,
      0.35,
      '#73bc38',
      { p: [0, -0.23, 0], r: [0.79, a, 0] },
      'leaf',
    )
  }
  const closed = bud.build(m)
  const open = new Pen()
  for (let j = 0; j < 5 + i; j++) {
    const a = (TAU * j) / (5 + i)
    open.ball(
      0.255,
      (k) => mix(colours[i], '#fff4bc', k * 0.32),
      {
        p: [0.48 * sin(a), 0.48 * cos(a), 0],
        r: [0, 0, -a],
        s: [0.94, 1.55, 0.54],
      },
      'gloss',
      12,
    )
  }
  open.ball(0.34, '#ffab15', { p: [0, 0, 0.13], s: [1, 1, 0.6] }, 'gloss')
  for (let j = 0; j < 21; j++) {
    const a = j * 2.4,
      r = Math.sqrt(j) * 0.06
    open.ball(
      0.055,
      '#ffe273',
      { p: [r * sin(a), r * cos(a), 0.34 - r * r] },
      'bloom',
      7,
    )
  }
  const petals = open.build(m)
  petals.rotation.x = -0.48
  petals.rotation.y = 0.27
  closed.position.y = 1.27
  petals.position.y = 1.58
  root.add(closed, petals)
  return { root, closed, petals }
}

const TREAD = 0.36
const RISE = 0.16
const START = SEAM - 4 * TREAD
/** The body rises smoothly between treads. The sole uses the exact step. */
export const carriage = (d: number) =>
  RISE * Math.min(4, Math.max(0, (d - START) / TREAD + 0.5))
export const top = (distance: number, steps: boolean) =>
  steps
    ? RISE * Math.min(4, Math.max(0, Math.ceil((distance - START) / TREAD)))
    : 0

/**
 * An arm is built in the frame it occupies when it is a floor. A wall is that
 * same frame tipped up a quarter turn around the central platform.
 */
export function arm(plot: Plot, i: number, m: Materials) {
  const branch = plot.branches[i]
  const wall = branch.gravity === 1
  const sign = wall ? (i === 3 ? -1 : 1) : i === 1 ? 1 : -1
  const steps = branch.stairs !== undefined
  const root = new THREE.Group()
  root.rotation.z = wall ? PI / 2 : 0
  const shift = ray(YAW).multiplyScalar(sign * 1.47)
  const near = new Pen(),
    far = new Pen()
  const height = top(STOP, steps)
  const slab = (pen: Pen, start: number, end: number, y: number) => {
    const x = (sign * (start + end)) / 2
    pen.box([end - start, 0.24, 0.89], '#b77b51', { p: [x, y - 0.19, 0] })
    pen.box(
      [end - start, 0.14, 0.95],
      '#ffdfa1',
      { p: [x, y - 0.07, 0] },
      'matte',
      0.028,
    )
    for (const z of [-0.42, 0.42])
      pen.box([end - start, 0.058, 0.068], steps ? '#ff9138' : '#fff4cf', {
        p: [x, y, z],
      })
  }
  for (let k = 0; k < 4; k++)
    slab(
      near,
      START + k * TREAD,
      START + (k + 1) * TREAD,
      steps ? (k + 1) * RISE : 0,
    )
  if (steps) {
    for (let j = 0; j < 4; j++)
      near.rod(
        0.23,
        0.23,
        0.14,
        j % 2 ? '#fff5cd' : '#ff8b19',
        { p: [sign * 1.97, -0.15 - j * 0.14, 0] },
        'gloss',
      )
    near.ball(
      0.26,
      '#eaa13a',
      { p: [sign * 1.97, -0.62, 0], s: [1, 0.62, 1] },
      'gloss',
    )
  }
  slab(far, SEAM, STOP + 0.25, height)
  far.rod(0.53, 0.53, 0.06, '#ffedbc', { p: [sign * STOP, height - 0.03, 0] })
  // Striped bamboo pistons share a drive under the central island.
  const link = new Pen()
  if (steps) {
    link.tube(
      [
        [sign * 0.52, -0.65, 0],
        [sign * 1.12, -0.91, 0],
        [sign * 1.97, -0.91, 0],
      ],
      0.086,
      '#d58b39',
      'gloss',
    )
    link.rod(0.145, 0.145, 1.05, '#8eaa4c', { p: [sign * 1.97, -1.34, 0] })
    for (const y of [-0.88, -1.33, -1.78])
      link.ring(0.15, 0.047, '#ffe294', { p: [sign * 1.97, y, 0] }, 'gloss')
    link.ball(0.18, '#ffb13c', { p: [sign * 1.97, -1.88, 0] }, 'gloss')
  }
  const inner = near.build(m),
    outer = far.build(m)
  outer.position.copy(shift)
  const land = island(false, i).build(m)
  land.position.set(sign * 4.25, height, 0)
  const bloom = plant(i, m)
  bloom.root.position.set(sign * FLOWER, height, 0)
  outer.add(land, bloom.root)
  const ends = [inner, outer].map((part) => {
    const p = new Pen()
    for (const z of [-0.43, 0.43])
      p.ball(0.09, '#fff09a', { p: [0, 0.06, z] }, 'glow', 9)
    const gate = p.build(m)
    gate.position.set(sign * SEAM, height, 0)
    part.add(gate)
    return gate
  })
  root.add(inner, outer, link.build(m))
  return { root, sign, shift, inner, outer, ends, bloom, steps, branch, height }
}

/**
 * Rain lands on the far half of the gutter. Only the spring view lines its
 * mouth up with the near half, directly above the opening of the can.
 */
export function spring(m: Materials) {
  const root = new THREE.Group()
  const source = new Pen()
  const far = 4.38
  const water = (start: number, end: number) => {
    const p = new Pen()
    p.box(
      [0.49, 0.08, end - start],
      '#52c9ee',
      { p: [0, LIP + 0.01, -(start + end) / 2] },
      'water',
    )
    return p.build(m)
  }
  const trough = (start: number, end: number) => {
    const p = new Pen(),
      z = -(start + end) / 2
    p.box([0.7, 0.31, end - start], '#588c50', { p: [0, LIP - 0.18, z] })
    p.box([0.48, 0.06, end - start], '#9cbe63', { p: [0, LIP - 0.028, z] })
    for (const x of [-0.3, 0.3]) {
      p.box([0.12, 0.18, end - start], '#c4de6a', { p: [x, LIP, z] })
      p.ball(0.094, '#fff6b8', { p: [x, LIP + 0.08, -CHANNEL] }, 'glow', 8)
    }
    return p.build(m)
  }
  const upper = trough(CHANNEL, far)
  upper.position.copy(ray(-YAW).multiplyScalar(-1.86))
  const lower = trough(0.15, CHANNEL)
  const stream = water(0.15, CHANNEL)
  lower.add(stream)
  upper.add(water(CHANNEL, far))
  source.rod(0.56, 0.82, 0.62, '#43986a', { p: [0, LIP - 0.36, -far] })
  source.ring(0.75, 0.11, '#b3dc50', { p: [0, LIP - 0.01, -far] })
  source.rod(0.68, 0.68, 0.09, '#3ac9ee', { p: [0, LIP, -far] }, 'water')
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8
    source.ball(
      0.52,
      (k) => mix('#95bfec', '#ffffff', k),
      {
        p: [0.63 * cos(a), LIP + 1.6 + 0.32 * sin(a * 3), -far + 0.32 * sin(a)],
        s: [1.18, 1, 1],
      },
      'cloud',
      12,
    )
  }
  source.ball(0.68, '#faffff', { p: [0, LIP + 1.9, -far] }, 'cloud')
  upper.add(source.build(m))
  const drops = (parent: THREE.Object3D, n: number) => {
    return Array.from({ length: n }, (_, i) => {
      const p = new Pen()
      p.ball(
        0.065,
        i % 4 ? '#44bffa' : '#e0faff',
        { s: [1, 1.8, 1] },
        'glow',
        7,
      )
      const d = p.build(m)
      parent.add(d)
      return d
    })
  }
  const rain = drops(upper, 12),
    fall = drops(root, 12)
  const runoff = drops(upper, 14)
  const lip = new THREE.Vector3(0, LIP, -CHANNEL)
  root.add(upper, lower)
  return { root, upper, lower, lip, rain, fall, runoff, stream, far }
}
