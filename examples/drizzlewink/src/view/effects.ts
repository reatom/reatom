import * as T from 'three'
import type { Point } from '../logic/board'
import { brush, matrix, paint, type Brush, type Paint } from './mesh'
import { flat } from './color'

export const clamp = (value: number, low = 0, high = 1) =>
  Math.min(high, Math.max(low, value))
export const ease = {
  linear: (t: number) => t,
  out: (t: number) => 1 - (1 - t) ** 3,
  inOut: (t: number) => t * t * (3 - 2 * t),
  /** Overshoots by about 7%, or by 4% with strength 1. */
  back: (t: number, strength = 1.4) =>
    1 + (strength + 1) * (t - 1) ** 3 + strength * (t - 1) ** 2,
  /** 0 to 1 and back to 0. */
  bump: (t: number) => Math.sin(Math.PI * clamp(t)),
}

type Shape = 'dot' | 'drop' | 'spark' | 'ripple' | 'bar' | 'hand'

function pill(
  b: Brush,
  [x0, y0]: readonly [number, number],
  [x1, y1]: readonly [number, number],
  radius: number,
  color: string,
  z: number,
) {
  const length = Math.hypot(x1 - x0, y1 - y0)
  b.add(
    new T.ShapeGeometry(
      new T.Shape()
        .absarc(0, length, radius, 0, Math.PI, false)
        .absarc(0, 0, radius, Math.PI, 2 * Math.PI, false),
      12,
    ),
    flat(color),
    matrix([x0, y0, z], { rotate: [0, 0, -Math.atan2(x1 - x0, y1 - y0)] }),
  )
}

/** All shapes have radius 1 or length 1, except the hand. */
function buildShapes(): Record<Shape, T.BufferGeometry> {
  const make = (draw: (b: Brush) => void) => {
    const b = brush()
    draw(b)
    return b.build()
  }
  const white = '#ffffff'
  return {
    dot: make((b) => b.add(new T.CircleGeometry(1, 20), flat(white))),
    drop: make((b) =>
      b.add(
        new T.ShapeGeometry(
          new T.Shape()
            .moveTo(0, 1.9)
            .bezierCurveTo(0.35, 1.1, 1, 0.6, 1, 0)
            .absarc(0, 0, 1, 0, -Math.PI, true)
            .bezierCurveTo(-1, 0.6, -0.35, 1.1, 0, 1.9),
          12,
        ),
        flat(white),
      ),
    ),
    spark: make((b) => {
      const shape = new T.Shape().moveTo(0, 1)
      for (let i = 1; i <= 4; i++) {
        const angle = (i * Math.PI) / 2
        shape.quadraticCurveTo(0, 0, Math.sin(angle), Math.cos(angle))
      }
      b.add(new T.ShapeGeometry(shape, 8), flat(white))
    }),
    ripple: make((b) => b.disc([0, 0, 0], 1, white, 0.82)),
    bar: make((b) =>
      b.quad(
        [
          [-0.5, 0, 0.5],
          [0.5, 0, 0.5],
          [0.5, 0, -0.5],
          [-0.5, 0, -0.5],
        ],
        flat(white),
      ),
    ),
    // A round glove. The finger tip is the origin.
    hand: make((b) => {
      const glove = (grow: number, color: string, z: number) => {
        pill(b, [0, -0.1], [0.04, -0.5], 0.1 + grow, color, z)
        pill(b, [0.2, -0.42], [0.2, -0.56], 0.1 + grow, color, z)
        pill(b, [0.36, -0.47], [0.34, -0.6], 0.095 + grow, color, z)
        pill(b, [-0.18, -0.5], [0.02, -0.74], 0.09 + grow, color, z)
        pill(b, [0.12, -0.62], [0.26, -0.68], 0.19 + grow, color, z)
      }
      glove(0.045, '#4a3040', 0)
      glove(0, '#fff6e2', 0.01)
      pill(b, [0.12, -0.96], [0.3, -0.94], 0.085, '#4a3040', 0.02)
      pill(b, [0.12, -0.96], [0.3, -0.94], 0.045, '#f0563c', 0.03)
    }),
  }
}

export interface Sprite {
  mesh: T.Mesh
  at(point: Point, size: number | Point): void
  fade(opacity: number): void
}

/**
 * What an effect belongs to. A hint and the feedback end with their cause. The
 * others describe the board, so they end when a part moves or time goes back.
 */
type EffectGroup = 'hint' | 'feedback' | 'board'

/** Short decorations that the clock starts and ends. */
export function createEffects(facing: T.Quaternion) {
  const shapes = buildShapes()
  const running = new Set<{
    group: EffectGroup
    start: number
    duration: number
    sprite: Sprite
    update: (progress: number, sprite: Sprite) => void
  }>()

  function sprite(shape: Shape, color: string, scene: T.Object3D): Sprite {
    const material: Paint = paint({
      overlay: true,
      ...(shape === 'hand' ? {} : { tint: color }),
    })
    const mesh = new T.Mesh(shapes[shape], material)
    if (shape !== 'ripple' && shape !== 'bar') mesh.quaternion.copy(facing)
    mesh.renderOrder = 5
    mesh.visible = false
    scene.add(mesh)
    return {
      mesh,
      at(point, size) {
        mesh.position.set(...point)
        if (typeof size === 'number') mesh.scale.setScalar(Math.max(size, 1e-4))
        else mesh.scale.set(...size)
      },
      fade(opacity) {
        material.uniforms.opacity.value = opacity
      },
    }
  }
  function remove({ mesh }: Sprite) {
    mesh.removeFromParent()
    ;(mesh.material as Paint).dispose()
  }

  return {
    sprite,
    remove,
    /** An infinite duration shows a still mark until its group is cleared. */
    play(
      group: EffectGroup,
      shape: Shape,
      color: string,
      scene: T.Object3D,
      start: number,
      duration: number,
      update: (progress: number, sprite: Sprite) => void,
    ) {
      running.add({
        group,
        start,
        duration,
        sprite: sprite(shape, color, scene),
        update,
      })
    },
    get size() {
      return running.size
    },
    /** Returns true while an effect moves or waits. */
    frame(time: number) {
      let active = false
      for (const effect of running) {
        const progress = (time - effect.start) / effect.duration
        effect.sprite.mesh.visible = progress >= 0
        if (progress >= 1) {
          remove(effect.sprite)
          running.delete(effect)
          continue
        }
        if (progress >= 0) effect.update(progress, effect.sprite)
        active ||= effect.duration < Infinity
      }
      return active
    },
    /** Ends the effects of one group, or all. */
    clear(group?: EffectGroup) {
      for (const effect of running) {
        if (group && effect.group !== group) continue
        remove(effect.sprite)
        running.delete(effect)
      }
    },
    dispose() {
      this.clear()
      for (const shape of Object.values(shapes)) shape.dispose()
    },
  }
}
export type Effects = ReturnType<typeof createEffects>

/** A faint copy of a part. It shares the geometry of the part. */
export function buildGhost(source: T.Group) {
  const ghost = source.clone()
  // The ghost shows the blocks and the handle, not the line of the figure.
  const extra: T.Object3D[] = []
  ghost.traverse((child) => {
    if (
      child instanceof T.Mesh &&
      (child.geometry.hasAttribute('order') ||
        child.geometry.hasAttribute('flow'))
    )
      extra.push(child)
  })
  for (const child of extra) child.removeFromParent()
  const solid = paint({ opacity: 0.35 })
  const depth = paint()
  depth.colorWrite = false
  const meshes: T.Mesh[] = []
  ghost.traverse((child) => {
    if (child instanceof T.Mesh) meshes.push(child)
  })
  // Depth first, then color: overlapping cubes do not add up.
  for (const mesh of meshes) {
    const mask = new T.Mesh(mesh.geometry, depth)
    mask.renderOrder = 1
    mesh.add(mask)
    mesh.material = solid
    mesh.renderOrder = 2
  }
  solid.transparent = true
  depth.transparent = true
  return {
    group: ghost,
    fade(opacity: number) {
      solid.uniforms.opacity.value = opacity
    },
    dispose() {
      ghost.removeFromParent()
      solid.dispose()
      depth.dispose()
    },
  }
}
