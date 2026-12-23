import * as THREE from 'three'

import { blockMaterial } from './shader.ts'
import { Mesher, place } from './mesh.ts'

const CREAM = 8
const TEAL = 9
const RED = 10
const VISOR = 11
const EYE = 12
const METAL = 13
const BULB = 14

/**
 * Draws the robot where a wall hides it. The stencil keeps the parts of the
 * body from adding up, so it is one flat shape.
 */
const ghost = new THREE.MeshBasicMaterial({
  color: '#fff3d6',
  transparent: true,
  opacity: 0.42,
  depthFunc: THREE.GreaterDepth,
  depthWrite: false,
  stencilWrite: true,
  stencilRef: 1,
  stencilFunc: THREE.NotEqualStencilFunc,
  stencilZPass: THREE.ReplaceStencilOp,
})

const mesh = (material: THREE.Material, make: (m: Mesher) => void) => {
  const mesher = new Mesher()
  make(mesher)
  const result = new THREE.Mesh(mesher.build(), material)
  const hidden = new THREE.Mesh(result.geometry, ghost)
  result.renderOrder = 6
  hidden.renderOrder = 3
  result.frustumCulled = hidden.frustumCulled = false
  result.add(hidden)
  return result
}

/** Rounded box: a sphere pushed out to a cube. */
const pebble = (power: number) => {
  const geometry = new THREE.SphereGeometry(1, 36, 28)
  const p = geometry.getAttribute('position')
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const n =
      (Math.abs(v.x) ** power +
        Math.abs(v.y) ** power +
        Math.abs(v.z) ** power) **
      (1 / power)
    v.divideScalar(n)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  geometry.computeVertexNormals()
  return geometry
}

/**
 * Pim, a lamplighter. Looks along +z and stands on the origin. About 1.25 cubes
 * tall, with magnets for feet and a key in the back.
 */
export class Robot {
  readonly root = new THREE.Group()
  private readonly body = new THREE.Group()
  private readonly head = new THREE.Group()
  private readonly key: THREE.Mesh
  private readonly eyes: THREE.Mesh
  private readonly bulb: THREE.Mesh
  private readonly legs: THREE.Object3D[] = []
  private readonly arms: THREE.Object3D[] = []
  private readonly shadow: THREE.Mesh
  readonly material = blockMaterial()

  private time = 0
  private stride = 0
  private speed = 0
  private blink = 2
  private look = 0
  private lookTo = 0
  private lookIn = 3
  private joyLeft = 0
  private noLeft = 0
  private waveLeft = 0

  constructor() {
    const m = this.material
    const { root, body, head } = this
    root.add(body)

    body.add(
      mesh(m, (b) => {
        b.solid(pebble(3), place([0, 0.42, 0], [0.235, 0.24, 0.2]), CREAM)
        b.solid(
          new THREE.CylinderGeometry(0.236, 0.236, 0.07, 32),
          place([0, 0.33, 0], [1, 1, 0.86]),
          TEAL,
        )
        // The dial on the chest.
        b.solid(
          new THREE.CylinderGeometry(0.075, 0.075, 0.04, 24),
          place([0, 0.47, 0.19], 1, [Math.PI / 2, 0, 0]),
          TEAL,
        )
        b.solid(
          new THREE.SphereGeometry(0.045, 14, 10),
          place([0, 0.47, 0.205]),
          BULB,
        )
        b.solid(
          new THREE.CylinderGeometry(0.09, 0.09, 0.08, 20),
          place([0, 0.68, 0]),
          METAL,
        )
      }),
    )

    for (const side of [-1, 1]) {
      const leg = new THREE.Group()
      leg.position.set(side * 0.115, 0.24, 0)
      leg.add(
        mesh(m, (b) => {
          b.solid(
            new THREE.CylinderGeometry(0.05, 0.05, 0.16, 14),
            place([0, -0.07, 0]),
            METAL,
          )
          b.solid(
            pebble(4),
            place([0, -0.175, 0.025], [0.09, 0.055, 0.12]),
            RED,
          )
          b.solid(
            pebble(4),
            place([0, -0.22, 0.025], [0.092, 0.022, 0.122]),
            METAL,
          )
        }),
      )
      body.add(leg)
      this.legs.push(leg)

      const arm = new THREE.Group()
      arm.position.set(side * 0.25, 0.52, 0)
      arm.add(
        mesh(m, (b) => {
          b.solid(
            new THREE.SphereGeometry(0.06, 16, 12),
            place([0, 0, 0]),
            TEAL,
          )
          b.solid(
            new THREE.CapsuleGeometry(0.036, 0.14, 6, 12),
            place([side * 0.03, -0.1, 0], 1, [0, 0, side * 0.2]),
            METAL,
          )
          b.solid(
            new THREE.SphereGeometry(0.058, 16, 12),
            place([side * 0.05, -0.2, 0]),
            CREAM,
          )
        }),
      )
      body.add(arm)
      this.arms.push(arm)
    }

    this.key = mesh(m, (b) => {
      b.solid(
        new THREE.CylinderGeometry(0.022, 0.022, 0.14, 10),
        place([0, 0, -0.05], 1, [Math.PI / 2, 0, 0]),
        METAL,
      )
      for (const side of [-1, 1]) {
        b.solid(
          new THREE.TorusGeometry(0.06, 0.024, 10, 20),
          place([side * 0.07, 0, -0.13]),
          RED,
        )
      }
    })
    this.key.position.set(0, 0.46, -0.2)
    body.add(this.key)

    head.position.set(0, 0.7, 0)
    body.add(head)
    head.add(
      mesh(m, (b) => {
        b.solid(pebble(3.2), place([0, 0.22, 0], [0.31, 0.235, 0.265]), CREAM)
        b.solid(
          pebble(3.6),
          place([0, 0.215, 0.07], [0.255, 0.165, 0.215]),
          VISOR,
        )
        for (const side of [-1, 1]) {
          b.solid(
            new THREE.CylinderGeometry(0.095, 0.095, 0.07, 24),
            place([side * 0.32, 0.22, 0], 1, [0, 0, Math.PI / 2]),
            TEAL,
          )
          b.solid(
            new THREE.SphereGeometry(0.045, 14, 10),
            place([side * 0.355, 0.22, 0]),
            METAL,
          )
        }
        b.solid(
          new THREE.CylinderGeometry(0.02, 0.026, 0.14, 10),
          place([0, 0.5, 0]),
          METAL,
        )
        b.solid(
          new THREE.CylinderGeometry(0.07, 0.09, 0.05, 20),
          place([0, 0.46, 0]),
          TEAL,
        )
      }),
    )
    this.eyes = mesh(m, (b) => {
      for (const side of [-1, 1]) {
        b.solid(
          new THREE.SphereGeometry(1, 18, 14),
          place([side * 0.105, 0, 0], [0.052, 0.072, 0.03]),
          EYE,
        )
      }
    })
    this.eyes.position.set(0, 0.225, 0.272)
    head.add(this.eyes)
    this.bulb = mesh(m, (b) =>
      b.solid(new THREE.SphereGeometry(0.075, 20, 16), place([0, 0, 0]), BULB),
    )
    this.bulb.position.set(0, 0.6, 0)
    head.add(this.bulb)

    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.33, 32).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: `varying vec2 v; void main() { v = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `varying vec2 v; void main() { gl_FragColor = vec4(.08, .06, .2, .34 * smoothstep(.5, .25, length(v))); }`,
      }),
    )
    this.shadow.position.y = 0.012
    root.add(this.shadow)
  }

  joy() {
    this.joyLeft = 2.6
  }
  no() {
    if (this.noLeft <= 0) this.noLeft = 0.7
  }
  wave() {
    this.waveLeft = 1.6
  }

  update(dt: number, walking: boolean, climb: number) {
    this.time += dt
    const { time } = this
    this.speed += ((walking ? 1 : 0) - this.speed) * Math.min(1, dt * 14)
    this.stride += dt * 12.5 * this.speed
    const swing = Math.sin(this.stride) * this.speed

    this.legs[0]!.rotation.x = swing * 0.75
    this.legs[1]!.rotation.x = -swing * 0.75
    this.legs[0]!.position.y =
      0.24 + Math.max(0, -Math.cos(this.stride)) * 0.07 * this.speed
    this.legs[1]!.position.y =
      0.24 + Math.max(0, Math.cos(this.stride)) * 0.07 * this.speed
    this.arms[0]!.rotation.x = -swing * 0.6
    this.arms[1]!.rotation.x = swing * 0.6
    this.arms[0]!.rotation.z = -0.12
    this.arms[1]!.rotation.z = 0.12

    const breathe = Math.sin(time * 2.1) * 0.012 * (1 - this.speed)
    let lift = Math.abs(Math.sin(this.stride)) * 0.045 * this.speed
    let squash = breathe
    this.body.rotation.set(0.07 * this.speed + climb * 0.1, 0, swing * 0.035)
    this.head.rotation.set(-climb * 0.12, 0, -swing * 0.03)
    this.key.rotation.z += dt * (0.5 + 5 * this.speed)

    // Looks around while it waits.
    this.lookIn -= dt
    if (this.lookIn < 0) {
      this.lookIn = 1.4 + Math.random() * 3
      this.lookTo = Math.random() < 0.4 ? 0 : (Math.random() - 0.5) * 1.3
    }
    this.look += ((walking ? 0 : this.lookTo) - this.look) * Math.min(1, dt * 7)
    this.head.rotation.y = this.look

    this.blink -= dt
    if (this.blink < -0.14) this.blink = 1.5 + Math.random() * 3.5
    this.eyes.scale.y = this.blink < 0 ? 0.12 : this.joyLeft > 0 ? 0.62 : 1

    if (this.waveLeft > 0) {
      this.waveLeft -= dt
      this.arms[1]!.rotation.z = 2.5 + Math.sin(time * 14) * 0.35
    }
    if (this.noLeft > 0) {
      this.noLeft -= dt
      this.head.rotation.y = Math.sin(this.noLeft * 27) * 0.45
    }
    if (this.joyLeft > 0) {
      this.joyLeft -= dt
      const hop = Math.abs(Math.sin(time * 7.5))
      lift += hop * 0.26
      squash += (hop - 0.4) * 0.1
      this.arms[0]!.rotation.z = -2.6 + Math.sin(time * 15) * 0.3
      this.arms[1]!.rotation.z = 2.6 - Math.sin(time * 15) * 0.3
    }
    this.body.position.y = lift
    this.body.scale.set(1 - squash * 0.5, 1 + squash, 1 - squash * 0.5)
    this.shadow.scale.setScalar(1 - lift * 0.8)
    this.bulb.scale.setScalar(1 + Math.sin(time * 3) * 0.05)
  }
}
