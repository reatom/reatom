import * as THREE from 'three'

import type { Decor, Part } from '../engine/build.ts'
import { add, type Dir, DIRS, type Paint, type Vec } from '../engine/world.ts'
import { paintCode } from './shader.ts'

/** Collects faces and solids into one geometry, which is one draw call. */
export class Mesher {
  private position: number[] = []
  private normal: number[] = []
  private uv: number[] = []
  private tone: number[] = []
  private paint: number[] = []
  private fold: number[] = []
  private seed: number[] = []

  private foldAt: (p: Vec) => number

  constructor(foldAt: (p: Vec) => number = () => 0) {
    this.foldAt = foldAt
  }

  private vertex(
    p: Vec,
    n: Vec,
    uv: readonly [number, number],
    tone: number,
    paint: number,
    seed: number,
  ) {
    this.position.push(...p)
    this.normal.push(...n)
    this.uv.push(...uv)
    this.tone.push(tone)
    this.paint.push(paint)
    this.fold.push(this.foldAt(p))
    this.seed.push(seed)
  }

  /**
   * Draws with another fold. A fold along a pillar takes away the depth between
   * the pillar and the things on it, so they need their own.
   */
  withFold(foldAt: (p: Vec) => number, draw: () => void) {
    const before = this.foldAt
    this.foldAt = foldAt
    draw()
    this.foldAt = before
  }

  /** A side of a box. `uv.y` counts down from the top edge. */
  quad(dir: Dir, min: Vec, max: Vec, tone: number, paint: Paint, seed = 0) {
    const n = DIRS[dir]
    const i = n.findIndex((v) => v !== 0)
    const at = n[i]! > 0 ? max[i]! : min[i]!
    const [u, v] = i === 1 ? [0, 2] : i === 0 ? [2, 1] : [0, 1]
    const point = (a: number, b: number): Vec => {
      const p = [0, 0, 0]
      p[i] = at
      p[u] = a ? max[u]! : min[u]!
      p[v] = b ? max[v]! : min[v]!
      return p as unknown as Vec
    }
    const width = max[u]! - min[u]!
    const height = max[v]! - min[v]!
    const corner = (a: number, b: number) =>
      this.vertex(
        point(a, b),
        n,
        [a * width, (1 - b) * height],
        tone,
        paintCode(paint),
        seed,
      )
    // Keep the front of every side counter-clockwise.
    const flip = (i === 2) === n[i]! > 0
    const order = flip ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]
    const corners: [number, number][] = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]
    for (const k of order) corner(...corners[k]!)
  }

  box(
    min: Vec,
    max: Vec,
    tone: number,
    paint: Partial<Record<Dir, Paint>> = {},
    seed = 0,
  ) {
    for (const dir of Object.keys(DIRS) as Dir[]) {
      const p = paint[dir] ?? 'plain'
      if (p !== 'none') this.quad(dir, min, max, tone, p, seed)
    }
  }

  /** Any three.js solid. */
  solid(
    geometry: THREE.BufferGeometry,
    matrix: THREE.Matrix4,
    tone: number,
    paint: Paint = 'plain',
    seed = 0,
  ) {
    const source = geometry.index ? geometry.toNonIndexed() : geometry
    const p = source.getAttribute('position')
    const n = source.getAttribute('normal')
    const t = source.getAttribute('uv')
    const normals = new THREE.Matrix3().getNormalMatrix(matrix)
    const a = new THREE.Vector3()
    const b = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      a.fromBufferAttribute(p, i).applyMatrix4(matrix)
      b.fromBufferAttribute(n, i).applyMatrix3(normals).normalize()
      this.vertex(
        [a.x, a.y, a.z],
        [b.x, b.y, b.z],
        t ? [t.getX(i), 1 - t.getY(i)] : [0, 0],
        tone,
        paintCode(paint),
        seed,
      )
    }
    geometry.dispose()
    return this
  }

  build() {
    const geometry = new THREE.BufferGeometry()
    const set = (name: string, data: number[], size: number) =>
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(data, size))
    set('position', this.position, 3)
    set('normal', this.normal, 3)
    set('uv', this.uv, 2)
    set('aTone', this.tone, 1)
    set('aPaint', this.paint, 1)
    set('aFold', this.fold, 1)
    set('aSeed', this.seed, 1)
    return geometry
  }
}

export const place = (
  at: Vec,
  size: Vec | number = 1,
  rotate: Vec = [0, 0, 0],
) => {
  const s = typeof size === 'number' ? ([size, size, size] as const) : size
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...at),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotate)),
    new THREE.Vector3(...s),
  )
}

const hash = (p: Vec) => {
  const v = Math.sin(p[0] * 12.9 + p[1] * 78.2 + p[2] * 37.7) * 43758.5
  return v - Math.floor(v)
}

/** Someone lives in the walls: some of them get a row of windows. */
const hasWindow = (at: Vec, dir: Dir, filled: ReadonlySet<string>) => {
  if (dir[1] === 'y' || at[1] < -7) return false
  const n = DIRS[dir]
  const wall = hash([at[0] * 3 + n[0], n[2] * 5, at[2] * 3])
  return (
    wall > 0.42 &&
    (at[1] + Math.floor(wall * 97)) % 2 === 0 &&
    filled.has(add(at, [0, 1, 0]).join()) &&
    filled.has(add(at, [0, -1, 0]).join())
  )
}

const STEPS = 4
/** Columns that reach this floor go on down into the mist. */
const GROUND = -9

export const partGeometry = (part: Part) => {
  const mesh = new Mesher(part.fold)
  const filled = new Set(
    part.blocks
      .filter((b) => b.kind === 'cube' || b.kind === 'water')
      .map((b) => b.at.join()),
  )
  for (const block of part.blocks) {
    const [x, y, z] = block.at
    const deep = y === GROUND ? 30 : 0
    const min: Vec = [x - 0.5, y - 0.5 - deep, z - 0.5]
    const max: Vec = [x + 0.5, y + 0.5, z + 0.5]
    const seed = hash(block.at)
    if (block.kind === 'cube') {
      for (const dir of Object.keys(DIRS) as Dir[]) {
        if (filled.has(add(block.at, DIRS[dir]).join())) continue
        const paint = block.magnet?.includes(dir)
          ? 'magnet'
          : (block.paint?.[dir] ?? 'plain')
        const look =
          paint === 'plain' &&
          block.tone !== 2 &&
          hasWindow(block.at, dir, filled)
            ? 'window'
            : paint
        if (look !== 'none') mesh.quad(dir, min, max, block.tone, look, seed)
      }
    } else if (block.kind === 'stair') {
      const up = DIRS[block.up!]
      for (let i = 0; i < STEPS; i++) {
        const lo = [...min] as [number, number, number]
        const hi = [...max] as [number, number, number]
        hi[1] = y - 0.5 + (i + 1) / STEPS
        for (const k of [0, 2] as const) {
          if (up[k] > 0) lo[k] = min[k] + i / STEPS
          if (up[k] < 0) hi[k] = max[k] - i / STEPS
        }
        mesh.box(lo, hi, block.tone, { '-y': 'none', '+y': 'plain' })
      }
    } else if (block.kind === 'step') {
      const top = block.low! + block.rise!
      mesh.box(
        [min[0], top - block.deep!, min[2]],
        [max[0], top, max[2]],
        block.tone,
        { '+y': 'tile', '+x': 'trim', '+z': 'trim' },
      )
    } else {
      channel(mesh, block.at, block.open!, block.tone)
    }
  }
  const { fold } = part
  for (const item of part.decor) {
    // A tip hangs under its block. Other things stand in front of a wall.
    const own = fold ? fold(item.at) + (item.kind === 'root' ? 0 : 0.5) : 0
    mesh.withFold(
      fold && item.kind === 'fall' ? (p) => fold(p) + 0.1 : () => own,
      () => decorate(mesh, item),
    )
  }
  return mesh.build()
}

/** A gutter: walls where it is closed, water in the middle. */
const channel = (mesh: Mesher, at: Vec, open: Dir[], tone: number) => {
  const [x, y, z] = at
  const w = 0.18
  mesh.box([x - 0.5, y - 0.5, z - 0.5], [x + 0.5, y + 0.12, z + 0.5], tone, {
    '+y': 'none',
    '+x': 'trim',
    '+z': 'trim',
  })
  const alongX = open.includes('+x') || open.includes('-x')
  const alongZ = open.includes('+z') || open.includes('-z')
  const wall = (min: Vec, max: Vec) => mesh.box(min, max, tone)
  if (!open.includes('+x'))
    wall([x + 0.5 - w, y + 0.1, z - 0.5], [x + 0.5, y + 0.5, z + 0.5])
  if (!open.includes('-x'))
    wall([x - 0.5, y + 0.1, z - 0.5], [x - 0.5 + w, y + 0.5, z + 0.5])
  if (!open.includes('+z'))
    wall([x - 0.5, y + 0.1, z + 0.5 - w], [x + 0.5, y + 0.5, z + 0.5])
  if (!open.includes('-z'))
    wall([x - 0.5, y + 0.1, z - 0.5], [x + 0.5, y + 0.5, z - 0.5 + w])
  if (alongX && alongZ) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = x + sx * (0.5 - w / 2)
        const cz = z + sz * (0.5 - w / 2)
        wall(
          [cx - w / 2, y + 0.1, cz - w / 2],
          [cx + w / 2, y + 0.5, cz + w / 2],
        )
      }
    }
  }
  mesh.quad(
    '+y',
    [x - 0.5, y - 0.4, z - 0.5],
    [x + 0.5, y + 0.3, z + 0.5],
    5,
    'water',
  )
}

/** A mill wheel. Its axis is x. */
export const wheelGeometry = () => {
  const mesh = new Mesher()
  const ring = (x: number) =>
    mesh.solid(
      new THREE.TorusGeometry(0.78, 0.06, 10, 40),
      place([x, 0, 0], 1, [0, Math.PI / 2, 0]),
      3,
    )
  ring(-0.24)
  ring(0.24)
  mesh.solid(
    new THREE.CylinderGeometry(0.12, 0.12, 0.8, 20),
    place([0, 0, 0], 1, [0, 0, Math.PI / 2]),
    3,
  )
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2
    mesh.solid(
      new THREE.BoxGeometry(0.56, 0.3, 0.05),
      place([0, Math.cos(angle) * 0.82, Math.sin(angle) * 0.82], 1, [
        angle,
        0,
        0,
      ]),
      // Not the colour of the parts that a player can move.
      i % 2 ? 1 : 0,
    )
    if (i % 2) continue
    mesh.solid(
      new THREE.BoxGeometry(0.06, 0.78, 0.06),
      place([0.24, Math.cos(angle) * 0.4, Math.sin(angle) * 0.4], 1, [
        angle,
        0,
        0,
      ]),
      3,
    )
  }
  return mesh.build()
}

const decorate = (mesh: Mesher, item: Decor) => {
  const { at, size = 1, tone } = item
  const [x, y, z] = at
  const seed = hash(at)
  const ball = (p: Vec, r: number, t: number, squash = 1) =>
    mesh.solid(
      new THREE.SphereGeometry(1, 20, 14),
      place(p, [r, r * squash, r]),
      t,
    )
  const tube = (p: Vec, r: number, h: number, t: number, top = r) =>
    mesh.solid(
      new THREE.CylinderGeometry(top, r, h, 20),
      place([p[0], p[1] + h / 2, p[2]]),
      t,
    )
  switch (item.kind) {
    case 'tree': {
      tube(at, 0.06 * size, 0.4 * size, 3)
      const h = size * (0.95 + seed * 0.3)
      ball([x, y + 0.35 * size + h * 0.5, z], h * 0.34, tone ?? 4, 1.55)
      break
    }
    case 'bush':
      ball([x, y + 0.12 * size, z], 0.26 * size, tone ?? 4, 0.85)
      ball([x + 0.2 * size, y + 0.08 * size, z + 0.1], 0.18 * size, tone ?? 4)
      break
    case 'pot':
      tube(at, 0.11 * size, 0.2 * size, tone ?? 2, 0.15 * size)
      ball([x, y + 0.32 * size, z], 0.2 * size, 4)
      break
    case 'mushroom':
      tube(at, 0.05 * size, 0.24 * size, 0)
      ball([x, y + 0.24 * size, z], 0.18 * size, tone ?? 2, 0.7)
      break
    case 'dome': {
      tube(at, 0.46 * size, 0.16 * size, 0)
      mesh.solid(
        new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        place([x, y + 0.16 * size, z], [0.43 * size, 0.52 * size, 0.43 * size]),
        tone ?? 2,
      )
      ball([x, y + 0.73 * size, z], 0.06 * size, 0)
      tube([x, y + 0.76 * size, z], 0.015, 0.22 * size, 0, 0.005)
      break
    }
    case 'spire':
      tube(at, 0.52 * size, 0.1, 0)
      mesh.solid(
        new THREE.ConeGeometry(0.5 * size, 1.5 * size, 28),
        place([x, y + 0.1 + 0.75 * size, z]),
        tone ?? 2,
      )
      ball([x, y + 0.1 + 1.52 * size, z], 0.06, 0)
      break
    case 'gable': {
      const along = item.dir === '+z' || item.dir === '-z'
      const shape = new THREE.CylinderGeometry(
        0.62 * size,
        0.62 * size,
        1.06,
        3,
      )
      mesh.solid(
        shape.toNonIndexed(),
        new THREE.Matrix4()
          .makeTranslation(x, y + 0.3, z)
          .multiply(new THREE.Matrix4().makeRotationY(along ? 0 : Math.PI / 2))
          .multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)),
        tone ?? 2,
      )
      break
    }
    case 'chimney':
      mesh.box(
        [x - 0.12, y, z - 0.12],
        [x + 0.12, y + 0.5 * size, z + 0.12],
        tone ?? 3,
      )
      break
    case 'flag': {
      tube(at, 0.022, 1.1 * size, 3)
      const flag = new THREE.PlaneGeometry(0.5 * size, 0.28 * size, 4, 1)
      for (const turn of [Math.PI / 4, Math.PI * 1.25]) {
        mesh.solid(
          flag.clone(),
          place([x + 0.18 * size, y + 0.92 * size, z - 0.18 * size], 1, [
            0,
            turn,
            0,
          ]),
          tone ?? 2,
        )
      }
      break
    }
    case 'rail': {
      // Posts and a bar along the side `dir` of the tile.
      const out = DIRS[item.dir!]
      const side: Vec = [out[2], 0, out[0]]
      const base = add(at, out, 0.43)
      for (const k of [-0.5, 0, 0.5]) {
        tube(add(base, side, k), 0.03, 0.3, tone ?? 0)
      }
      const a = add(base, side, -0.53)
      const b = add(base, side, 0.53)
      mesh.box(
        [
          Math.min(a[0], b[0]) - 0.035 * Math.abs(out[0]),
          y + 0.28,
          Math.min(a[2], b[2]) - 0.035 * Math.abs(out[2]),
        ],
        [
          Math.max(a[0], b[0]) + 0.035 * Math.abs(out[0]),
          y + 0.35,
          Math.max(a[2], b[2]) + 0.035 * Math.abs(out[2]),
        ],
        tone ?? 0,
      )
      break
    }
    case 'crank': {
      // A big wheel with knobs: "take me and turn me".
      const spin =
        item.dir === '+x'
          ? ([0, 0, -Math.PI / 2] as const)
          : item.dir === '+z'
            ? ([Math.PI / 2, 0, 0] as const)
            : ([0, 0, 0] as const)
      const whole = place(at, size, spin)
      const inner = (p: Vec, s: Vec | number = 1, r?: Vec) =>
        whole.clone().multiply(place(p, s, r))
      mesh.solid(
        new THREE.CylinderGeometry(0.17, 0.2, 0.3, 24),
        inner([0, 0.1, 0]),
        0,
      )
      mesh.solid(
        new THREE.TorusGeometry(0.5, 0.075, 12, 40),
        inner([0, 0.16, 0], 1, [Math.PI / 2, 0, 0]),
        2,
      )
      for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2 + Math.PI / 4
        const c = Math.cos(angle)
        const s = Math.sin(angle)
        mesh.solid(
          new THREE.CylinderGeometry(0.045, 0.045, 0.5, 10),
          inner([c * 0.25, 0.16, s * 0.25], 1, [0, -angle, Math.PI / 2]),
          0,
        )
        mesh.solid(
          new THREE.SphereGeometry(0.125, 18, 14),
          inner([c * 0.52, 0.18, s * 0.52]),
          2,
        )
      }
      mesh.solid(new THREE.SphereGeometry(0.13, 18, 14), inner([0, 0.26, 0]), 2)
      break
    }
    case 'knob': {
      // Two arrows on a disc: "pull me".
      const out = DIRS[item.dir ?? '+x']
      const spin =
        out[0] !== 0
          ? ([0, 0, -Math.PI / 2] as const)
          : ([Math.PI / 2, 0, 0] as const)
      const whole = place(at, size, spin)
      mesh.solid(
        new THREE.CylinderGeometry(0.3, 0.34, 0.16, 28),
        whole.clone().multiply(place([0, 0.06, 0])),
        0,
      )
      for (const k of [-1, 1]) {
        const p: Vec = out[0] !== 0 ? [k * 0.12, 0.15, 0] : [0, 0.15, k * 0.12]
        const r: Vec =
          out[0] !== 0 ? [0, 0, (-k * Math.PI) / 2] : [(k * Math.PI) / 2, 0, 0]
        mesh.solid(
          new THREE.ConeGeometry(0.1, 0.13, 4),
          whole.clone().multiply(place(p, [1, 1, 1], r)),
          2,
        )
      }
      break
    }
    case 'arch': {
      // An open gate across the way `dir`.
      const across = item.dir === '+x' || item.dir === '-x'
      const ring = new THREE.TorusGeometry(0.44, 0.075, 10, 24, Math.PI)
      mesh.solid(
        ring,
        place([x, y + 1.05, z], 1, [0, across ? Math.PI / 2 : 0, 0]),
        tone ?? 2,
      )
      for (const k of [-0.44, 0.44]) {
        tube(across ? [x, y, z + k] : [x + k, y, z], 0.075, 1.06, tone ?? 2)
      }
      break
    }
    case 'cat': {
      // Asleep in the middle of the stairs. Nobody wakes a cat.
      const fur = tone ?? 7
      mesh.solid(
        new THREE.SphereGeometry(1, 24, 16),
        place([x, y + 0.14, z], [0.34, 0.19, 0.27]),
        fur,
      )
      ball([x - 0.02, y + 0.17, z + 0.24], 0.15, fur, 0.85)
      for (const k of [-1, 1]) {
        mesh.solid(
          new THREE.ConeGeometry(0.055, 0.1, 4),
          place([x - 0.02 + k * 0.09, y + 0.3, z + 0.24], 1, [0, 0, -k * 0.25]),
          fur,
        )
      }
      mesh.solid(
        new THREE.TorusGeometry(0.29, 0.05, 10, 24, 3.6),
        place([x, y + 0.06, z], [1, 1, 0.8], [Math.PI / 2, 0, 0.4]),
        0,
      )
      break
    }
    case 'fall':
      // One piece for each cube behind it, so both fold in the same way.
      for (let i = 0; i < size; i++) {
        mesh.quad(
          '+z',
          [x - 0.32, y + i, z],
          [x + 0.32, y + i + 1, z + 0.03],
          5,
          'fall',
        )
      }
      break
    case 'disc':
      mesh.solid(
        new THREE.CylinderGeometry(size, size, 0.35, 96),
        place([x, y - 0.18, z]),
        0,
      )
      mesh.solid(
        new THREE.CylinderGeometry(size + 0.16, size + 0.1, 0.5, 96),
        place([x, y - 0.6, z]),
        2,
      )
      for (let i = 0; i < 24; i++) {
        const angle = (i / 24) * Math.PI * 2
        mesh.solid(
          new THREE.SphereGeometry(0.13, 14, 10),
          place([
            x + Math.sin(angle) * (size + 0.13),
            y - 0.6,
            z + Math.cos(angle) * (size + 0.13),
          ]),
          0,
        )
      }
      mesh.solid(
        new THREE.CylinderGeometry(size * 0.62, size * 0.3, 7, 64),
        place([x, y - 4.3, z]),
        1,
      )
      break
    case 'root':
      // The lower end of something that floats.
      mesh.solid(
        new THREE.ConeGeometry(Math.SQRT1_2, 1.3 * size, 4).rotateY(
          Math.PI / 4,
        ),
        place([x, y - 0.65 * size, z], 1, [Math.PI, 0, 0]),
        tone ?? 1,
      )
      break
    case 'bolt':
      mesh.solid(
        new THREE.SphereGeometry(0.17, 18, 12),
        place([x, y, z], [1, 1, 0.55]),
        0,
      )
      break
    case 'lantern':
    case 'wheel':
      break
  }
}
