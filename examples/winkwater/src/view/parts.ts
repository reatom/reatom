import * as THREE from 'three'

import { add, DIRS, type Side, type Vec } from '../rules.ts'
import { Ripples } from './ripples.ts'
import { mix, Pen } from './shapes.ts'

const { PI, sin } = Math
/** Only things that a finger can move have these stripes. */
export const HANDLE = ['#ff8a1f', '#fff3dc'] as const

/** Bamboo under a tile. It is as long as its way, so it never ends. */
export const bamboo = (
  pen: Pen,
  at: Vec,
  long: number,
  free: readonly Side[],
) => {
  const top = at[1] - 0.45
  for (const [x, z] of [
    [-0.2, -0.17],
    [0.21, -0.13],
    [0, 0.21],
  ]) {
    for (let y = 0; y < long; y += 0.6) {
      const p: Vec = [at[0] + x, top - y - 0.28, at[2] + z]
      pen.rod(0.14, 0.135, 0.56, (k) => mix('#7fa53c', '#c3da62', k), { p })
      pen.ring(
        0.142,
        0.022,
        '#e8efb0',
        { p: add(p, [0, -0.29, 0]) },
        'matte',
        14,
      )
    }
  }
  // The collar for the finger.
  for (let i = 0; i < 4; i++) {
    const p: Vec = [at[0], top - 0.34 - i * 0.13, at[2]]
    pen.rod(0.46, 0.46, 0.13, HANDLE[i % 2], { p }, 'gloss', 28)
  }
  // Up and down.
  for (const side of free) {
    const d = DIRS[side]
    for (const s of [1, -1]) {
      const p = add(add(at, d, 0.52), [0, -1.0 + s * 0.42, 0])
      pen.add(
        new THREE.ConeGeometry(0.17, 0.24, 4),
        HANDLE[0],
        { p, r: [s > 0 ? 0 : PI, PI / 4, 0] },
        'gloss',
      )
    }
  }
}

/** A lotus leaf on a stalk, with a ring for the finger. */
export const lotus = (pen: Pen, at: Vec) => {
  pen.add(
    new THREE.CylinderGeometry(
      0.95,
      0.72,
      0.14,
      36,
      1,
      false,
      0.22,
      PI * 2 - 0.44,
    ),
    (k) => mix('#2f8a52', '#7fd06a', k),
    { p: add(at, [0, 0.42, 0]) },
    'petal',
  )
  const n = 16
  for (let i = 0; i < n; i++) {
    pen.add(
      new THREE.TorusGeometry(1.0, 0.1, 10, 5, (PI * 2) / n).rotateX(PI / 2),
      HANDLE[i % 2],
      { p: add(at, [0, 0.42, 0]), r: [0, (i / n) * PI * 2, 0] },
      'gloss',
    )
  }
  pen.tube(
    [
      add(at, [0, 0.4, 0]),
      add(at, [0.12, -0.7, 0]),
      add(at, [-0.06, -2, 0.06]),
    ],
    0.1,
    '#5fae4c',
  )
}

const outline = (points: number[][], k: number) => {
  const shape = new THREE.Shape()
  shape.moveTo(0, points[0][1] * k)
  shape.splineThru(
    points.slice(1).map(([x, y]) => new THREE.Vector2(x * k, y * k)),
  )
  return shape
}
const UPPER = [
  [0, 0],
  [0.16, 0.5],
  [0.62, 0.78],
  [0.94, 0.58],
  [0.82, 0.16],
  [0.4, -0.05],
  [0, -0.06],
]
const LOWER = [
  [0, 0],
  [0.42, -0.08],
  [0.74, -0.3],
  [0.62, -0.68],
  [0.3, -0.62],
  [0.08, -0.3],
  [0, -0.1],
]
const DARK = '#4a2f78'
/** The right wing of a butterfly. It looks to +z, and its back is pale. */
export const wing = (pen: Pen) => {
  const plate = (
    points: number[][],
    paint: Parameters<Pen['add']>[1],
    k: number,
    p: number[],
  ) =>
    pen.add(
      new THREE.ExtrudeGeometry(outline(points, k), {
        depth: 0.04,
        bevelEnabled: false,
        curveSegments: 10,
      }),
      paint,
      { p },
      'petal',
    )
  for (const points of [UPPER, LOWER]) {
    plate(points, DARK, 1, [0, 0, 0])
    plate(points, '#e9e2d6', 1, [0, 0, -0.045])
  }
  plate(
    UPPER,
    (_, v) => mix('#ff8a3c', '#ffd84d', v.x),
    0.8,
    [0.05, 0.05, 0.015],
  )
  plate(
    LOWER,
    (_, v) => mix('#ff5f8f', '#ffb04d', v.x),
    0.76,
    [0.05, -0.05, 0.015],
  )
  for (const [x, y, r] of [
    [0.6, 0.47, 0.13],
    [0.43, -0.38, 0.11],
  ]) {
    pen.ball(r, '#ffffff', { p: [x, y, 0.05], s: [1, 1, 0.2] })
    pen.ball(r * 0.55, '#3fb6e8', { p: [x, y, 0.07], s: [1, 1, 0.25] })
  }
}
/** Half of the body, for `side` 1. */
export const halfBody = (pen: Pen) => {
  pen.add(
    new THREE.SphereGeometry(0.085, 14, 12, -PI / 2, PI),
    DARK,
    { s: [1, 5, 1] },
    'petal',
  )
  pen.tube(
    [
      [0.02, 0.36, 0],
      [0.09, 0.56, 0.02],
      [0.2, 0.66, 0.02],
    ],
    0.02,
    DARK,
    'matte',
    8,
    5,
  )
}

/** A closed flower in the path. Open, its petals are a floor. */
export class PathFlower {
  readonly root = new THREE.Group()
  private readonly petals: THREE.Object3D[] = []
  private readonly pad: THREE.Object3D

  constructor(at: Vec, materials: Record<string, THREE.Material>) {
    const pen = new Pen()
    pen.tube(
      [
        [0, 0.36, 0],
        [0.08, -0.5, 0],
        [-0.04, -1.6, 0.05],
      ],
      0.09,
      '#5fae4c',
    )
    pen.ball(0.2, '#5fae4c', { p: [0, 0.3, 0], s: [1, 0.7, 1] })
    this.root.add(pen.build(materials))
    // Even the open tips must stay within the tile, clear of stone and grass.
    for (let ring = 0; ring < 2; ring++) {
      for (let i = 0; i < 8; i++) {
        const petal = new Pen()
        petal.petal(0.45, 0.22, 0.1, (k) => mix('#ff6f9f', '#ffe0ec', k), {
          p: [0, 0, 0.04],
        })
        const turn = new THREE.Group()
        turn.position.y = 0.4 + ring * 0.035
        turn.rotation.y = ((i + ring / 2) / 8) * PI * 2
        const object = petal.build(materials)
        turn.add(object)
        this.petals.push(object)
        this.root.add(turn)
      }
    }
    const pad = new Pen()
    pad.rod(
      0.31,
      0.34,
      0.07,
      (k) => mix('#ffb3cf', '#fff0c9', k),
      { p: [0, 0.465, 0] },
      'matte',
      28,
    )
    pad.ring(0.24, 0.02, '#ffd34d', { p: [0, 0.5, 0] })
    this.pad = pad.build(materials)
    this.root.add(this.pad)
    this.root.position.set(...at)
    this.pose(0, 0)
  }

  pose(open: number, time: number) {
    for (const petal of this.petals)
      petal.rotation.x = -0.12 + sin(time * 2) * 0.02 * (1 - open) + open * 1.66
    this.pad.visible = open > 0.4
    this.pad.scale.setScalar(Math.max(0.01, Math.min(1, (open - 0.4) / 0.5)))
  }
}

/** The whole animal, after its halves met. */
export class Butterfly {
  readonly root = new THREE.Group()
  private readonly wings: THREE.Object3D[]
  constructor(materials: Record<string, THREE.Material>) {
    this.wings = [1, -1].map((side) => {
      const pen = new Pen()
      wing(pen)
      halfBody(pen)
      const object = pen.build(materials)
      object.scale.x = side
      this.root.add(object)
      return object
    })
    this.root.visible = false
  }
  /** `flap` 0 is flat, as in the picture where the halves met. */
  pose(flap: number) {
    this.wings.forEach((w, i) => (w.rotation.y = (i ? 1 : -1) * flap))
  }
}

/** A pond: walls, and water that shows the world upside down. */
export class Pond {
  readonly ripples = new Ripples()
  readonly root = new THREE.Group()
  /** They stand at the edge, and the water shows them too. */
  readonly plants = new THREE.Group()
  private readonly target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: 4,
  })
  private readonly camera = new THREE.OrthographicCamera()
  private readonly clip: THREE.Plane
  private readonly surface: THREE.Mesh<
    THREE.PlaneGeometry,
    THREE.ShaderMaterial
  >
  private readonly level: number

  constructor(
    {
      level,
      min,
      max,
    }: { level: number; min: readonly number[]; max: readonly number[] },
    materials: Record<string, THREE.Material>,
  ) {
    this.level = level
    const [w, d] = [max[0] - min[0], max[1] - min[1]]
    const [x, z] = [(max[0] + min[0]) / 2, (max[1] + min[1]) / 2]
    const pen = new Pen()
    const paint = (k: number) => mix('#8a5b4c', '#f0dcb8', k * 1.3)
    for (const s of [-1, 1]) {
      pen.box([w + 0.2, 0.9, 0.1], paint, {
        p: [x, level - 0.2, z + s * (d / 2 + 0.05)],
      })
      pen.box([0.1, 0.9, d + 0.2], paint, {
        p: [x + s * (w / 2 + 0.05), level - 0.2, z],
      })
    }
    pen.box([w + 0.1, 0.2, d + 0.1], '#8a5b4c', { p: [x, level - 0.65, z] })
    for (let i = 0; i < 16; i++)
      pen.add(
        new THREE.IcosahedronGeometry(0.72, 1),
        (k) => mix('#6b4553', '#a4705a', k),
        {
          p: [
            min[0] + ((i % 4) + 0.5) * (w / 4),
            level - 1.3,
            min[1] + (Math.floor(i / 4) + 0.5) * (d / 4),
          ],
          s: [1, 1 + (1.5 - Math.abs((i % 4) - 1.5)) * 0.4, 1],
          r: [0, i, 0],
        },
      )
    this.root.add(pen.build(materials))
    this.buildPlants(level, min, max, materials)
    this.surface = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d).rotateX(-PI / 2),
      new THREE.ShaderMaterial({
        uniforms: {
          mirror: { value: this.target.texture },
          ripple: this.ripples.height,
          strength: this.ripples.amount,
          size: { value: new THREE.Vector2() },
          time: { value: 0 },
          halfSize: { value: new THREE.Vector2(w / 2, d / 2) },
        },
        vertexShader: /* glsl */ `
          varying vec2 at;
          void main() {
            at = position.xz;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          }`,
        // The picture stays exact. Only thin lines of light move.
        fragmentShader: /* glsl */ `
          uniform sampler2D mirror, ripple;
          uniform float strength;
          uniform vec2 size;
          uniform float time;
          uniform vec2 halfSize;
          varying vec2 at;
          void main() {
            vec2 p = gl_FragCoord.xy / size;
            vec4 back = texture2D(mirror, vec2(p.x, 1. - p.y));
            // Light at the edge, dark in the middle: the pond is deep.
            vec2 far = halfSize - abs(at);
            float deep = smoothstep(0., 1.3, min(far.x, far.y));
            vec3 water = mix(vec3(.36, .78, .80), vec3(.04, .26, .42), deep);
            vec3 c = mix(water, back.rgb * vec3(.82, .95, 1.), back.a * .92);
            // Thin lines of light move. The picture under them stays exact.
            float a = sin(at.y * 7. + sin(at.x * 2.6 + time * .8) * 1.1 + time * .6);
            float b = sin(at.x * 5. - at.y * 3.1 + sin(at.y * 2.2 - time * .7));
            c += vec3(.55, .8, .85) * smoothstep(.93, 1., a * .6 + b * .4) * (1. - back.a * .8);
            if (strength > 0.) {
              float h = texture2D(ripple, .5 + .5 * at / halfSize).r;
              float wave = clamp(h * 4., -1., 1.) * strength * (1. - back.a);
              c = mix(c, vec3(.01, .14, .26), max(0., -wave));
              c = mix(c, vec3(.87, 1., 1.), max(0., wave));
            }
            // Small waves come to the edge.
            float edge = min(far.x, far.y);
            float foam = smoothstep(.05, .0, abs(edge - .07 - .045 * sin(time * 1.3 + (at.x + at.y) * 2.)));
            c = mix(c, vec3(.93, 1., 1.), foam * .7);
            gl_FragColor = vec4(c, 1.);
            #include <colorspace_fragment>
          }`,
      }),
    )
    this.surface.position.set(x, level, z)
    this.root.add(this.surface)
    this.clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), -level)
  }

  /** Reeds and leaves. None of them is where the wing shows in the water. */
  private buildPlants(
    level: number,
    min: readonly number[],
    max: readonly number[],
    materials: Record<string, THREE.Material>,
  ) {
    const pen = new Pen()
    const reeds = (x: number, z: number, count: number, high: number) => {
      for (let i = 0; i < count; i++) {
        const a = i * 2.4
        const p: Vec = [
          x + sin(a) * 0.09 * i,
          level,
          z + sin(a + 1.6) * 0.06 * i,
        ]
        const tall = high * (0.75 + 0.25 * sin(i * 3.7))
        const lean = sin(i * 5.1) * 0.12
        pen.alive = 0.8
        pen.sway = 0.35
        pen.ground = level
        pen.inside({ p, r: [lean, 0, lean] }, () => {
          pen.rod(
            0.022,
            0.014,
            tall,
            '#5fa84c',
            { p: [0, tall / 2, 0] },
            'matte',
            5,
          )
          if (i % 2)
            pen.rod(
              0.05,
              0.05,
              0.26,
              '#8a5636',
              { p: [0, tall - 0.05, 0] },
              'matte',
              9,
            )
          else
            pen.petal(
              tall * 0.8,
              0.05,
              0.5,
              (k) => mix('#4f9f42', '#b4e06a', k),
              { r: [0.15, a, 0] },
              'leaf',
            )
        })
      }
      pen.sway = 0
    }
    reeds(max[0] - 0.35, min[1] + 0.3, 7, 1.5)
    reeds(max[0] - 1.0, min[1] + 0.25, 4, 1.1)
    reeds(max[0] - 0.3, max[1] - 0.4, 5, 0.9)
    for (const [x, z, r, turn] of [
      [max[0] - 0.75, min[1] + 1.15, 0.42, 0.6],
      [max[0] - 0.55, max[1] - 1.45, 0.34, 2.4],
      [max[0] - 1.35, min[1] + 0.75, 0.27, 4],
      [min[0] + 0.5, max[1] - 0.45, 0.3, 1.2],
    ]) {
      const p: Vec = [x, level + 0.03, z]
      pen.alive = 0.8
      pen.add(
        new THREE.CylinderGeometry(
          r,
          r * 0.94,
          0.035,
          24,
          1,
          false,
          0.3,
          PI * 2 - 0.6,
        ),
        (k) => mix('#3a8f56', '#86cf6c', k),
        { p, r: [0, turn, 0] },
        'matte',
      )
      if (r < 0.33) continue
      pen.alive = 0.6
      for (let i = 0; i < 8; i++)
        pen.inside(
          { p: add(p, [0, 0.03, 0]), r: [0, (i / 8) * PI * 2, 0] },
          () =>
            pen.petal(0.2, 0.075, 0.5, (k) => mix('#ff8fc0', '#ffffff', k), {
              p: [0, 0, 0.03],
              r: [i % 2 ? 0.6 : 1.05, 0, 0],
            }),
        )
      pen.ball(0.045, '#ffd34d', { p: add(p, [0, 0.08, 0]) }, 'gloss', 8)
    }
    this.plants.add(pen.build(materials))
  }

  /** A ray from the finger, or from the reflected wing towards the eye. */
  splash(ray: THREE.Ray) {
    const p = ray.intersectPlane(this.clip, new THREE.Vector3())
    if (!p) return
    p.sub(this.surface.position)
    const { width, height } = this.surface.geometry.parameters
    return this.ripples.splash(0.5 + p.x / width, 0.5 + p.z / height)
  }

  /** Looks from below the water, along the line that the water sends back. */
  reflect(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    from: THREE.OrthographicCamera,
    middle: THREE.Vector3,
    time: number,
    sky: THREE.Object3D,
  ) {
    const { camera, target, surface, level } = this
    const { size } = surface.material.uniforms
    renderer.getDrawingBufferSize(size.value)
    if (target.width !== size.value.x || target.height !== size.value.y)
      target.setSize(size.value.x, size.value.y)
    surface.material.uniforms.time.value = time
    const { left, right, top, bottom, near, far } = from
    Object.assign(camera, { left, right, top, bottom, near, far })
    camera.position.copy(from.position)
    camera.position.y = 2 * level - camera.position.y
    camera.lookAt(middle.x, 2 * level - middle.y, middle.z)
    camera.updateProjectionMatrix()
    const { background } = scene
    scene.background = null
    // The water keeps its own colour where nothing stands above it.
    this.root.visible = sky.visible = false
    renderer.clippingPlanes = [this.clip]
    renderer.setRenderTarget(target)
    renderer.setClearColor(0, 0)
    renderer.clear()
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.clippingPlanes = []
    this.root.visible = sky.visible = true
    scene.background = background
  }

  dispose() {
    this.ripples.dispose()
    this.target.dispose()
    this.surface.material.dispose()
  }
}

/** A stem that carries water: a tube with an open top. It grows from `a`. */
export class WaterStem {
  readonly root = new THREE.Group()
  /** The other end, for the check of the picture. */
  readonly tip = new THREE.Object3D()
  readonly water: THREE.Object3D

  constructor(a: Vec, b: Vec, materials: Record<string, THREE.Material>) {
    const gap = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const long = gap.length()
    const way = gap.normalize()
    const side = way
      .clone()
      .cross(new THREE.Vector3(0, 1, 0))
      .normalize()
    const up = side.clone().cross(way)
    const pen = new Pen()
    pen.add(
      new THREE.CylinderGeometry(0.31, 0.31, long, 14, 14, true, PI / 2, PI),
      (_, v) => mix('#4a9d48', '#8fd05c', 0.5 + 0.5 * sin(v.y * 9)),
      { p: [0, long / 2, 0] },
      'petal',
    )
    for (const s of [-1, 1]) {
      pen.rod(0.05, 0.05, long, '#b4e868', { p: [s * 0.31, long / 2, 0] })
      for (let y = 0.5; y < long - 0.3; y += 1.1)
        pen.petal(0.5, 0.18, 0.6, (k) => mix('#4fa54a', '#c0ee7a', k), {
          p: [s * 0.3, y + (s > 0 ? 0.5 : 0), 0],
          r: [0.5, 0, -s * 1.1],
        })
    }
    this.root.add(pen.build(materials))
    const flow = new Pen()
    flow.box(
      [0.54, long, 0.03],
      '#3cb4e6',
      { p: [0, long / 2, -0.03] },
      'stream',
      0.005,
      1,
    )
    this.water = flow.build(materials)
    this.tip.position.y = long
    this.root.add(this.water, this.tip)
    this.root.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(side, way, up),
    )
    this.root.position.set(...a)
  }
}
