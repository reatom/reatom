import * as T from 'three'
import type { Point } from '../logic/board'
import type { Tone } from '../palettes'
import { addMesh, brush, dispose, matrix, paint } from './mesh'
import { flat } from './color'
import { addBloom, GREEN } from './plant'

const RED: Tone = ['#ff7d5f', '#f0563c', '#b92c22']
const CREAM: Tone = ['#fff4de', '#ffe9c7', '#d9b98f']
const BRASS: Tone = ['#f3bb55', '#e2a33c', '#a86c22']
const DARK: Tone = ['#5a3d4b', '#3a2430', '#22141c']

const HIP = 0.34
const WAIST = 0.28
const EYE: Point = [0.29, 0.8, 0]
const LID_RADIUS = 0.205
const LID_STEPS = 24
/** The flower stands high above the one in the pot. */
const FLOWER_HEAD = 1.07

type Foot = { x: number; y: number }

export interface Pose {
  at: Point
  /** 0 faces +X. */
  yaw: number
  /** 0 stands, 1 walks. */
  gait: number
  /** Place of each sole, forward and up from the root. */
  feet: readonly [Foot, Foot]
  /** The body moves up and leans to a side. The root stays on its line. */
  bob: number
  roll: number
  /** 1 on a stair up, -1 on a stair down. */
  slope: number
  /** Radians. A positive value leans toward the front. */
  tilt: number
  /** Turn of the body on its feet. */
  twist: number
  hop: number
  breath: number
  /** 0 is open, 1 is closed. */
  lid: number
  /** Where the pupil looks, on screen. */
  gaze: readonly [number, number]
  /** Scale of the eye ring. */
  surprise: number
  /** Size of the flower on the head. */
  flower: number
  sway: number
  size: number
}

export const REST: Pose = {
  at: [0, 0, 0],
  yaw: 0,
  gait: 0,
  feet: [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ],
  bob: 0,
  roll: 0,
  slope: 0,
  tilt: 0,
  twist: 0,
  hop: 0,
  breath: 0,
  lid: 0,
  gaze: [0, 0],
  surprise: 1,
  flower: 0,
  sway: 0,
  size: 1,
}

/** Wink. Origin is the sole centre, forward is local +X. */
export function buildRobot(facing: T.Quaternion) {
  const root = new T.Group()

  const shade = brush()
  shade.disc([0, 0.005, 0], 0.33, '#1b1024')
  const shadow = addMesh(root, shade, paint({ opacity: 0.28 }))

  const legs = [-1, 1].map((side) => {
    const foot = brush()
    foot.cylinder([0.04, 0, 0], 0.14, 0.1, 0.12, DARK, 20)
    const shin = brush()
    shin.cylinder([0, 0, 0], 0.05, 0.05, 1, DARK, 12)
    return {
      side,
      foot: addMesh(root, foot),
      shin: addMesh(root, shin),
    }
  })

  const body = new T.Group()
  root.add(body)
  const hull = brush()
  const y = (value: number) => value - WAIST
  hull.cylinder([0, y(0.28), 0], 0.35, 0.325, 0.18, RED, 40)
  hull.cylinder([0, y(0.46), 0], 0.33, 0.32, 0.08, CREAM, 40)
  hull.cylinder([0, y(0.54), 0], 0.315, 0.265, 0.44, RED, 40)
  // The rim is hollow, so that the water can tilt in it.
  hull.add(
    new T.LatheGeometry(
      [
        [0.29, 0.98],
        [0.29, 1.04],
        [0.225, 1.04],
        [0.225, 0.98],
      ].map(([r, h]) => new T.Vector2(r, y(h))),
      40,
    ),
    BRASS,
  )
  const curve: Point[] = Array.from({ length: 9 }, (_, i) => {
    const angle = (i / 8) * Math.PI
    return [-0.2 - 0.33 * Math.sin(angle), y(0.68 + 0.3 * Math.cos(angle)), 0]
  })
  hull.tube(curve, 0.052, RED)
  hull.tube(
    [
      [0.24, y(0.41), 0],
      [0.5, y(0.55), 0],
      [0.66, y(0.8), 0],
    ],
    0.06,
    ['#ff7358', '#e8432e', '#b92c22'],
  )
  const tip: Point = [0.69, y(0.84), 0]
  hull.ball(tip, 0.12, ['#f8c661', '#e2a33c', '#a86c22'])
  addMesh(body, hull)

  const basin = brush()
  basin.disc([0, 0, 0], 0.22, '#3f9fc4')
  basin.disc([0.015, 0.002, -0.015], 0.2, '#5cc6e8')
  basin.disc([-0.05, 0.004, -0.07], 0.045, '#d9f4ff')
  const water = addMesh(body, basin)
  water.position.y = y(1.012)

  const eye = new T.Group()
  eye.position.set(EYE[0], y(EYE[1]), 0)
  body.add(eye)
  const forward = (x: number): T.Matrix4 =>
    matrix([x, 0, 0], { rotate: [0, Math.PI / 2, 0] })
  const socket = brush()
  // The barrel starts inside the hull, so no gap is visible from the side.
  socket.add(
    new T.CylinderGeometry(0.235, 0.235, 0.17, 36),
    BRASS,
    matrix([-0.055, 0, 0], { rotate: [0, 0, -Math.PI / 2] }),
  )
  socket.add(new T.CircleGeometry(0.193, 36), flat('#fffaf0'), forward(0.036))
  addMesh(eye, socket)
  const iris = brush()
  iris.add(new T.CircleGeometry(0.115, 30), flat('#23233f'), forward(0.04))
  iris.add(
    new T.CircleGeometry(0.045, 20),
    flat('#ffffff'),
    matrix([0.044, 0.055, 0.045], { rotate: [0, Math.PI / 2, 0] }),
  )
  iris.add(
    new T.CircleGeometry(0.02, 14),
    flat('#8c8cb8'),
    matrix([0.044, -0.05, -0.045], { rotate: [0, Math.PI / 2, 0] }),
  )
  const pupil = addMesh(eye, iris)

  // The lid is the part of the eye circle above a line that moves down.
  const lidBrush = brush()
  for (let i = 0; i < LID_STEPS; i++)
    lidBrush.quad(
      [
        [0.05, 0, 0],
        [0.05, 0, 0],
        [0.05, 0, 0],
        [0.05, 0, 0],
      ],
      flat('#f0563c'),
    )
  const lid = addMesh(eye, lidBrush)
  const lidPoints = lid.geometry.getAttribute('position') as T.BufferAttribute
  function closeLid(amount: number) {
    lid.visible = amount > 0.01
    if (!lid.visible) return
    const edge = LID_RADIUS * (1 - 2 * Math.min(1, amount))
    const point = (index: number, i: number, upper: boolean) => {
      const height = edge + ((LID_RADIUS - edge) * i) / LID_STEPS
      const half = Math.sqrt(Math.max(0, LID_RADIUS ** 2 - height ** 2))
      lidPoints.setXYZ(index, 0.05, height, upper ? half : -half)
    }
    for (let i = 0; i < LID_STEPS; i++) {
      // Two triangles between two heights, front side toward +X.
      const at = i * 6
      point(at, i, true)
      point(at + 1, i, false)
      point(at + 2, i + 1, false)
      point(at + 3, i, true)
      point(at + 4, i + 1, false)
      point(at + 5, i + 1, true)
    }
    lidPoints.needsUpdate = true
  }

  const plant = new T.Group()
  plant.position.y = y(1.03)
  body.add(plant)
  const stem = brush()
  stem.tube(
    [
      [0, 0, 0],
      [0.03, 0.4, 0.03],
      [0, FLOWER_HEAD, 0],
    ],
    0.04,
    GREEN,
  )
  addMesh(plant, stem)
  const bloom = brush()
  addBloom(bloom, 8, '#ff7fae', 0.5, '#ffe27a')
  const flower = addMesh(plant, bloom)
  flower.position.y = FLOWER_HEAD

  const turn = new T.Quaternion()
  return {
    root,
    /** World position of the nozzle. */
    nozzle: () => body.localToWorld(new T.Vector3(...tip)),
    pose(p: Pose) {
      root.position.set(...p.at)
      root.position.y += p.hop
      root.rotation.y = p.yaw
      root.scale.setScalar(p.size)
      shadow.position.y = -p.hop / p.size
      shadow.scale.setScalar(1 - p.hop)
      // The shadow lies on the ground, also on the slope of a stair.
      shadow.rotation.z = (p.slope * Math.PI) / 4
      legs.forEach(({ side, foot, shin }, i) => {
        const { x, y } = p.feet[i]
        foot.position.set(x, y, side * 0.15)
        foot.rotation.z = Math.max(0, y) * 2 * p.gait * (1 - Math.abs(p.slope))
        // The shin joins the foot to the hip.
        const [dx, dy] = [-x, HIP + p.bob - y - 0.06]
        shin.position.set(x, y + 0.06, side * 0.15)
        shin.rotation.z = -Math.atan2(dx, dy)
        shin.scale.y = Math.hypot(dx, dy)
      })
      body.position.y = WAIST + p.bob
      body.rotation.set(p.roll, p.twist, -p.tilt)
      body.scale.set(
        1 - p.breath * 0.006,
        1 + p.breath * 0.015,
        1 - p.breath * 0.006,
      )
      water.rotation.set(-p.roll * 1.6, 0, p.tilt * 0.8)
      eye.scale.set(1, p.surprise, p.surprise)
      closeLid(p.lid)

      // Turn the screen direction into the plane of the eye.
      const side = Math.cos(p.yaw + p.twist)
      const across = Math.sin(p.yaw + p.twist)
      const [u, v] = p.gaze
      const z = u / (across - side || 1) / Math.SQRT1_2
      const length = Math.max(1, Math.hypot(z, v))
      pupil.position.set(0, (v / length) * 0.05, (z / length) * 0.05)

      plant.visible = p.flower > 0.001
      if (plant.visible) {
        plant.scale.setScalar(p.flower)
        plant.rotation.set(p.sway, 0, p.sway)
        root.updateMatrixWorld()
        plant.getWorldQuaternion(turn).invert()
        flower.quaternion.copy(turn.multiply(facing))
        flower.rotateZ((p.flower - 1) * 1.6 + p.sway)
      }
    },
    dispose: () => dispose(root),
  }
}
