import * as THREE from 'three'

import { glowTexture } from './lamp.ts'

/** The finale: one light for every lantern of the game goes up to the moon. */
export class SkyLights {
  readonly group = new THREE.Group()
  private readonly map = glowTexture()
  private time = 0

  /** They start around the place of the group, one after another. */
  start(colors: readonly string[]) {
    this.clear()
    this.time = 0
    for (const color of colors) {
      for (const size of [1, 0.45]) {
        const light = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.map,
            // The middle is white, and the glow around it has the colour.
            color: size === 1 ? color : '#ffffff',
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthTest: false,
            depthWrite: false,
          }),
        )
        light.renderOrder = 6
        light.scale.setScalar(size * 1.3)
        this.group.add(light)
      }
    }
    this.update(0)
  }

  update(dt: number) {
    const { children } = this.group
    if (!children.length) return
    this.time += dt
    const lights = children.length / 2
    children.forEach((child, i) => {
      const n = Math.floor(i / 2)
      // A new round begins when the last light is gone.
      const t = (this.time - n * 0.55) % (lights * 0.55 + 7)
      const angle = (n / lights) * Math.PI * 2 + t * 0.5
      const wide = 0.5 + Math.min(1, Math.max(0, t) / 3) * 1.7
      child.position.set(
        Math.sin(angle) * wide,
        1.2 + Math.max(0, t) * 1.15,
        Math.cos(angle) * wide,
      )
      const { material } = child as THREE.Sprite
      material.opacity =
        Math.min(1, Math.max(0, t) * 1.6) * Math.min(1, Math.max(0, 7 - t))
    })
  }

  clear() {
    for (const child of this.group.children) {
      ;(child as THREE.Sprite).material.dispose()
    }
    this.group.clear()
  }

  dispose() {
    this.clear()
    this.map.dispose()
  }
}
