import * as THREE from 'three'

import { unfold } from './clock.ts'
import { gardenColour } from './look.ts'
import { mix, Pen } from './shapes.ts'

const { PI, sin } = Math
/** From the middle to the outside: count, length, width, lean when open. */
const RINGS = [
  { count: 6, long: 0.5, wide: 0.2, lean: 0.62, colour: '#ffc02e' },
  { count: 8, long: 0.7, wide: 0.27, lean: 1.0, colour: '#ff7a3d' },
  { count: 9, long: 0.86, wide: 0.33, lean: 1.32, colour: '#f5406f' },
] as const
const HIGH = 1.25

/** The flower that the garden waits for. */
export class Bloom {
  readonly root = new THREE.Group()
  private readonly head = new THREE.Group()
  private readonly petals: {
    object: THREE.Object3D
    lean: number
    ring: number
    delay: number
  }[] = []
  private readonly sepals: THREE.Object3D[] = []

  /** `lean` moves the head away from Wink, so no petal touches the can. */
  constructor(
    materials: Record<string, THREE.Material>,
    [x, z]: readonly [number, number],
    mega = false,
  ) {
    const pen = new Pen()
    pen.alive = 0.25
    pen.rod(
      0.25,
      0.35,
      0.34,
      (k) => mix('#b4583a', '#e8966a', k),
      { p: [0, 0.17, 0] },
      'matte',
      24,
    )
    pen.ring(0.345, 0.055, '#f0a67c', { p: [0, 0.35, 0] })
    pen.rod(0.3, 0.3, 0.02, '#6b4238', { p: [0, 0.36, 0] }, 'matte', 20)
    pen.alive = 0.7
    pen.tube(
      [
        [0, 0.3, 0],
        [0.07 + x * 0.35, 0.75, 0.03 + z * 0.35],
        [x, HIGH, z],
      ],
      0.058,
      (k) => mix('#3a8a4a', '#86c95c', k),
      'matte',
      12,
      8,
    )
    for (const [y, a] of [
      [0.5, 0.7],
      [0.66, 3.6],
    ])
      pen.petal(
        0.62,
        0.24,
        0.9,
        (k) => mix('#3f944e', '#a0dc62', k),
        {
          p: [0, y, 0],
          r: [0.75, a, 0],
        },
        'leaf',
      )
    this.root.add(pen.build(materials))

    RINGS.forEach(({ count, long, wide, lean, colour }, ring) => {
      // The outside ring of the last flower wears the colours of all gardens.
      const crown = mega && ring === RINGS.length - 1
      const petals = crown ? 11 : count
      const shape = (tint: string) => {
        const petal = new Pen()
        petal.alive = 0.55
        petal.petal(crown ? 1.05 : long, wide, 0.4, (k) =>
          mix(mix(tint, '#b81848', 0.4), mix(tint, '#ffffff', 0.12), k),
        )
        return petal.build(materials)
      }
      const shared = crown ? null : shape(colour)
      for (let i = 0; i < petals; i++) {
        const turn = new THREE.Group()
        turn.rotation.y = ((i + ring * 0.4) / petals) * PI * 2
        const object = shared?.clone() ?? shape(gardenColour(i))
        object.position.z = 0.05 + ring * 0.015
        turn.add(object)
        this.head.add(turn)
        // A wave runs around the crown. Each inner ring follows the last.
        const delay = (RINGS.length - 1 - ring) * 0.24 + (i / petals) * 0.52
        this.petals.push({ object, lean, ring, delay })
      }
    })
    const green = new Pen()
    green.alive = 0.8
    green.petal(
      0.42,
      0.17,
      -0.7,
      (k) => mix('#3f944e', '#9ad860', k),
      {},
      'leaf',
    )
    const sepal = green.build(materials)
    for (let i = 0; i < 5; i++) {
      const turn = new THREE.Group()
      turn.rotation.y = (i / 5) * PI * 2 + 0.3
      const object = i ? sepal.clone() : sepal
      object.position.z = 0.09
      turn.add(object)
      this.head.add(turn)
      this.sepals.push(object)
    }
    const heart = new Pen()
    heart.ball(
      0.17,
      (k) => mix('#f08a2a', '#ffe06a', k),
      { p: [0, 0.07, 0], s: [1, 0.75, 1] },
      'gloss',
    )
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4
      const r = 0.035 * Math.sqrt(i)
      heart.ball(
        0.022,
        '#fff3b0',
        { p: [Math.cos(a) * r, 0.2 - r * r * 1.6, sin(a) * r] },
        'glow',
        6,
      )
    }
    this.head.add(heart.build(materials))
    this.head.position.set(x, HIGH, z)
    this.root.add(this.head)
    this.pose(0, 0, 0)
  }

  /**
   * `call` moves the closed bud. `open` can go a little over 1. Open, it looks
   * to the player. For the last flower, `wave` counts seconds since the first
   * drop reached the pot. Negative times keep every petal closed.
   */
  pose(open: number, time: number, yaw: number, call = 0, wave?: number) {
    const breath = sin(time * 1.6) * 0.03 * (1 - Math.min(1, open))
    for (const { object, lean, ring, delay } of this.petals) {
      const spread = wave === undefined ? open : unfold(wave, delay, 0.62)
      object.rotation.x =
        -0.16 - ring * 0.05 + breath + spread * (lean + 0.22 + ring * 0.05)
      object.scale.setScalar(0.78 + 0.3 * spread)
    }
    for (const sepal of this.sepals) sepal.rotation.x = 0.2 + open * 1.3
    const tilt = Math.min(1, Math.max(0, open)) * 0.72
    this.head.quaternion
      .setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
      .multiply(
        new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(1, 0, 0),
          tilt,
        ),
      )
    this.head.rotation.z += sin(time * 1.3) * 0.03
    // It calls Wink: two short shakes, and a pause.
    const beat = Math.max(0, sin(time * 2.4)) ** 3
    this.head.rotation.z += sin(time * 19) * 0.16 * call * beat
    this.head.scale.setScalar(1 + 0.14 * call * beat)
  }
}
