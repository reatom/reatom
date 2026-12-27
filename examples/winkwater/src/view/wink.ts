import * as THREE from 'three'

import { Pen } from './shapes.ts'

const RED = '#f0452f'
const BRASS = '#eeb043'
const DARK = '#4a2f40'
const HIP = 0.34
/** How far a foot goes to the front and to the back. */
const STRIDE = 0.22
/** The spout is at the side, so it never covers the eye. */
export const SPOUT = 0.8
const { PI, sin, cos } = Math

/** Wink looks along +z. The feet are at the origin. */
export class Wink {
  readonly root = new THREE.Group()
  private readonly body = new THREE.Group()
  private readonly lid: THREE.Object3D
  private readonly water: THREE.Object3D
  private readonly pupil: THREE.Object3D
  /** Where the eye looks, from -1 to 1. */
  private readonly gaze = new THREE.Vector2()
  private readonly legs: {
    foot: THREE.Group
    shin: THREE.Group
    side: number
  }[]
  private readonly drops: THREE.Group
  private walk = 0
  private gait = 0
  private reach = STRIDE
  private blinkAt = 2
  private blinkTime = -1
  private shake = 0
  private hop = 0
  private pourTime = -1
  private time = 0

  constructor(materials: Record<string, THREE.Material>) {
    const pen = new Pen()
    const profile = [
      [0, 0],
      [0.3, 0],
      [0.35, 0.03],
      [0.352, 0.16],
      [0.335, 0.19],
      [0.335, 0.25],
      [0.325, 0.28],
      [0.27, 0.68],
      [0.275, 0.7],
    ].map(([x, y]) => new THREE.Vector2(x, y))
    const [red, cream] = [new THREE.Color(RED), new THREE.Color('#ffeccb')]
    pen.add(
      new THREE.LatheGeometry(profile, 28),
      (_, v) => (v.y > 0.165 && v.y < 0.255 ? cream : red),
      {},
      'gloss',
    )
    pen.ring(0.265, 0.034, BRASS, { p: [0, 0.715, 0] }, 'gloss')
    pen.tube(
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 8) * PI
        return [0, 0.36 + 0.29 * cos(a), -0.22 - 0.32 * sin(a)]
      }),
      0.047,
      RED,
      'gloss',
    )
    pen.inside({ r: [0, SPOUT, 0] }, () => {
      pen.tube(
        [
          [0, 0.13, 0.24],
          [0, 0.22, 0.47],
          [0, 0.45, 0.6],
          [0, 0.55, 0.66],
        ],
        0.058,
        RED,
        'gloss',
      )
      pen.rod(
        0.06,
        0.13,
        0.13,
        BRASS,
        { p: [0, 0.6, 0.69], r: [0.6, 0, 0] },
        'gloss',
      )
    })
    // One eye.
    const eye = { p: [0, 0.46, 0.25], r: [PI / 2, 0, 0] }
    const dome = (r: number, n = 24) =>
      new THREE.SphereGeometry(r, n, 8, 0, 7, 0, PI / 2)
    pen.inside(eye, () => {
      pen.rod(0.225, 0.235, 0.16, BRASS, {}, 'gloss', 28)
      pen.add(
        dome(0.2),
        '#fffdf6',
        { p: [0, 0.05, 0], s: [1, 0.55, 1] },
        'gloss',
      )
    })
    this.body.add(pen.build(materials))

    // The pupil is a piece of the same ball as the white, a little larger. It
    // turns around the middle of the ball, so it never sinks in.
    const look = new Pen()
    look.add(
      new THREE.SphereGeometry(0.207, 24, 8, 0, 7, 0, 0.72).rotateX(PI / 2),
      '#22203c',
      {},
      'gloss',
    )
    const spark = (r: number, x: number, y: number, tint: string) =>
      look.ball(
        r,
        tint,
        { p: [x, y, Math.sqrt(0.205 ** 2 - x * x - y * y)] },
        'glow',
        9,
      )
    spark(0.036, -0.045, 0.055, '#ffffff')
    spark(0.017, 0.055, -0.045, '#bdbdf0')
    this.pupil = look.build(materials)
    const ball = new THREE.Group()
    ball.position.set(0, 0.46, 0.3)
    ball.scale.z = 0.55
    ball.add(this.pupil)
    this.body.add(ball)

    const basin = new Pen()
    basin.add(
      new THREE.CircleGeometry(0.245, 24).rotateX(-PI / 2),
      '#58ccee',
      {},
      'glow',
    )
    this.water = basin.build(materials)
    this.water.position.y = 0.7
    const lid = new Pen()
    lid.add(
      dome(0.215),
      RED,
      { p: [0, 0, 0.05], r: [PI / 2, 0, 0], s: [1, 0.62, 1] },
      'gloss',
    )
    this.lid = lid.build(materials)
    this.lid.position.set(0, 0.46, 0.25)
    this.body.add(this.water, this.lid)
    this.body.position.y = HIP - 0.04

    this.legs = [-1, 1].map((side) => {
      const [a, b] = [new Pen(), new Pen()]
      a.ball(0.15, DARK, { p: [0, 0.07, 0.05], s: [0.85, 0.55, 1.15] }, 'gloss')
      b.rod(0.05, 0.05, 1, DARK, { p: [0, 0.5, 0] })
      const [foot, shin] = [a.build(materials), b.build(materials)]
      this.root.add(foot, shin)
      return { foot, shin, side }
    })
    this.drops = new THREE.Group()
    for (let i = 0; i < 26; i++) {
      const drop = new Pen()
      drop.ball(
        0.062,
        i % 4 ? '#4cc3f0' : '#c9f3ff',
        { s: [1, 1.5, 1] },
        'glow',
        7,
      )
      this.drops.add(drop.build(materials))
    }
    this.drops.rotation.y = SPOUT
    this.root.add(this.body, this.drops)
    // Behind an island a soft shape shows where Wink is. Each point of the
    // screen gets it only once, so it stays flat.
    const ghost = new THREE.MeshBasicMaterial({
      color: '#ff5a40',
      transparent: true,
      opacity: 0.42,
      depthFunc: THREE.GreaterDepth,
      depthWrite: false,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.NotEqualStencilFunc,
      stencilZPass: THREE.ReplaceStencilOp,
    })
    const own = new Map<THREE.Material, THREE.Material>()
    const meshes: THREE.Mesh[] = []
    this.root.traverse((o) => {
      o.receiveShadow = false
      if (o instanceof THREE.Mesh && !this.drops.getObjectById(o.id))
        meshes.push(o)
    })
    for (const mesh of meshes) {
      const shape = new THREE.Mesh(mesh.geometry, ghost)
      shape.renderOrder = 2
      mesh.add(shape)
      // Wink comes after the ghost, so the ghost never lies on Wink.
      const material = mesh.material as THREE.Material
      let mine = own.get(material)
      if (!mine) {
        mine = material.clone()
        mine.onBeforeCompile = material.onBeforeCompile
        mine.customProgramCacheKey = material.customProgramCacheKey
        mine.transparent = true
        own.set(material, mine)
      }
      mesh.material = mine
      mesh.renderOrder = 3
    }
  }

  /** Only the turning gardens have a can with a limited supply. */
  setDrops(count: number) {
    this.water.visible = count > 0
    this.water.position.y = count === 1 ? 0.59 : 0.7
  }

  /** A foot touches the ground, from 0 to 1. */
  onStep?: (force: number) => void

  /** The eye closes for a moment, like a camera. */
  blink() {
    this.blinkTime = 0
  }
  no() {
    this.shake = 1
  }
  joy(high = 1) {
    this.hop = high
  }
  /** A new garden: nothing of the last one goes on. */
  reset() {
    this.pourTime = this.blinkTime = -1
    this.hop = this.shake = this.gait = 0
  }
  pour() {
    this.pourTime = 0
  }

  /** The eye looks into this direction, as far as it can. */
  lookTo(way: THREE.Vector3, dt: number) {
    const turn = this.root.getWorldQuaternion(new THREE.Quaternion()).invert()
    const d = way.clone().normalize().applyQuaternion(turn)
    const flat = Math.hypot(d.x, d.z) || 1
    const to = new THREE.Vector2(
      d.z > -0.3 ? (d.x / flat) * 1.3 : Math.sign(d.x),
      d.y * 1.2,
    )
    if (to.length() > 1) to.normalize()
    this.gaze.lerp(to, Math.min(1, dt * 9))
  }

  /**
   * `speed` is tiles in a second. A foot on the ground goes back exactly as
   * fast as Wink goes forward, so it does not slide.
   */
  update(
    dt: number,
    speed: number,
    isStepping = false,
    tread?: (z: number) => number,
  ) {
    const before = Math.floor(this.walk)
    this.time += dt
    const goes = speed > 0 || isStepping
    // The first and the last step are short.
    this.gait += (Number(goes) - this.gait) * Math.min(1, dt * 26)
    if (speed > 0) this.reach = STRIDE
    else if (isStepping) this.reach = 0.05
    const cadence = speed > 0 ? speed / (2 * STRIDE * this.root.scale.x) : 3.4
    if (goes || this.gait > 0.05) this.walk += dt * cadence
    // A foot comes down at each whole number.
    const landed = Math.floor(this.walk) > before && this.gait > 0.2
    if (landed) this.onStep?.(this.gait * (speed > 0 ? 0.8 : 0.4))
    const phase = this.walk * PI
    this.legs.forEach(({ foot, shin, side }) => {
      // From 0 to 1 on the ground, from 1 to 2 in the air.
      const t = (this.walk + (side > 0 ? 1 : 0)) % 2
      const isDown = t < 1
      const far = this.reach * this.gait
      const z = isDown ? far * (1 - 2 * t) : -far * cos((t - 1) * PI)
      const lift = isDown ? 0 : sin((t - 1) * PI) * 0.12 * this.gait
      const y = lift + (tread?.(z) ?? 0)
      foot.position.set(side * 0.15, y, z)
      foot.rotation.x = -lift * 1.6
      const hip = this.body.position.y + 0.05
      shin.position.set(side * 0.15, y + 0.06, z)
      shin.scale.y = Math.hypot(hip - y - 0.06, z)
      shin.rotation.x = -Math.atan2(z, hip - y - 0.06)
    })
    this.shake = Math.max(0, this.shake - dt * 1.8)
    this.hop = Math.max(0, this.hop - dt * 0.7)
    const jump =
      Math.abs(sin(this.hop * PI * 3)) * 0.32 * Math.min(1, this.hop * 3)
    this.root.children.forEach((c) => {
      if (c === this.body) return
      if (c !== this.drops) c.position.y += jump
    })
    let tilt = 0
    if (this.pourTime >= 0) {
      this.pourTime += dt
      const t = this.pourTime / 1.2
      tilt = Math.min(1, t * 4) * Math.min(1, Math.max(0, (1 - t) * 4)) * 0.6
      if (t >= 1) this.pourTime = -1
    }
    const breath = sin(this.time * 2.1) * 0.008
    this.body.position.y =
      HIP - 0.04 + breath + jump + Math.abs(sin(phase)) * 0.035 * this.gait
    this.body.rotation.set(
      tilt * cos(SPOUT),
      sin(this.shake * PI * 5) * 0.35 * this.shake,
      sin(phase) * 0.06 * this.gait - tilt * sin(SPOUT),
    )
    this.water.rotation.set(-tilt * 0.6, 0, -sin(phase) * 0.12 * this.gait)
    // A stream in an arc, from the spout to the ground.
    this.drops.children.forEach((drop, i) => {
      const age = this.pourTime - 0.26 - i * 0.018
      const t = age > 0 ? (age % 0.47) / 0.47 : -1
      drop.visible = t >= 0 && this.pourTime - t * 0.47 < 1.0
      drop.position.set(
        sin(i * 9) * 0.05 * (0.4 + t),
        0.8 + t * 0.12 - t * t * 0.86,
        0.8 + t * 0.4,
      )
      drop.scale.setScalar(0.7 + 0.5 * t)
    })

    const { x, y } = this.gaze
    this.pupil.rotation.set(-y * 0.34, x * 0.42, 0)
    if (this.blinkTime < 0 && this.time > this.blinkAt) this.blink()
    let closed = 0
    if (this.blinkTime >= 0) {
      this.blinkTime += dt
      closed = Math.max(0, 1 - Math.abs(this.blinkTime / 0.11 - 1))
      if (this.blinkTime > 0.22) {
        this.blinkTime = -1
        this.blinkAt = this.time + 2.5 + ((this.time * 7.3) % 3)
      }
    }
    // The lid comes down from behind the brass.
    this.lid.scale.set(1, Math.max(0.02, closed), 1)
    this.lid.position.y = 0.46 + 0.2 * (1 - closed)
    this.lid.visible = closed > 0.05

    // A turn in place can make a sound but leaves no trail.
    if (landed && speed > 0 && !this.hop) {
      const { foot } = this.legs[Math.floor(this.walk) % 2]
      return foot.position
        .clone()
        .add(new THREE.Vector3(0, 0, 0.05))
        .multiply(this.root.scale)
        .applyQuaternion(this.root.quaternion)
    }
  }
}
