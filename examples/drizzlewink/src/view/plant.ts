import * as T from 'three'
import type { Point } from '../logic/board'
import type { Tone } from '../palettes'
import { addMesh, brush, dispose, matrix, type Brush } from './mesh'
import { flat, mix, solid } from './color'

export const GREEN: Tone = ['#6cb85c', '#4f8f4a', '#3d7440']
const CLAY: Tone = ['#c57450', '#a4573a', '#7c3b2b']
const HEAD = 1.45
const CLOUD = 2.5

/** Flower head around the origin in the XY plane, made to face the camera. */
export function addBloom(
  b: Brush,
  petals: number,
  color: string,
  radius: number,
  center = '#fff3cf',
) {
  const long = radius / 2
  const wide = (radius / 0.54) * (1.25 / petals)
  for (let i = 0; i < petals; i++) {
    const angle = (i * 2 * Math.PI) / petals
    const petal = (scale: number, tint: string, z: number) =>
      b.add(
        new T.CircleGeometry(1, 24),
        flat(tint),
        matrix([-Math.sin(angle) * long, Math.cos(angle) * long, z], {
          rotate: [0, 0, angle],
          scale: [wide * scale, long * scale, 1],
        }),
      )
    const tint = i % 2 ? color : mix(color, '#ffffff', 0.24)
    // Every second petal lies behind. Each has its own depth.
    const z = (i % 2 ? -0.05 : 0) + i * 0.002
    petal(1, tint, z)
    petal(0.5, mix(tint, '#ffffff', 0.12), z + 0.001)
  }
  const disc = (r: number, tint: string, z: number) =>
    b.add(new T.CircleGeometry(r, 28), flat(tint), matrix([0, 0, z]))
  disc(radius * 0.34, mix(center, color, 0.45), 0.05)
  disc(radius * 0.29, center, 0.06)
}

/** Pot, sprout, flower and its cloud. The group stands on the pot tile. */
export function buildPlant(
  at: Point,
  flower: { petals: number; color: string },
  facing: T.Quaternion,
) {
  const group = new T.Group()
  group.position.set(...at)

  const pot = brush()
  pot.cylinder([0, 0, 0], 0.26, 0.345, 0.34, CLAY)
  pot.cylinder([0, 0.31, 0], 0.375, 0.385, 0.11, CLAY)
  pot.disc([0, 0.423, 0], 0.31, '#3b2320')
  addMesh(group, pot)

  const sprout = new T.Group()
  sprout.position.y = 0.42
  group.add(sprout)
  const young = brush()
  young.tube(
    [
      [0, -0.02, 0],
      [0.01, 0.12, -0.01],
      [0, 0.22, 0],
    ],
    0.03,
    solid('#8a9a4a'),
  )
  young.ball([-0.08, 0.2, 0.08], 0.085, solid('#a9b85a'))
  young.ball([0.08, 0.23, -0.08], 0.085, solid('#94a552'))
  addMesh(sprout, young)

  const stalk = new T.Group()
  stalk.position.y = 0.42
  group.add(stalk)
  const stem = brush()
  stem.tube(
    [
      [0, -0.02, 0],
      [0.02, 0.4, -0.02],
      [0, HEAD - 0.42, 0],
    ],
    0.04,
    GREEN,
  )
  for (const [side, y] of [
    [-1, 0.32],
    [1, 0.42],
  ])
    stem.add(
      new T.SphereGeometry(1, 18, 12),
      GREEN,
      matrix([side * 0.15, y, -side * 0.15], {
        rotate: [0, Math.PI / 4, side * 0.5],
        scale: [0.17, 0.06, 0.1],
      }),
    )
  addMesh(stalk, stem)
  const head = new T.Group()
  head.position.y = HEAD - 0.42
  head.quaternion.copy(facing)
  stalk.add(head)
  const bloom = brush()
  addBloom(bloom, flower.petals, flower.color, 0.54)
  const petals = addMesh(head, bloom)

  const cloud = new T.Group()
  cloud.quaternion.copy(facing)
  group.add(cloud)
  const puff = brush()
  for (const [x, y, r] of [
    [0, 0.02, 0.26],
    [-0.27, -0.06, 0.18],
    [0.28, -0.05, 0.2],
  ])
    puff.add(new T.CircleGeometry(r, 28), flat('#ffffff'), matrix([x, y, 0]))
  // Flat base between the puffs.
  puff.quad(
    [
      [-0.27, -0.24, 0],
      [0.28, -0.24, 0],
      [0.28, 0, 0],
      [-0.27, 0, 0],
    ],
    flat('#ffffff'),
  )
  addMesh(cloud, puff)

  return {
    group,
    /**
     * `open` and `rise` go from 0 to 1 and can overshoot. In the finale the
     * cloud leaves.
     */
    pose(open: number, rise: number, sway = 0, leave = 0) {
      sprout.visible = open < 0.05
      stalk.visible = open > 0.001
      stalk.scale.setScalar(Math.max(open, 0.001))
      stalk.rotation.set(sway * 0.5, 0, sway)
      petals.rotation.z = (open - 1) * 1.6
      cloud.visible = rise > 0.001 && leave < 1
      cloud.scale.setScalar(Math.max(rise * (1 - leave), 0.001))
      cloud.position.y = HEAD + (CLOUD - HEAD) * rise + sway + leave * 2.5
    },
    dispose: () => dispose(group),
  }
}

const MEADOW = [
  '#ffd34d',
  '#ff8fb0',
  '#ffd970',
  '#ffb85c',
  '#ffe07a',
  '#8be3ff',
  '#fff07a',
  '#ff7f5c',
]

/** Finale: a small flower replaces each plant on the beds. */
export function buildMeadow(spots: readonly Point[], facing: T.Quaternion) {
  const group = new T.Group()
  const flowers = spots.map((spot, i) => {
    const flower = new T.Group()
    flower.position.set(...spot)
    const stem = brush()
    stem.cylinder([0, 0, 0], 0.035, 0.035, 0.55, GREEN, 10)
    addMesh(flower, stem)
    const bloom = brush()
    addBloom(bloom, 6, MEADOW[i % MEADOW.length], 0.38, '#7a4a2a')
    const head = addMesh(flower, bloom)
    head.position.y = 0.55
    head.quaternion.copy(facing)
    group.add(flower)
    return flower
  })
  return {
    group,
    pose(open: (index: number) => number, sway: number) {
      flowers.forEach((flower, i) => {
        const size = open(i)
        flower.visible = size > 0.001
        flower.scale.setScalar(Math.max(size, 0.001))
        flower.rotation.z = sway * (i % 2 ? 1 : -1)
      })
    },
    dispose: () => dispose(group),
  }
}
