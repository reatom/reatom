import * as THREE from 'three'

import type { Vec } from '../rules.ts'
import { Butterfly } from './parts.ts'
import { Pen, randomOf } from './shapes.ts'

/** Bees and butterflies. They come only into a green garden. */
export class Critters {
  readonly root = new THREE.Group()
  private readonly butterflies: Butterfly[]
  private readonly bees: { object: THREE.Object3D; wings: THREE.Object3D }[]
  private homes: Vec[] = [[0, 0, 0]]

  constructor(materials: Record<string, THREE.Material>) {
    this.butterflies = Array.from({ length: 4 }, () => new Butterfly(materials))
    this.bees = Array.from({ length: 3 }, () => {
      const pen = new Pen()
      for (let i = 0; i < 5; i++) {
        const z = (i - 2) * 0.05
        const r = Math.sqrt(1 - ((i - 2) / 3.1) ** 2) * 0.1
        pen.rod(
          r,
          r,
          0.052,
          i % 2 ? '#4a3040' : '#ffc93d',
          { p: [0, 0, z], r: [Math.PI / 2, 0, 0] },
          'gloss',
          12,
        )
      }
      pen.ball(0.085, '#4a3040', { p: [0, 0, 0.14] }, 'gloss', 10)
      for (const s of [-1, 1])
        pen.ball(0.022, '#ffffff', { p: [s * 0.05, 0.03, 0.2] }, 'glow', 6)
      const air = new Pen()
      for (const s of [-1, 1])
        air.ball(
          0.1,
          '#f2fbff',
          { p: [s * 0.1, 0.1, 0], s: [1, 0.12, 0.6], r: [0, 0, s * 0.4] },
          'glow',
          8,
        )
      const object = pen.build(materials)
      const wings = air.build(materials)
      object.add(wings)
      this.root.add(object)
      return { object, wings }
    })
    for (const { root } of this.butterflies) {
      root.visible = true
      this.root.add(root)
    }
    this.root.traverse((o) => {
      o.castShadow = false
    })
  }

  /** The places that they visit. */
  load(homes: Vec[]) {
    this.homes = homes
  }

  update(time: number, life: number) {
    this.root.visible = life > 0.02
    if (!this.root.visible) return
    const { homes } = this
    const fly = (
      object: THREE.Object3D,
      i: number,
      high: number,
      wide: number,
    ) => {
      const r = randomOf(i + 3)
      const home = homes[Math.floor(r() * homes.length)]
      const [a, b] = [
        time * (0.5 + r() * 0.5) + i * 2,
        time * (0.8 + r() * 0.4) + i,
      ]
      const before = object.position.clone()
      object.position.set(
        home[0] + Math.sin(a) * wide,
        home[1] + 0.5 + high + Math.sin(b * 1.7) * 0.18 + (1 - life) * 5,
        home[2] + Math.cos(a * 0.8 + 1) * wide,
      )
      const way = object.position.clone().sub(before)
      if (way.lengthSq() > 1e-8) object.rotation.y = Math.atan2(way.x, way.z)
    }
    this.butterflies.forEach((b, i) => {
      fly(b.root, i, 0.9, 0.9)
      b.root.rotation.x = -0.9
      b.root.rotation.order = 'YXZ'
      b.root.scale.setScalar(0.24)
      b.pose(0.5 + Math.sin(time * 13 + i * 2) * 0.65)
    })
    this.bees.forEach(({ object, wings }, i) => {
      fly(object, i + 20, 0.6, 0.55)
      wings.rotation.z = Math.sin(time * 60 + i) * 0.3
    })
  }
}
