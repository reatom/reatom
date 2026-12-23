import * as T from 'three'
import { project, type Level, type Point } from '../logic/board'

export interface Insets {
  left: number
  top: number
  right: number
  bottom: number
}

const MAX_SCALE = 76
/** A turning part overshoots its detent by this many quarter turns. */
const OVERSHOOT = 0.05

/** Projected bounds of all snapped poses and of every turn between them. */
function bounds(level: Level) {
  let [left, right, bottom, top] = level.extent
  for (const m of level.mechanisms) {
    if (m.kind !== 'turn') continue
    const first = Math.min(...m.detents) - OVERSHOOT
    const last = Math.max(...m.detents) + (m.wrap ? 1 : 0) + OVERSHOOT
    const stairs = (m.stairs ?? []).map(({ p: [x, y, z] }) => [x, y + 1, z])
    for (const [x, y, z] of [...m.tiles, ...m.solids, ...stairs])
      for (const [a, b] of [
        [-0.5, -0.5],
        [-0.5, 0.5],
        [0.5, -0.5],
        [0.5, 0.5],
      ]) {
        const dx = x + a - m.pivot[0]
        const dz = z + b - m.pivot[2]
        for (let turn = first; turn <= last; turn += 0.05) {
          const cos = Math.cos((turn * Math.PI) / 2)
          const sin = Math.sin((turn * Math.PI) / 2)
          for (const h of [y - 1, y]) {
            const [u, v] = project([
              m.pivot[0] + dx * cos + dz * sin,
              h,
              m.pivot[2] - dx * sin + dz * cos,
            ])
            left = Math.min(left, u)
            right = Math.max(right, u)
            bottom = Math.min(bottom, v)
            top = Math.max(top, v)
          }
        }
      }
  }
  return { left, right, bottom, top }
}

/** Fixed isometric camera. It only changes its scale and offset. */
export function createFraming() {
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 120)
  camera.position.set(34, 34, 34)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  let scale = 1
  let originX = 0
  let originY = 0
  return {
    camera,
    get scale() {
      return scale
    },
    fit(level: Level, width: number, height: number, inset: Insets) {
      const box = bounds(level)
      const free = [
        width - inset.left - inset.right,
        height - inset.top - inset.bottom,
      ]
      scale = Math.max(
        1,
        Math.min(
          free[0] / (box.right - box.left),
          free[1] / (box.top - box.bottom),
          MAX_SCALE,
        ),
      )
      originX = inset.left + free[0] / 2 - (scale * (box.left + box.right)) / 2
      originY = inset.top + free[1] / 2 + (scale * (box.bottom + box.top)) / 2
      camera.left = -originX / scale
      camera.right = (width - originX) / scale
      camera.top = originY / scale
      camera.bottom = (originY - height) / scale
      camera.updateProjectionMatrix()
    },
    /** World point to CSS px in the canvas. */
    toCss(point: Point) {
      const [u, v] = project(point)
      return [originX + scale * u, originY - scale * v] as const
    },
    /** CSS px in the canvas to the projection plane. */
    toPlane(x: number, y: number) {
      return [(x - originX) / scale, (originY - y) / scale] as const
    },
  }
}
export type Framing = ReturnType<typeof createFraming>

/** World point at height y that projects to (u, v). */
export function lift(u: number, v: number, y: number): Point {
  const difference = Math.SQRT2 * u
  const sum = 2 * y - Math.sqrt(6) * v
  return [(sum + difference) / 2, y, (sum - difference) / 2]
}
