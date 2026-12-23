import * as THREE from 'three'

import type { Vec } from '../engine/world.ts'

const BEAD = new THREE.SphereGeometry(0.1, 14, 12)
const point = new THREE.Vector3()

/**
 * Lines of light between floors that only looked connected. From the right side
 * a line is one point. When the camera leaves, it shows how far the way was.
 */
export class Beads {
  readonly group = new THREE.Group()
  /** A dark rim, so the light is clear also in front of a bright sky. */
  private readonly rim = new THREE.MeshBasicMaterial({
    color: '#c2571c',
    transparent: true,
    depthTest: false,
  })
  private readonly paint = new THREE.MeshBasicMaterial({
    color: '#fff0b0',
    transparent: true,
    depthTest: false,
  })

  get isEmpty() {
    return !this.group.children.length
  }

  show(pairs: readonly (readonly [Vec, Vec])[]) {
    this.clear()
    for (const [from, to] of pairs) {
      const a = new THREE.Vector3(...from)
      const b = point.set(...to)
      const count = Math.round(a.distanceTo(b) * 2.2)
      for (let i = 0; i <= count; i++) {
        const bead = new THREE.Mesh(BEAD, this.rim)
        const light = new THREE.Mesh(BEAD, this.paint)
        light.scale.setScalar(0.66)
        bead.position.copy(a).lerp(b, i / count)
        bead.renderOrder = 5
        light.renderOrder = 6
        this.group.add(bead.add(light))
      }
    }
  }

  update(time: number, opacity: number) {
    this.group.visible = opacity > 0
    this.paint.opacity = this.rim.opacity = opacity
    this.group.children.forEach((bead, i) =>
      bead.scale.setScalar(1 + 0.45 * Math.sin(time * 6 - i * 0.7)),
    )
  }

  clear() {
    this.group.clear()
  }

  dispose() {
    this.clear()
    this.paint.dispose()
    this.rim.dispose()
  }
}
