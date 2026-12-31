/** A small language for shapes with colours in their vertices. */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

import type { Vec } from '../rules.ts'

export type Paint =
  THREE.ColorRepresentation | ((high: number, at: THREE.Vector3) => THREE.Color)
export interface At {
  p?: readonly number[]
  r?: readonly number[]
  s?: number | readonly number[]
  q?: THREE.Quaternion
}

export const mix = (
  a: THREE.ColorRepresentation,
  b: THREE.ColorRepresentation,
  k: number,
) => new THREE.Color(a).lerp(new THREE.Color(b), k)
/** Always the same numbers for the same seed. */
export const randomOf = (seed: number) => {
  let s = Math.abs(Math.round(seed * 7919)) % 2147483647 || 1
  return () => (s = (s * 48271) % 2147483647) / 2147483647
}
export const v3 = (v: readonly number[]) => new THREE.Vector3(v[0], v[1], v[2])
export const place = ({ p = [0, 0, 0], r = [0, 0, 0], s = 1, q }: At = {}) =>
  new THREE.Matrix4().compose(
    v3(p),
    q ?? new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2])),
    typeof s === 'number' ? new THREE.Vector3(s, s, s) : v3(s),
  )
/** The turn that brings the y axis to `to`. */
export const aim = (to: readonly number[]) =>
  new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    v3(to).normalize(),
  )

/** Collects shapes, one list for each material. */
export class Pen {
  private readonly lists = new Map<string, THREE.BufferGeometry[]>()
  private readonly stack = [new THREE.Matrix4()]
  /** How much a shape dries out without water, from 0 to 1. */
  alive = 0
  /** How much the wind moves it, for each tile of height above `ground`. */
  sway = 0
  ground = 0
  /** It comes out of this place when life arrives. */
  root: Vec | null = null

  inside(at: At, draw: () => void) {
    this.stack.push(this.stack.at(-1)!.clone().multiply(place(at)))
    draw()
    this.stack.pop()
    return this
  }

  add(shape: THREE.BufferGeometry, paint: Paint, at: At = {}, kind = 'matte') {
    const g = shape.index ? shape.toNonIndexed() : shape
    g.computeBoundingBox()
    const { min, max } = g.boundingBox!
    const { position } = g.attributes
    const colors = new Float32Array(position.count * 3)
    const fixed = typeof paint === 'function' ? null : new THREE.Color(paint)
    const v = new THREE.Vector3()
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i)
      const high = (v.y - min.y) / (max.y - min.y || 1)
      const c =
        fixed ??
        (paint as (k: number, v: THREE.Vector3) => THREE.Color)(high, v)
      colors.set([c.r, c.g, c.b], i * 3)
    }
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal') g.deleteAttribute(name)
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    g.applyMatrix4(this.stack.at(-1)!.clone().multiply(place(at)))
    const { count } = g.attributes.position
    const soul = new Float32Array(count * 3)
    const root = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const high = Math.max(0, g.attributes.position.getY(i) - this.ground)
      soul.set([this.alive, this.sway * high, Number(!!this.root)], i * 3)
      if (this.root) root.set(this.root, i * 3)
    }
    g.setAttribute('soul', new THREE.BufferAttribute(soul, 3))
    g.setAttribute('root', new THREE.BufferAttribute(root, 3))
    const list = this.lists.get(kind)
    if (list) list.push(g)
    else this.lists.set(kind, [g])
    return this
  }

  box(size: Vec, paint: Paint, at?: At, kind?: string, round = 0.05, n = 2) {
    return this.add(new RoundedBoxGeometry(...size, n, round), paint, at, kind)
  }
  ball(r: number, paint: Paint, at?: At, kind?: string, n = 16) {
    const shape = new THREE.SphereGeometry(r, n, Math.round(n * 0.7))
    return this.add(shape, paint, at, kind)
  }
  /** A rod from `low` to `high`, two radii, along y. */
  rod(
    low: number,
    high: number,
    long: number,
    paint: Paint,
    at?: At,
    kind?: string,
    n = 16,
  ) {
    return this.add(
      new THREE.CylinderGeometry(high, low, long, n),
      paint,
      at,
      kind,
    )
  }
  ring(
    r: number,
    thick: number,
    paint: Paint,
    at: At = {},
    kind?: string,
    n = 32,
  ) {
    const shape = new THREE.TorusGeometry(r, thick, 8, n).rotateX(Math.PI / 2)
    return this.add(shape, paint, at, kind)
  }
  tube(
    points: readonly (readonly number[])[],
    r: number,
    paint: Paint,
    kind?: string,
    n = 24,
    sides = 8,
  ) {
    const curve = new THREE.CatmullRomCurve3(points.map(v3))
    return this.add(new THREE.TubeGeometry(curve, n, r, sides), paint, {}, kind)
  }
  /** A petal: long in y, bent out to +z. */
  petal(
    long: number,
    wide: number,
    bend: number,
    paint: Paint,
    at?: At,
    kind = 'petal',
  ) {
    const [nu, nv] = [4, 7]
    const p: number[] = []
    const point = (u: number, v: number) => {
      const half = 2 * wide * Math.sin(Math.PI * v ** 0.72) ** 0.75 * (u - 0.5)
      const a = bend * v
      const flat = Math.abs(bend) < 0.01
      const lift = flat ? v * long : (Math.sin(a) / bend) * long
      const out = flat ? 0 : ((1 - Math.cos(a)) / bend) * long
      const cup = (u - 0.5) ** 2 * wide * 0.7 * Math.sin(Math.PI * v)
      return [half || 0, lift, out - cup]
    }
    for (let i = 0; i < nu; i++) {
      for (let k = 0; k < nv; k++) {
        const [a, b, c, d] = [
          [i, k],
          [i + 1, k],
          [i + 1, k + 1],
          [i, k + 1],
        ].map(([x, y]) => point(x / nu, Math.min(0.9999, y / nv)))
        p.push(...a, ...b, ...c, ...a, ...c, ...d)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    g.computeVertexNormals()
    return this.add(g, paint, at, kind)
  }

  build(
    materials: Record<string, THREE.Material>,
    shade?: (shape: THREE.BufferGeometry, kind: string) => void,
  ) {
    const group = new THREE.Group()
    for (const [kind, list] of this.lists) {
      const shape = mergeGeometries(list)
      shade?.(shape, kind)
      const mesh = new THREE.Mesh(shape, materials[kind])
      for (const g of list) g.dispose()
      mesh.receiveShadow = ![
        'glow',
        'petal',
        'bloom',
        'water',
        'stream',
      ].includes(kind)
      mesh.castShadow = !['glow', 'bloom', 'water', 'stream'].includes(kind)
      group.add(mesh)
    }
    return group
  }
}
