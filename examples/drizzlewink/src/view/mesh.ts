import * as T from 'three'
import type { Point } from '../logic/board'
import type { Tone } from '../palettes'
import { flat } from './color'

/** Mixes the three shades of a face by its normal in the world. */
export const FACE_COLOR = /* glsl */ `
attribute vec4 top, left, right;
vec3 faceColor() {
  vec3 n = mat3(modelMatrix) * normal;
  float side = clamp(.5 + .5 * (n.x - n.z), 0., 1.);
  return mix(mix(left.rgb, right.rgb, side), top.rgb, clamp(n.y, 0., 1.));
}`

const vertexShader = /* glsl */ `
${FACE_COLOR}
uniform vec4 tint;
varying vec3 shade;
void main() {
  shade = mix(faceColor(), tint.rgb, tint.a);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`

// Colors stay in sRGB from the palette to the canvas, so they match the design.
const fragmentShader = /* glsl */ `
uniform float opacity;
varying vec3 shade;
void main() {
  gl_FragColor = vec4(shade, opacity);
}`

const rgb = (color: string) =>
  [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))

interface PaintOptions {
  opacity?: number
  tint?: string
  /** Ignore depth: the mesh is drawn over everything in its scene. */
  overlay?: boolean
}

/**
 * Unlit material. Each vertex holds the three shades of its face. The shader
 * mixes them by the world normal, so a part keeps correct shades as it turns.
 */
export function paint({
  opacity = 1,
  tint,
  overlay = false,
}: PaintOptions = {}) {
  const [r, g, b] = rgb(tint ?? '#ffffff').map((c) => c / 255)
  const transparent = overlay || opacity < 1
  return new T.ShaderMaterial({
    uniforms: {
      tint: { value: new T.Vector4(r, g, b, tint ? 1 : 0) },
      opacity: { value: opacity },
    },
    vertexShader,
    fragmentShader,
    transparent,
    depthTest: !overlay,
    depthWrite: !transparent,
  })
}
export type Paint = ReturnType<typeof paint>

export function matrix(
  [x, y, z]: Point,
  {
    rotate = [0, 0, 0],
    scale = [1, 1, 1],
  }: { rotate?: Point; scale?: Point } = {},
) {
  return new T.Matrix4().compose(
    new T.Vector3(x, y, z),
    new T.Quaternion().setFromEuler(new T.Euler(...rotate)),
    new T.Vector3(...scale),
  )
}

const FLOOR: Point = [-Math.PI / 2, 0, 0]

/** Merges many small shapes into one geometry. */
export function brush() {
  const positions: number[] = []
  const normals: number[] = []
  const shades = [[], [], []] as [number[], number[], number[]]

  function push(p: T.Vector3, n: T.Vector3, tone: readonly number[][]) {
    positions.push(p.x, p.y, p.z)
    normals.push(n.x, n.y, n.z)
    shades.forEach((list, i) => list.push(...tone[i], 255))
  }
  const api = {
    /** Consumes the primitive. */
    add(geometry: T.BufferGeometry, tone: Tone, at = new T.Matrix4()) {
      const { position, normal } = geometry.attributes
      const index = geometry.index
      const colors = tone.map(rgb)
      const turn = new T.Matrix3().getNormalMatrix(at)
      const p = new T.Vector3()
      const n = new T.Vector3()
      for (let i = 0; i < (index ?? position).count; i++) {
        const k = index ? index.getX(i) : i
        p.fromBufferAttribute(position, k).applyMatrix4(at)
        n.fromBufferAttribute(normal, k).applyMatrix3(turn).normalize()
        // Round parts use a softer mix than cube faces: a cube face is fully
        // left or right, a cylinder reaches that only at its outline.
        n.x *= Math.SQRT1_2
        n.z *= Math.SQRT1_2
        push(p, n, colors)
      }
      geometry.dispose()
    },
    /** Counterclockwise corners. The last two can have their own tone. */
    quad(corners: readonly Point[], tone: Tone, upper = tone) {
      const [a, b, c, d] = corners.map((p) => new T.Vector3(...p))
      const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize()
      const [low, high] = [tone.map(rgb), upper.map(rgb)]
      for (const p of [a, b, c, a, c, d])
        push(p, n, p === a || p === b ? low : high)
    },
    cylinder(
      [x, y, z]: Point,
      low: number,
      high: number,
      height: number,
      tone: Tone,
      segments = 28,
    ) {
      api.add(
        new T.CylinderGeometry(high, low, height, segments),
        tone,
        matrix([x, y + height / 2, z]),
      )
    },
    ball(at: Point, radius: number, tone: Tone) {
      api.add(new T.SphereGeometry(radius, 20, 14), tone, matrix(at))
    },
    /** Horizontal disc or ring. */
    disc(at: Point, radius: number, color: string, hole = 0) {
      api.add(
        hole
          ? new T.RingGeometry(hole, radius, 40)
          : new T.CircleGeometry(radius, 32),
        flat(color),
        matrix(at, { rotate: FLOOR }),
      )
    },
    tube(points: readonly Point[], radius: number, tone: Tone) {
      const curve = new T.CatmullRomCurve3(
        points.map((p) => new T.Vector3(...p)),
      )
      api.add(new T.TubeGeometry(curve, points.length * 5, radius, 12), tone)
    },
    get vertices() {
      return positions.length / 3
    },
    build() {
      const geometry = new T.BufferGeometry()
      geometry.setAttribute(
        'position',
        new T.Float32BufferAttribute(positions, 3),
      )
      geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
      ;(['top', 'left', 'right'] as const).forEach((name, i) =>
        geometry.setAttribute(
          name,
          new T.Uint8BufferAttribute(shades[i], 4, true),
        ),
      )
      return geometry
    },
  }
  return api
}
export type Brush = ReturnType<typeof brush>

/** Adds the drawn shapes to a parent as one mesh. */
export function addMesh(parent: T.Object3D, b: Brush, material = paint()) {
  const mesh = new T.Mesh(b.build(), material)
  parent.add(mesh)
  return mesh
}

/** Frees the geometry and material of every mesh below the object. */
export function dispose(object: T.Object3D) {
  object.traverse((child) => {
    if (!(child instanceof T.Mesh)) return
    child.geometry.dispose()
    child.material.dispose()
  })
  object.removeFromParent()
}
