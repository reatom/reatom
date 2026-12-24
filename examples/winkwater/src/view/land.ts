/** Earth, grass and paths. */
import * as THREE from 'three'

import { add, type Box, covered, DIRS, type Level, type Vec } from '../rules.ts'
import {
  bush,
  dandelion,
  flower,
  halfArch,
  mushroom,
  tree,
  tuft,
} from './plants.ts'
import { isCalm } from './look.ts'
import { mix, type Pen, randomOf } from './shapes.ts'

const key = (v: Vec) => v.map(Math.round).join()
const seedOf = (c: Vec) =>
  Math.abs(
    Math.round(c[0]) * 71 + Math.round(c[1]) * 37 + Math.round(c[2]) * 113,
  ) + 3

const RAYS = Array.from({ length: 12 }, (_, i): Vec => {
  const y = (i + 0.5) / 12
  const a = i * 2.39996
  const r = Math.sqrt(1 - y * y)
  return [Math.cos(a) * r, y, Math.sin(a) * r]
})
/** Makes corners dark, once. They are warm, never black. */
export const shadeCorners =
  (boxes: Box[]) => (shape: THREE.BufferGeometry, kind: string) => {
    if (kind !== 'land' && kind !== 'calm') return
    const { position, normal, color } = shape.attributes
    const known = new Map<string, number>()
    const turn = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    const v = new THREE.Vector3()
    for (let i = 0; i < position.count; i++) {
      const at: Vec = [position.getX(i), position.getY(i), position.getZ(i)]
      const n: Vec = [normal.getX(i), normal.getY(i), normal.getZ(i)]
      const name = [...at, ...n].map((x) => Math.round(x * 16)).join()
      let k = known.get(name)
      if (k === undefined) {
        const near = boxes.filter((b) =>
          at.every((x, j) => x > b.min[j] - 1.6 && x < b.max[j] + 1.6),
        )
        turn.setFromUnitVectors(up, v.set(...n))
        let hits = 0
        for (const ray of RAYS) {
          v.set(...ray).applyQuaternion(turn)
          const from = add(at, n, 0.04)
          if (covered(near, from, [v.x, v.y, v.z], 1.5)) hits++
        }
        known.set(name, (k = 1 - 0.6 * (hits / RAYS.length)))
      }
      color.setXYZ(
        i,
        color.getX(i) * k,
        color.getY(i) * k * (0.9 + 0.1 * k),
        color.getZ(i) * (0.2 + 0.8 * k),
      )
    }
  }

const EARTH = '#a9704f'
const DEEP = '#74464c'
const MEADOW = ['#ffffff', '#ff9fc0', '#ffd84d', '#b9a4ff', '#ff9a72']

export class Land {
  private readonly pen: Pen
  private readonly level: Level
  private readonly solid = new Set<string>()
  private readonly moved = new Set<string>()

  constructor(pen: Pen, level: Level) {
    this.pen = pen
    this.level = level
    for (const b of level.blocks) {
      if (b.part) continue
      this.solid.add(key(b.at))
      if (b.moved) this.moved.add(key(b.at))
    }
  }
  private has(c: Vec, d: Vec) {
    return this.solid.has(key(add(c, d)))
  }
  /** Here the island broke: its other half is somewhere else. */
  private isCut(c: Vec, d: Vec) {
    const { gap } = this.level
    if (!gap || this.has(c, d)) return false
    return [1, -1].some((k) => this.solid.has(key(add(add(c, d), gap, k))))
  }
  /** Height in the island as it was, so its layers go on over the cut. */
  private homeOf(c: Vec): Vec {
    const { gap } = this.level
    if (!gap) return c
    return this.moved.has(key(c)) ? add(c, gap, -1) : c
  }

  /** Layers of earth, and below them stone with roots. */
  earth(c: Vec, high = 0.8) {
    const { pen } = this
    const home = this.homeOf(c)
    if (isCalm) {
      this.calmEarth(c)
      return
    }
    pen.alive = 0.55
    pen.add(
      new THREE.BoxGeometry(1, high, 1, 3, 6, 3),
      (_, v) => {
        const [x, y, z] = [v.x + home[0], v.y + home[1], v.z + home[2]]
        const wave = Math.sin(x * 2.1 + z * 1.7) * 0.07
        const band = Math.sin((y + wave) * 9.5) > 0.5 ? 0.16 : 0
        const deep = Math.max(0, Math.min(1, 0.42 - v.y * 0.9 - home[1] * 0.3))
        return mix(mix(EARTH, '#ffd9a8', band), DEEP, deep * 0.62)
      },
      { p: add(c, [0, -(1 - high) / 2, 0]) },
      'land',
    )
    if (this.has(c, [0, -1, 0])) return
    const r = randomOf(seedOf(home))
    const stone = (size: number, p: Vec, s: Vec, low: string, top: string) => {
      const g = new THREE.IcosahedronGeometry(size, 1)
      const { position } = g.attributes
      for (let i = 0; i < position.count; i++) {
        const [x, z] = [position.getX(i), position.getZ(i)]
        const k = 1 + 0.16 * Math.sin((x * 9) / size) * Math.cos((z * 7) / size)
        position.setXYZ(i, x * k, position.getY(i) * k, z * k)
      }
      g.computeVertexNormals()
      pen.add(g, (k) => mix(low, top, k), { p, s, r: [0, r() * 6, 0] }, 'land')
    }
    stone(
      0.55,
      add(c, [0, -0.5, 0]),
      [0.98, 0.9 + r() * 0.5, 0.98],
      '#6b4553',
      '#a4705a',
    )
    stone(
      0.34,
      add(c, [r() * 0.2 - 0.1, -0.95 - r() * 0.25, r() * 0.2 - 0.1]),
      [1, 1.5, 1],
      '#573a4e',
      '#8a5b56',
    )
    if (r() > 0.6) {
      const [x, y, z] = c
      pen.alive = 1
      pen.tube(
        [
          [x + 0.2, y - 0.8, z],
          [x + 0.3, y - 1.35, z + 0.1],
          [x + 0.14, y - 1.75 - r() * 0.4, z + 0.05],
        ],
        0.024,
        '#86b45c',
        'matte',
        7,
        5,
      )
    }
  }

  /** One smooth column that fades into the air below. */
  private calmEarth(c: Vec) {
    const { pen } = this
    pen.alive = 0
    const last = !this.has(c, [0, -1, 0])
    const long = last ? 1.7 : 1
    // Under the lawn and the path, or both surfaces have the same depth.
    const top = c[1] + 0.5 - (this.has(c, [0, 1, 0]) ? 0 : 0.05)
    pen.add(
      new THREE.BoxGeometry(1, long, 1, 1, last ? 8 : 2, 1),
      (_, v) => {
        const k = Math.max(0, Math.min(1, (long / 2 - v.y) / 1.7))
        return mix('#e39a86', '#8f6aa6', k ** 0.8)
      },
      { p: [c[0], top - long / 2, c[2]] },
      'calm',
    )
  }

  private calmGrass(c: Vec) {
    const { pen } = this
    const top = add(c, [0, 0.5, 0])
    pen.alive = 1
    if (!this.has(c, [0, 1, 0]))
      pen.add(
        new THREE.PlaneGeometry(1, 1, 4, 4).rotateX(-Math.PI / 2),
        '#8fd0a0',
        { p: top },
        'calm',
      )
    for (const d of Object.values(DIRS)) {
      if (this.has(c, d)) continue
      const size: Vec = d[0] ? [0.03, 0.16, 1] : [1, 0.16, 0.03]
      pen.add(
        new THREE.BoxGeometry(...size, 4, 1, 4),
        '#6fb58d',
        {
          p: add(add(top, d, 0.5), [0, -0.08, 0]),
        },
        'calm',
      )
    }
  }

  private calmPath(c: Vec, sides: ReadonlySet<string>) {
    const { pen } = this
    const top = add(c, [0, 0.5, 0])
    pen.alive = 0
    pen.box(
      [1, 0.12, 1],
      '#fff1e0',
      { p: add(top, [0, -0.06, 0]) },
      'calm',
      0.002,
      1,
    )
    for (const [side, d] of Object.entries(DIRS)) {
      if (sides.has(side)) continue
      const size: Vec = d[0] ? [0.09, 0.09, 1] : [1, 0.09, 0.09]
      pen.box(
        size,
        '#ffd9bf',
        { p: add(add(top, d, 0.455), [0, 0.03, 0]) },
        'calm',
        0.004,
        1,
      )
    }
  }

  grass(c: Vec) {
    const { pen } = this
    if (isCalm) {
      this.earth(c)
      this.calmGrass(c)
      return
    }
    this.earth(c)
    const top = add(c, [0, 0.5, 0])
    const home = this.homeOf(c)
    pen.alive = 1
    if (!this.has(c, [0, 1, 0]))
      pen.add(
        new THREE.PlaneGeometry(1, 1, 5, 5).rotateX(-Math.PI / 2),
        (_, v) => {
          const [x, z] = [v.x + home[0], v.z + home[2]]
          const k =
            0.5 + 0.3 * Math.sin(x * 1.9 + z) + 0.2 * Math.sin(x - z * 2.7)
          return mix('#78c850', '#a6e264', k)
        },
        { p: top },
        'land',
      )
    const r = randomOf(seedOf(home))
    for (const d of Object.values(DIRS)) {
      if (this.has(c, d)) continue
      // The side of the lawn.
      const size: Vec = d[0] ? [0.05, 0.2, 1] : [1, 0.2, 0.05]
      const isCut = this.isCut(c, d)
      const p = add(add(top, d, isCut ? 0.476 : 0.49), [0, -0.1, 0])
      pen.add(
        new THREE.BoxGeometry(...size, d[0] ? 1 : 5, 2, d[0] ? 5 : 1),
        (k) => mix('#4e9f48', '#86cf58', k),
        { p },
        'land',
      )
      if (isCut) continue
      for (let i = 0; i < 5; i++) {
        const s = (i - 2) * 0.21
        pen.add(
          new THREE.IcosahedronGeometry(0.12, 1),
          (k) => mix('#469543', '#86cf58', k),
          {
            p: add(add(top, d, 0.475), [
              d[2] * s,
              -0.15 - r() * 0.08,
              d[0] * s,
            ]),
            s: [0.85 + r() * 0.4, 0.8 + r() * 1.0, 1],
          },
          'matte',
        )
      }
    }
  }

  path(c: Vec, sides: ReadonlySet<string>) {
    const { pen } = this
    this.earth(c, 0.84)
    if (isCalm) {
      this.calmPath(c, sides)
      return
    }
    const top = add(c, [0, 0.5, 0])
    pen.alive = 0.22
    pen.box(
      [1, 0.16, 1],
      '#fbeed2',
      { p: add(top, [0, -0.08, 0]) },
      'land',
      0.012,
      1,
    )
    const r = randomOf(seedOf(this.homeOf(c)))
    for (const [x, z, w, d] of [
      [-0.24, -0.22, 0.4, 0.42],
      [0.24, -0.24, 0.4, 0.36],
      [-0.25, 0.25, 0.36, 0.36],
      [0.21, 0.2, 0.44, 0.42],
    ])
      pen.box(
        [w, 0.02, d],
        mix('#fff6e2', '#eed3a4', r() * 0.6),
        { p: add(top, [x, 0.002, z]) },
        'land',
        0.008,
        1,
      )
    pen.alive = 0.4
    for (const [side, d] of Object.entries(DIRS)) {
      if (sides.has(side)) continue
      // Round stones hold the path.
      const size: Vec = d[0] ? [0.13, 0.14, 0.32] : [0.32, 0.14, 0.13]
      for (const k of [-1, 0, 1])
        pen.box(
          size,
          mix('#e2c196', '#f1dcb8', r()),
          {
            p: add(add(top, d, 0.435), [(d[2] * k) / 3, 0.03, (d[0] * k) / 3]),
          },
          'matte',
          0.05,
          1,
        )
    }
  }

  /** Everything that stands on the grass. */
  plants() {
    const { pen, level } = this
    const taken = new Set([key(level.pot)])
    for (const { at, kind, size = 1, side = 1 } of level.plants ?? []) {
      const top = add(at, [0, 0.5, 0])
      const seed = seedOf(this.homeOf(at))
      if (kind !== 'arch') taken.add(key(at))
      if (kind === 'tree') tree(pen, top, size, seed)
      else if (kind === 'bush') bush(pen, top, seed)
      else if (kind === 'dandelion') dandelion(pen, top, size)
      else if (kind === 'mushroom') {
        mushroom(pen, add(top, [-0.12, 0, 0.1]), 1.25)
        mushroom(pen, add(top, [0.22, 0, -0.1]), 0.75)
      } else
        halfArch(pen, add(top, [side * -0.42, 0, -0.05]), {
          side,
          wide: 0.92,
          high: 1.95,
        })
    }
    for (const b of level.blocks) {
      if (b.type !== 'g' || b.part || this.has(b.at, [0, 1, 0])) continue
      const top = add(b.at, [0, 0.5, 0])
      const r = randomOf(seedOf(this.homeOf(b.at)) + 9)
      for (let i = 0; i < (isCalm ? 1 : 4); i++)
        tuft(pen, add(top, [r() * 0.8 - 0.4, 0, r() * 0.8 - 0.4]), r() * 999)
      if (taken.has(key(b.at))) continue
      for (let i = 0; i < (isCalm ? Math.round(r()) : 3); i++)
        flower(pen, add(top, [r() * 0.76 - 0.38, 0, r() * 0.76 - 0.38]), {
          color: isCalm
            ? ['#ffffff', '#ffb3a7'][Math.round(r())]
            : MEADOW[Math.floor(r() * MEADOW.length)],
          high: 0.2 + r() * 0.16,
          r: 0.15 + r() * 0.04,
        })
    }
  }
}
