import * as THREE from 'three'

import { SCORE } from '../score.ts'
import { passes, unfold } from './clock.ts'
import { gardenColour } from './look.ts'
import { Butterfly } from './parts.ts'
import { flower, mushroom, tuft } from './plants.ts'
import { mix, Pen, randomOf } from './shapes.ts'
import { soul } from './soul.ts'
import { Wink } from './wink.ts'

const { PI, sin, cos } = Math
const TILT = 0.26
const GROUND = -3.16
export const FRAME = { width: 7.5, height: 11.25, centre: 2.06 }
const LAST_NOTE = SCORE[SCORE.length - 1]
const angle = (i: number) => (i * 2 * PI) / SCORE.length

/** The flower faces the camera. Its eleven dew drops are keys. */
export const keyPosition = (i: number) => {
  const r = (100 * 2.28) / FRAME.width
  return [50 + r * sin(angle(i)), 50 - r * cos(angle(i))]
}

const backdrop = () => {
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { span: { value: new THREE.Vector2() } },
      vertexShader: /* glsl */ `
      varying vec2 at;
      void main() {
        at = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
      fragmentShader: /* glsl */ `
      varying vec2 at;
      uniform vec2 span;
      void main() {
        vec2 p = (at - .5) * span - vec2(0., ${FRAME.centre});
        float d = length(p);
        vec3 c = mix(vec3(1.,.51,.32), vec3(.51,.89,.95), smoothstep(.16,.59,at.y));
        c = mix(c, vec3(.055,.32,.71), smoothstep(.47,1.04,at.y));
        float a = atan(p.y,p.x);
        float rays = .55 + .3*sin(a*22.) + .15*cos(a*35.);
        c = mix(c, vec3(1.,.94,.61), (.68 + .26*rays)*exp(-.038*d*d));
        c += vec3(.12,.07,.03)*exp(-abs(d-3.52)*16.);
        gl_FragColor = vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = -10
  return sky
}

/** A rounded petal, tapered towards the heart and curled at the tip. */
const petal = (tint: string) => {
  const pen = new Pen()
  const shape = new THREE.SphereGeometry(1, 24, 18)
  const v = shape.attributes.position
  for (let i = 0; i < v.count; i++) {
    const y = v.getY(i)
    const x = v.getX(i) * (0.58 + 0.17 * y)
    v.setXYZ(
      i,
      x,
      1.78 + 1.38 * y,
      v.getZ(i) * 0.27 + x * x * 0.26 + y * y * 0.21,
    )
  }
  shape.computeVertexNormals()
  pen.add(
    shape,
    (k) => mix(mix('#b02752', tint, 0.52), mix(tint, '#fff8d5', 0.22), k),
    {},
    'gloss',
  )
  pen.ball(0.132, '#ffefad', { p: [0, 2.28, 0.306] }, 'gloss', 12)
  pen.ball(0.047, '#fffefd', { p: [-0.04, 2.335, 0.414] }, 'glow', 8)
  for (const s of [-1, 1])
    pen.ball(0.045, '#ffeec5', { p: [s * 0.206, 2.15, 0.283] }, 'glow', 7)
  return pen
}

const heart = () => {
  const pen = new Pen()
  for (let i = 0; i < 22; i++) {
    const a = (PI * i) / 11
    pen.ball(
      0.17,
      '#ffb20e',
      {
        p: [0.86 * sin(a), 0.86 * cos(a), 0.265],
        s: [1, 1.72, 1],
        r: [0, 0, -a],
      },
      'gloss',
      10,
    )
  }
  pen.ball(
    0.88,
    (k) => mix('#ed6322', '#ffcf33', k),
    { p: [0, 0, 0.37], s: [1, 1, 0.49] },
    'matte',
    24,
  )
  for (let i = 0; i < 72; i++) {
    const r = 0.092 * Math.sqrt(i),
      a = i * 2.4
    pen.ball(
      0.077,
      mix('#ffe875', '#ffac18', r),
      {
        p: [
          sin(a) * r,
          cos(a) * r,
          0.37 + 0.424 * Math.sqrt(1 - (r / 0.88) ** 2),
        ],
      },
      'gloss',
      7,
    )
  }
  return pen
}

const island = () => {
  const pen = new Pen()
  const random = randomOf(92)
  pen.rod(
    1.48,
    2.21,
    1.18,
    (k) => mix('#8d5163', '#e29257', k),
    { p: [0, -0.8, 0] },
    'matte',
    16,
  )
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6
    pen.add(
      new THREE.IcosahedronGeometry(0.66, 1),
      (k) => mix('#634570', '#ca7a55', k),
      {
        p: [sin(a) * 1.21, -1.13, cos(a) * 1.21],
        s: [1, 0.84 + random() * 0.9, 1],
        r: [0, a, 0],
      },
    )
  }
  pen.rod(2.12, 2.27, 0.28, '#6dad43', { p: [0, -0.2, 0] }, 'matte', 40)
  pen.rod(2.27, 2.24, 0.07, '#b1d953', { p: [0, -0.035, 0] }, 'matte', 40)
  for (let i = 0; i < 44; i++) {
    const a = i * 2.4
    const radius = 1.86 + random() * 0.33
    const x = sin(a) * radius,
      z = cos(a) * radius
    pen.ball(
      0.22,
      (k) => mix('#459642', '#b1d953', k),
      { p: [x, -0.12, z], s: [1.36, 0.94, 1.36] },
      'matte',
      8,
    )
    if (z > 0 && Math.abs(x) < 0.65) continue
    tuft(pen, [x, 0, z], i + 4)
    if (i % 2)
      flower(pen, [x, 0, z], {
        color: gardenColour(i),
        r: 0.115,
        high: 0.19 + random() * 0.22,
      })
  }
  pen.rod(0.9, 0.95, 0.07, '#f8cb7d', { p: [-0.8, 0.03, 0.35] }, 'matte', 12)
  pen.rod(0.83, 0.88, 0.05, '#fff0c1', { p: [-0.8, 0.085, 0.35] }, 'matte', 12)
  for (const x of [-1.12, -0.49])
    pen.ball(
      0.24,
      '#c38b63',
      { p: [x, 0.11, 0.44], s: [1, 0.025, 1.26] },
      'matte',
      12,
    )
  mushroom(pen, [1.32, 0, 0.68], 1.3)
  mushroom(pen, [1.76, 0, 0.36], 0.84)
  pen.tube(
    [
      [0.7, -0.08, -1.22],
      [0.72, 1.18, -1.38],
      [0.2, 2.38, -1.6],
      [0, 4.21, -1.72],
    ],
    0.127,
    (k) => mix('#438e43', '#aed844', k),
    'matte',
  )
  for (const [s, x, y, wide] of [
    [1, 0.7, 0.46, 1.72],
    [-1, 0.61, 1.14, 1.65],
    [1, 0.53, 1.36, 1.02],
  ]) {
    pen.petal(
      wide,
      0.55,
      0.72,
      (k) => mix('#267b54', '#b5dd3e', k),
      { p: [x, y, -1.36], r: [-0.29, 0, -s * 1.04] },
      'leaf',
    )
  }
  return pen
}

export class Finale {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.OrthographicCamera()
  private readonly sky = backdrop()
  private readonly wink: Wink
  private readonly visitor: Butterfly
  private readonly lights: THREE.Mesh<
    THREE.PlaneGeometry,
    THREE.ShaderMaterial
  >[] = []
  private readonly petals: THREE.Group[] = []
  private readonly pulses = SCORE.map(() => -10)
  private time = 0
  private readonly pollen = new THREE.Group()

  constructor(materials: Record<string, THREE.Material>) {
    const sun = new THREE.DirectionalLight('#fff0cc', 3.35)
    sun.position.set(-4, 7, 5)
    this.scene.add(
      sun,
      new THREE.HemisphereLight('#fff9ec', '#f2a799', 1.83),
      this.sky,
    )
    const crown = new THREE.Group()
    crown.rotation.x = -TILT
    crown.position.set(0, (FRAME.centre - 1.72 * sin(TILT)) / cos(TILT), -1.72)
    this.scene.add(crown)
    for (let i = 0; i < SCORE.length; i++) {
      const blade = petal(gardenColour(i)).build(materials)
      blade.rotation.order = 'ZXY'
      blade.rotation.z = -angle(i)
      const light = new THREE.Mesh(
        new THREE.PlaneGeometry(1.7, 1.7),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: { power: { value: 0 } },
          vertexShader: `
          varying vec2 at;
          void main(){
            at=uv*2.-1.;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
          fragmentShader: `
          varying vec2 at;
          uniform float power;
          void main(){
            float d=length(at);
            float ray=exp(-19.*sqrt(abs(at.x*at.y)) - 1.6*d);
            float glow=(.74*exp(-5.*d*d)+ray)*(1.-smoothstep(.76,1.,d));
            gl_FragColor=vec4(1.,.92,.52,glow*power);
          }`,
        }),
      )
      light.position.set(0, 2.28, 0.47)
      blade.add(light)
      this.lights.push(light)
      this.petals.push(blade)
      crown.add(blade)
    }
    crown.add(heart().build(materials))
    this.visitor = new Butterfly(materials)
    crown.add(this.visitor.root)
    const land = island().build(materials)
    land.position.y = GROUND
    this.scene.add(land)
    this.wink = new Wink(materials)
    this.wink.root.position.set(-0.8, GROUND + 0.13, 0.35)
    this.wink.root.scale.setScalar(1.69)
    this.wink.root.rotation.y = 0.23
    this.scene.add(this.wink.root)

    const clouds = new Pen()
    const random = randomOf(183)
    for (const [x, y, size] of [
      [-4, -3.9, 1.6],
      [3.6, -4.4, 1.9],
      [-1, -5.7, 1.7],
      [4.5, 2.2, 1.1],
      [-4.5, 0.4, 1.25],
      [-3, 5.9, 0.63],
      [3.6, 6.6, 0.74],
    ]) {
      for (let j = 0; j < 7; j++) {
        const s = (0.44 + random() * 0.4) * size
        clouds.ball(
          s,
          (k) => mix('#ffbf9d', '#fff8dc', k),
          {
            p: [
              x + size * (j - 3) * 0.51,
              y - 2.2 + random() * 0.43,
              -8 + random(),
            ],
            s: [1.45, 1, 1],
          },
          'cloud',
          12,
        )
      }
    }
    this.scene.add(clouds.build(materials))
    const stars = new Pen()
    for (let i = 0; i < 100; i++) {
      const a = i * 2.4,
        r = 3.24 + random() * 5,
        s = 0.015 + random() ** 3 * 0.068
      for (const tilt of [0, PI / 2])
        stars.ball(
          s,
          '#fffbe1',
          {
            p: [r * sin(a), r * cos(a), 0],
            s: [0.32, 1.4, 0.32],
            r: [0, 0, tilt],
          },
          'glow',
          5,
        )
    }
    this.pollen.add(stars.build(materials))
    this.pollen.position.copy(crown.position)
    this.pollen.rotation.x = -TILT
    this.scene.add(this.pollen)
    this.camera.position.set(0, 20 * sin(TILT), 20 * cos(TILT))
    this.camera.lookAt(0, 0, 0)
  }

  resize(width: number, height: number) {
    const unit = Math.min(width / FRAME.width, height / FRAME.height)
    const x = width / unit / 2,
      y = height / unit / 2
    Object.assign(this.camera, { left: -x, right: x, top: y, bottom: -y })
    this.camera.updateProjectionMatrix()
    this.sky.material.uniforms.span.value.set(2 * x, 2 * y)
  }

  dispose() {
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) object.geometry.dispose()
    })
    for (const light of this.lights) light.material.dispose()
    this.sky.material.dispose()
  }

  get reveal() {
    return unfold(this.time, 0, 0.36)
  }

  reset() {
    this.time = 0
    this.pulses.fill(-10)
    this.wink.reset()
  }

  play(i: number) {
    this.pulses[i] = this.time
    this.wink.blink()
  }

  update(dt: number, quiet: boolean, note?: (i: number) => void) {
    this.time += dt
    const t = this.time
    soul.uLife.value = 1
    soul.uTime.value = quiet ? 0 : t
    soul.uWind.value.set(0, 0, 0)
    soul.uBrush.value.w = 0
    for (const spot of soul.uSpots.value) spot.w = 0
    this.petals.forEach((blade, i) => {
      if (passes(t, dt, SCORE[i])) {
        this.pulses[i] = t
        note?.(i)
      }
      const played = t - this.pulses[i]
      const pulse = sin(PI * Math.min(1, played / 0.56))
      const open = quiet ? 1 : unfold(t, 0.08 + i * 0.043, 0.84)
      blade.scale.setScalar(0.23 + 0.77 * open + (quiet ? 0 : 0.073 * pulse))
      blade.rotation.x = quiet
        ? 0
        : -0.32 * (1 - open) + 0.12 * pulse + 0.021 * sin(t * 1.5 + i)
      const glow = this.lights[i]
      glow.visible = played < 0.82
      glow.material.uniforms.power.value = 1 - unfold(played, 0.07, 0.75)
    })
    this.pollen.rotation.z = quiet ? 0 : t * 0.045
    // The last butterfly takes off from the leaf and settles on the seeds.
    const fly = quiet ? 1 : unfold(t, 1.3, LAST_NOTE - 1.3)
    const visitor = this.visitor.root
    visitor.visible = quiet || t > 1
    visitor.scale.setScalar(
      quiet ? 0.52 : unfold(t, 1, 0.48) * (0.34 + 0.18 * fly),
    )
    visitor.position.set(
      (1 - fly) * 1.62 + 1.86 * sin(fly * PI),
      -3.98 * (1 - fly) + 0.42 * sin(fly * 2 * PI),
      0.9 + 1.4 * (1 - fly),
    )
    visitor.rotation.z = -0.22 + 0.54 * sin(fly * PI)
    this.visitor.pose(
      quiet
        ? 0.2
        : 0.26 +
            (0.14 + 0.68 * (1 - fly)) *
              (0.5 + 0.5 * sin(t * 4 + 10 * Math.min(t, LAST_NOTE))),
    )
    const hop = quiet ? 0 : Math.min(1, Math.max(0, (t - LAST_NOTE) / 0.48))
    this.wink.root.position.y = GROUND + 0.13 + 1.2 * hop * (1 - hop)
    const gaze = visitor
      .getWorldPosition(new THREE.Vector3())
      .sub(this.wink.root.position)
    gaze.y -= 0.94
    this.wink.lookTo(
      gaze.lerp(
        new THREE.Vector3(0.1, 0.2, 1),
        1 - unfold(t, 1, 1) + unfold(t, 5.6, 1),
      ),
      dt,
    )
    this.wink.update(dt, 0)
  }
}
