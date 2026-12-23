import * as T from 'three'
import { project, type Level, type Point } from '../logic/board'
import type { Palette, Tone } from '../palettes'
import { flat, mix, solid } from './color'
import { clamp } from './effects'
import { lift } from './framing'
import { addMesh, brush, dispose, matrix, paint, type Brush } from './mesh'

type Kind = Level['props'][number]['kind']

/** Plants and lamps react when Wink passes. The others never move. */
const LIVELY: readonly Kind[] = ['tuft', 'bush', 'bloom', 'mush', 'lamp']
/** Distance on screen, 1.4 tiles. */
const NEAR = 1.4 * Math.sqrt(2 / 3)
const LEAN = (8 * Math.PI) / 180
const GLOW = 0.28

/** Draws a prop around the origin. Some shapes need the way to the camera. */
function drawProp(
  b: Brush,
  kind: Kind,
  seed: number,
  colors: Palette,
  facing: T.Quaternion,
) {
  const [light, shadow] = colors.leaf
  const leafy: Tone = [light, shadow, mix(shadow, '#1b1024', 0.18)]
  if (kind === 'tuft') {
    for (let i = 0; i < 5; i++) {
      const angle = i * 1.257 + seed
      const height = 0.28 + 0.05 * ((i * 7 + seed) % 3)
      const [dx, dz] = [Math.cos(angle), Math.sin(angle)]
      b.add(
        new T.ConeGeometry(0.095, height, 8),
        i % 2 ? leafy : [light, light, shadow],
        matrix([dx * 0.22, height / 2 - 0.02, dz * 0.22], {
          rotate: [dz * 0.42, 0, -dx * 0.42],
        }),
      )
    }
  } else if (kind === 'bush') {
    b.ball([-0.17, 0.13, 0.15], 0.2, leafy)
    b.ball([0.17, 0.14, -0.14], 0.21, leafy)
    b.ball([0, 0.28, 0], 0.25, [
      mix(light, '#ffffff', 0.18),
      light,
      mix(light, shadow, 0.6),
    ])
    b.ball([0.03, 0.43, 0.1], 0.095, flat(mix(light, '#ffffff', 0.32)))
  } else if (kind === 'bloom') {
    for (const [i, [x, z]] of [
      [-0.2, 0.1],
      [0.18, -0.12],
      [0.05, 0.25],
    ].entries()) {
      b.cylinder([x, 0, z], 0.025, 0.02, 0.32, leafy, 8)
      b.add(
        new T.SphereGeometry(1, 10, 8),
        leafy,
        matrix([x + 0.05, 0.12, z - 0.05], {
          rotate: [0, Math.PI / 4, 0.5],
          scale: [0.085, 0.025, 0.045],
        }),
      )
      // The head faces the camera, each petal at its own depth.
      const petal = i % 2 ? '#fff4de' : colors.accent
      const disc = (u: number, v: number, w: number, r: number, c: string) =>
        b.add(
          new T.CircleGeometry(r, 14),
          flat(c),
          matrix([x, 0.34, z]).multiply(
            new T.Matrix4()
              .makeRotationFromQuaternion(facing)
              .multiply(matrix([u, v, w])),
          ),
        )
      for (let k = 0; k < 5; k++) {
        const angle = k * 1.257 + Math.PI / 2
        disc(
          0.075 * Math.cos(angle),
          0.075 * Math.sin(angle),
          0.03 + k * 0.002,
          0.058,
          k % 2 ? petal : mix(petal, '#ffffff', 0.2),
        )
      }
      disc(0, 0, 0.05, 0.045, '#b5623a')
    }
  } else if (kind === 'gourd') {
    const skin: Tone = ['#f5a94f', '#e58a35', '#b8602a']
    for (const [x, z] of [
      [-0.09, 0.09],
      [0.09, -0.09],
      [0, 0],
    ])
      b.add(
        new T.SphereGeometry(1, 20, 14),
        x ? ['#ec9a40', '#d97c2c', '#ab5524'] : skin,
        matrix([x, 0.17, z], { scale: [0.17, 0.19 + (x ? 0 : 0.015), 0.17] }),
      )
    b.tube(
      [
        [0, 0.34, 0],
        [0.01, 0.41, 0],
        [0.05, 0.46, -0.02],
      ],
      0.03,
      solid('#5d7a3a'),
    )
  } else if (kind === 'lettuce') {
    for (const x of [-0.29, 0, 0.29]) {
      b.ball([x, 0.09, 0], 0.145, ['#8fbf68', '#74a552', '#557f41'])
      b.ball([x + 0.02, 0.17, 0.02], 0.085, flat('#b3d683'))
    }
  } else if (kind === 'carrots') {
    for (const x of [-0.29, 0, 0.29]) {
      b.cylinder(
        [x, -0.02, 0],
        0.075,
        0.06,
        0.12,
        ['#ee9458', '#e07f45', '#b35f35'],
        12,
      )
      for (const [i, lean] of [-0.45, 0, 0.45].entries())
        b.add(
          new T.ConeGeometry(0.035, 0.22, 6),
          i % 2
            ? ['#a5bf6d', '#8aa857', '#6b8645']
            : ['#8aa857', '#76944b', '#5c763d'],
          matrix([x - lean * 0.12, 0.2, lean * 0.12], {
            rotate: [lean, 0, lean],
          }),
        )
    }
  } else if (kind === 'fence') {
    const wood: Tone = ['#ffe9c0', '#f0d3a0', '#c9a672']
    const rail: Tone = ['#f0d3a0', '#d9b57c', '#a98755']
    const box = (at: Point, size: Point, tone: Tone) =>
      b.add(new T.BoxGeometry(...size), tone, matrix(at))
    for (const x of [-0.35, 0, 0.35])
      box([x, 0.21, 0.42], [0.09, 0.42, 0.05], wood)
    for (const h of [0.14, 0.31]) box([0, h, 0.385], [1, 0.055, 0.03], rail)
  } else if (kind === 'crow') {
    // Light colors: the bed and the sky behind it are brown.
    const pole: Tone = ['#ffe3b3', '#e8c48c', '#b88f5c']
    const coat: Tone = ['#a4ecdf', '#6fd0c3', '#3f9c95']
    const straw: Tone = ['#fff0b0', '#ffd76a', '#d9a03c']
    b.cylinder([0, 0, 0], 0.045, 0.045, 0.95, pole, 12)
    b.tube(
      [
        [-0.36, 0.68, 0.36],
        [0, 0.7, 0],
        [0.36, 0.68, -0.36],
      ],
      0.04,
      pole,
    )
    // Sleeves, coat, scarf, head and hat. It has no face.
    b.tube(
      [
        [-0.25, 0.685, 0.25],
        [0, 0.7, 0],
        [0.25, 0.685, -0.25],
      ],
      0.085,
      coat,
    )
    b.cylinder([0, 0.38, 0], 0.26, 0.13, 0.4, coat)
    b.cylinder([0, 0.76, 0], 0.13, 0.12, 0.06, flat('#fff6e2'))
    b.ball([0, 0.93, 0], 0.15, ['#fff1d2', '#ffe2b0', '#dbb57c'])
    b.cylinder([0, 1.01, 0], 0.3, 0.28, 0.05, straw)
    b.cylinder([0, 1.05, 0], 0.165, 0.1, 0.2, straw)
    b.cylinder([0, 1.055, 0], 0.172, 0.16, 0.045, flat('#c65a35'))
  } else if (kind === 'climber') {
    // Three vines down the front of the wall below the tile.
    for (const [k, x] of [-0.3, 0.05, 0.32].entries()) {
      const long = 2.2 + ((k * 2 + seed) % 3) * 0.5
      const points = Array.from({ length: 9 }, (_, i): Point => [
        x + 0.05 * Math.sin(i * 1.3),
        -(i / 8) * long,
        0.53,
      ])
      b.tube(points, 0.026, solid('#5d7a3a'))
      for (let i = 1; i < long * 3; i++) {
        const side = i % 2 ? 1 : -1
        const leaf = new T.CircleGeometry(1, 12)
        b.add(
          leaf,
          flat(i % 3 ? light : colors.accent),
          matrix([x + side * 0.09, -i / 3, 0.56 + i * 0.0004], {
            rotate: [0, 0, side * 0.5],
            scale: [0.095, 0.06, 1],
          }),
        )
      }
    }
  } else if (kind === 'lamp') {
    b.cylinder([0, 0, 0], 0.045, 0.035, 0.58, solid(colors.wall[1]), 12)
    b.cylinder([0, 0, 0], 0.11, 0.08, 0.06, solid(colors.wall[1]), 16)
    b.ball([0, 0.68, 0], 0.15, [
      '#fffaf0',
      colors.accent,
      mix(colors.accent, '#a0522d', 0.25),
    ])
  } else if (kind === 'mush') {
    b.cylinder([0, -0.05, 0], 0.08, 0.055, 0.31, colors.path, 14)
    b.cylinder(
      [0, 0.21, 0],
      0.23,
      0.26,
      0.04,
      solid(mix(colors.accent, '#1b1024', 0.3)),
    )
    b.cylinder([0, 0.25, 0], 0.26, 0.07, 0.18, solid(colors.accent))
  } else if (kind === 'pipe') {
    b.cylinder([0, 0, 0], 0.2, 0.2, 0.3, colors.move)
    b.cylinder([0, 0.22, 0], 0.24, 0.24, 0.08, colors.move)
    b.disc([0, 0.305, 0], 0.16, mix(colors.move[2], '#000000', 0.4))
  }
}

/** The great flower behind the last building. */
function buildGreat(at: Point, height: number, facing: T.Quaternion) {
  const group = new T.Group()
  group.position.set(...at)
  const stem = brush()
  const green: Tone = ['#5cbc55', '#3f9f3f', '#2d7a35']
  stem.tube(
    [
      [0, 0, 0],
      [-0.1, height * 0.6, 0.1],
      [0, height, 0],
    ],
    0.1,
    green,
  )
  for (const [side, drop, long] of [
    [1, 1.75, 0.5],
    [-1, 2.05, 0.45],
  ])
    stem.add(
      new T.SphereGeometry(1, 22, 12),
      ['#7fd672', '#4fb446', '#38903a'],
      matrix([side * 0.4, height - drop, -side * 0.4], {
        rotate: [0, Math.PI / 4, side * 0.42],
        scale: [long, 0.07, 0.22],
      }),
    )
  addMesh(group, stem)
  const head = new T.Group()
  head.position.y = height
  group.add(head)
  const bloom = brush()
  const disc = (
    r: number,
    color: string,
    z: number,
    place = matrix([0, 0, z]),
  ) => bloom.add(new T.CircleGeometry(r, 40), flat(color), place)
  for (let i = 0; i < 9; i++) {
    const angle = (i * 2 * Math.PI) / 9
    const petal = (
      far: number,
      wide: number,
      long: number,
      color: string,
      z: number,
    ) =>
      disc(
        1,
        color,
        z,
        matrix([-Math.sin(angle) * far, Math.cos(angle) * far, z], {
          rotate: [0, 0, angle],
          scale: [wide, long, 1],
        }),
      )
    const color = i % 2 ? '#ff6aa6' : '#ff85b7'
    const z = i * 0.003 - (i % 2) * 0.05
    petal(0.72, 0.32, 0.58, color, z)
    petal(0.74, 0.13, 0.38, mix(color, '#ffffff', 0.18), z + 0.001)
  }
  disc(0.47, '#e89a2e', 0.06)
  disc(0.43, '#ffd447', 0.07)
  disc(0.28, '#ffe88a', 0.08)
  addMesh(head, bloom)
  const pose = (size: number, sway: number) => {
    head.scale.setScalar(size)
    head.quaternion.copy(facing)
    head.rotateZ(sway)
  }
  pose(1, 0)
  return { group, pose }
}

export function buildProps(
  props: Level['props'],
  colors: Palette,
  facing: T.Quaternion,
) {
  const group = new T.Group()
  let great: ReturnType<typeof buildGreat> | undefined
  const lively = props.flatMap(({ p, kind, seed }, i) => {
    // The trail draws the tree, because its apples belong to the figure.
    if (kind === 'tree') return []
    if (kind === 'great') {
      great = buildGreat(p, seed ?? 8, facing)
      group.add(great.group)
      return []
    }
    const b = brush()
    drawProp(b, kind, seed ?? i + 1, colors, facing)
    const mesh = addMesh(group, b)
    mesh.position.set(...p)
    if (!LIVELY.includes(kind)) return []
    const glow = paint({ opacity: GLOW })
    if (kind === 'lamp') {
      const halo = brush()
      halo.ball([0, 0.68, 0], 0.3, flat(colors.accent))
      addMesh(mesh, halo, glow)
    }
    return [{ p, kind, mesh, glow, bend: 0, away: [0, 0] }]
  })
  return {
    group,
    /** Size and sway of the great flower. */
    greet: (size: number, sway: number) => great?.pose(size, sway),
    /**
     * Bends the plants near a walking Wink. Without a position all return. True
     * while something moves.
     */
    frame(walker: Point | undefined, elapsed: number) {
      const [u0, v0] = walker ? project(walker) : [Infinity, Infinity]
      let active = false
      for (const prop of lively) {
        const [u, v] = project(prop.p)
        const near = Math.hypot(u - u0, v - v0) < NEAR
        if (near && prop.bend < 0.05) {
          const [x, , z] = lift(u - u0, v - v0, 0)
          const length = Math.hypot(x, z) || 1
          prop.away = [x / length, z / length]
        }
        const before = prop.bend
        prop.bend = clamp(before + (near ? elapsed / 180 : -elapsed / 600))
        active ||= prop.bend !== before
        const { mesh, kind, bend, away, glow } = prop
        const eased = bend * bend * (3 - 2 * bend)
        if (kind === 'mush') mesh.position.y = prop.p[1] - 0.04 * eased
        else if (kind === 'lamp')
          glow.uniforms.opacity.value = GLOW + 0.17 * eased
        else
          mesh.rotation.set(away[1] * LEAN * eased, 0, -away[0] * LEAN * eased)
      }
      return active
    },
    dispose: () => dispose(group),
  }
}
