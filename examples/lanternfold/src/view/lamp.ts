import * as THREE from 'three'

import { Mesher, place } from './mesh.ts'
import { blockMaterial, OWN } from './shader.ts'

/**
 * A post with a hook, and the lantern on it. The lantern hangs over the middle
 * of the tile and the post stands `back` behind it, on both axes.
 */
export const makeLamp = (back = 0.4) => {
  const material = blockMaterial()
  const iron = OWN + 7
  const m = new Mesher()
  // A post with a hook at the back corner of the tile.
  m.solid(
    new THREE.CylinderGeometry(0.035, 0.05, 2.2, 12),
    place([-back, 1.1, -back]),
    iron,
  )
  m.solid(
    new THREE.CylinderGeometry(0.1, 0.13, 0.12, 16),
    place([-back, 0.06, -back]),
    iron,
  )
  m.solid(
    new THREE.TorusGeometry(back / Math.SQRT2, 0.032, 10, 20, Math.PI),
    place([-back / 2, 2.18, -back / 2], 1, [0, -Math.PI / 4, 0]),
    iron,
  )
  m.solid(
    new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8),
    place([0, 2.12, 0]),
    iron,
  )
  m.solid(new THREE.ConeGeometry(0.25, 0.17, 6), place([0, 2.02, 0]), iron)
  m.solid(
    new THREE.CylinderGeometry(0.17, 0.13, 0.05, 6),
    place([0, 1.6, 0]),
    iron,
  )
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    m.solid(
      new THREE.CylinderGeometry(0.012, 0.012, 0.36, 6),
      place([Math.sin(a) * 0.18, 1.79, Math.cos(a) * 0.18]),
      iron,
    )
  }
  const post = new THREE.Mesh(m.build(), material)
  post.frustumCulled = false
  const g = new Mesher()
  g.solid(
    new THREE.CylinderGeometry(0.175, 0.14, 0.34, 6),
    place([0, 1.79, 0]),
    OWN + 7,
  )
  const light = new THREE.Mesh(
    g.build(),
    new THREE.MeshBasicMaterial({ color: '#7d7fa8' }),
  )
  light.frustumCulled = false
  return { post, light }
}

/** A soft round light. */
export const glowTexture = () => {
  const dot2 = document.createElement('canvas')
  dot2.width = dot2.height = 64
  const ctx = dot2.getContext('2d')!
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, 'rgba(255,255,255,1)')
  gradient.addColorStop(0.22, 'rgba(255,240,190,.9)')
  gradient.addColorStop(0.5, 'rgba(255,214,120,.25)')
  gradient.addColorStop(1, 'rgba(255,200,90,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(dot2)
}
