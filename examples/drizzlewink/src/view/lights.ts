import * as T from 'three'
import type { Point } from '../logic/board'
import type { Uniforms } from './figure'
import { brush, FACE_COLOR } from './mesh'

const vertexShader = /* glsl */ `
${FACE_COLOR}
uniform float fill, wetness;
attribute vec4 lit;
attribute vec4 origin;
attribute float order;
varying vec3 shade;
void main() {
  float on = wetness * smoothstep(order, order + .7, fill);
  // origin.w is 1 for a shape that grows from its origin.
  float pop = on * (1. + .9 * on * (1. - on));
  vec3 at = mix(position, mix(origin.xyz, position, pop), origin.w);
  shade = mix(faceColor(), lit.rgb, lit.a * on);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.);
}`

const fragmentShader = /* glsl */ `
varying vec3 shade;
void main() {
  gl_FragColor = vec4(shade, 1.);
}`

/** Shapes that change color or grow when the line of a figure reaches them. */
export function lights(uniforms: Uniforms) {
  const b = brush()
  const marks: {
    from: number
    order: number
    lit?: string
    origin?: Point
  }[] = []
  return {
    b,
    /** The next shapes change at this place in the loop. */
    mark(order: number, change: { lit?: string; origin?: Point } = {}) {
      marks.push({ from: b.vertices, order, ...change })
    },
    addTo(parent: T.Object3D) {
      const count = b.vertices
      if (!count) return
      const lit = new Uint8Array(count * 4)
      const origin = new Float32Array(count * 4)
      const order = new Float32Array(count)
      for (const [i, mark] of marks.entries())
        for (let v = mark.from; v < (marks[i + 1]?.from ?? count); v++) {
          order[v] = mark.order
          if (mark.lit)
            lit.set(
              [
                ...[1, 3, 5].map((k) =>
                  parseInt(mark.lit!.slice(k, k + 2), 16),
                ),
                255,
              ],
              v * 4,
            )
          if (mark.origin) origin.set([...mark.origin, 1], v * 4)
        }
      const geometry = b.build()
      geometry.setAttribute('lit', new T.BufferAttribute(lit, 4, true))
      geometry.setAttribute('origin', new T.BufferAttribute(origin, 4))
      geometry.setAttribute('order', new T.BufferAttribute(order, 1))
      const material = new T.ShaderMaterial({
        uniforms: { fill: uniforms.fill, wetness: uniforms.wetness },
        vertexShader,
        fragmentShader,
      })
      parent.add(new T.Mesh(geometry, material))
    },
  }
}
export type Lights = ReturnType<typeof lights>
