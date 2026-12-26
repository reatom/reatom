import * as THREE from 'three'

import { daylight } from './daylight.ts'
import { isCalm } from './look.ts'
import { mix, Pen, randomOf } from './shapes.ts'

const FRAGMENT = /* glsl */ `
  varying vec2 at;
  uniform vec3 top, middle, low, near, far;
  uniform float aspect, disc;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
      mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float s = 0., a = .5;
    for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= .5; }
    return s;
  }
  void main() {
    vec3 c = mix(mix(low, middle, smoothstep(.16, .55, at.y)), top, smoothstep(.5, 1.02, at.y));
${
  isCalm
    ? ''
    : `
    if (disc != 0.) {
      // Work in units of the shorter side so the sun stays round in landscape.
      vec2 size = vec2(1., aspect) / min(1., aspect);
      vec2 p = (at - vec2(.34, mix(.72, .82, smoothstep(.6, 1.5, aspect)))) * size;
      float radius = .072;
      float d = length(p);
      float edge = max(fwidth(d), .0001);
      float disk = 1. - smoothstep(radius - edge, radius + edge, d);
      if (disc < 0.) {
        vec2 grid = at * size * 11.;
        vec2 cell = floor(grid);
        vec2 star = abs(fract(grid) - .2 - .6 * vec2(hash(cell), hash(cell + 8.)));
        float spark = hash(cell + 4.);
        float core = 1. - smoothstep(.006, .045, length(star));
        float rays = exp(-48. * sqrt(star.x * star.y) - 13. * length(star));
        c += vec3(.83, .91, 1.) * (core * .6 + rays * step(.91, spark))
          * spark * smoothstep(.48, .8, at.y) * smoothstep(.09, .18, d);
        float shade = length(p - vec2(.031, .022));
        disk *= smoothstep(.063 - edge, .063 + edge, shade);
        c += vec3(.12, .23, .42) * exp(-d * 12.);
        c = mix(c, vec3(1., .94, .72), disk);
      } else {
        c += vec3(1., .58, .2) * (.8 * exp(-d * 6.) + .42 * exp(-abs(d - radius) * 55.));
        c = mix(c, vec3(1., .995, .86), disk);
      }
      // High streaks of mist diffuse the light at the rim.
      float veil = fbm(at * size * vec2(2.4, 17.));
      c = mix(c, mix(middle, near, .6), .28 * smoothstep(.51, .8, veil) * smoothstep(.4, .75, at.y));
    } else {
      // Light comes over the shoulder of the player.
      vec2 q = vec2(at.x, at.y * aspect) - vec2(.02, 1.06 * aspect);
      float d = length(q), a = atan(q.y, q.x);
      c += vec3(1., .86, .6) * .4 * exp(-d * 2.6);
      float ray = smoothstep(.45, .8, noise(vec2(a * 7., 1.))) * .6
        + smoothstep(.5, .8, noise(vec2(a * 17., 3.))) * .4;
      c += vec3(1., .9, .7) * ray * .12 * exp(-d * .7) * smoothstep(.06, .25, d);
      float high = fbm(vec2(at.x * 2.2 + 3., at.y * aspect * 6.));
      c = mix(c, vec3(1.), smoothstep(.52, .86, high) * .38 * smoothstep(.35, .7, at.y));
    }
`
}
    // The sea of clouds.
    for (int i = 0; i < 4; i++) {
      float k = float(i);
      float line = .235 - k * .055;
      float puff = fbm(vec2(at.x * (3.2 + k * .6) + k * 9., k * 3.)) * .14;
      float m = smoothstep(0., .012 + .004 * k, line + puff - .045 - at.y);
      vec3 cloud = mix(far, near, clamp((at.y - line + .1) * 7., 0., 1.));
      c = mix(c, mix(cloud, low, .42 - k * .11), m * ${isCalm ? '.35' : '.96'});
    }
    gl_FragColor = vec4(c, 1.);
  }`

/**
 * The sky is painted once for each size of the screen, so it costs only one
 * look into two pictures. Some round clouds swim in front of it.
 */
export class Sky {
  readonly root = new THREE.Group()
  readonly fill = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.75)
  private states = daylight('', isCalm)
  private readonly pictures = [0, 1].map(
    () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }),
  )
  private readonly screen: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private readonly clouds: {
    object: THREE.Object3D
    x: number
    y: number
    far: number
  }[]

  constructor(materials: Record<string, THREE.Material>) {
    this.screen = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: {
          dry: { value: this.pictures[0].texture },
          green: { value: this.pictures[1].texture },
          life: { value: 0 },
        },
        vertexShader:
          'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 1., 1.); }',
        fragmentShader: /* glsl */ `
          varying vec2 at; uniform sampler2D dry, green; uniform float life;
          void main() {
            gl_FragColor = mix(texture2D(dry, at), texture2D(green, at), life);
            #include <colorspace_fragment>
          }`,
      }),
    )
    this.screen.frustumCulled = false
    this.screen.renderOrder = -10
    const r = randomOf(4)
    this.clouds = [
      [-0.95, -0.7, 1.2, 1],
      [0.9, -0.74, 1.7, 1.2],
      [-0.3, -0.95, 2.5, 1.7],
      [0.55, -1.0, 2.1, 1.5],
      [0.8, 0.62, 0.7, 0.5],
      [-0.75, 0.74, 0.5, 0.35],
    ].map(([x, y, size, far]) => {
      const pen = new Pen()
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        const p = i
          ? [Math.cos(a) * 0.38, -0.05 + r() * 0.1, Math.sin(a) * 0.2]
          : [0, 0.08, 0]
        pen.ball(
          i ? 0.2 + r() * 0.09 : 0.36,
          (k) => mix('#c6d6ee', '#ffffff', Math.min(1, k * 1.5)),
          { p, s: [1.1, 0.85, 1] },
          'cloud',
          12,
        )
      }
      const object = pen.build(materials)
      object.scale.setScalar(size)
      object.traverse((o) => {
        o.castShadow = o.receiveShadow = false
      })
      object.visible = !isCalm
      this.root.add(object)
      return { object, x, y, far }
    })
    this.root.add(this.screen)
  }

  paint(
    renderer: THREE.WebGLRenderer,
    width: number,
    height: number,
    id: string,
  ) {
    this.states = daylight(id, isCalm)
    const colour = () => ({ value: new THREE.Color() })
    const material = new THREE.ShaderMaterial({
      uniforms: {
        top: colour(),
        middle: colour(),
        low: colour(),
        near: colour(),
        far: colour(),
        aspect: { value: height / width },
        disc: { value: 0 },
      },
      vertexShader:
        'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 1., 1.); }',
      fragmentShader: FRAGMENT,
      depthTest: false,
    })
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
    quad.frustumCulled = false
    const camera = new THREE.Camera()
    this.states.forEach(({ colours, disc }, i) => {
      material.uniforms.disc.value =
        disc === 'moon' ? -1 : disc === 'sun' ? 1 : 0
      for (const [name, value] of Object.entries(colours))
        (material.uniforms[name].value as THREE.Color).set(value)
      this.pictures[i].setSize(width, height)
      renderer.setRenderTarget(this.pictures[i])
      renderer.render(quad, camera)
    })
    renderer.setRenderTarget(null)
    material.dispose()
    quad.geometry.dispose()
  }

  /** Clouds move against the turn: the near ones move more. */
  update(
    camera: THREE.OrthographicCamera,
    yaw: number,
    time: number,
    life: number,
    sun: THREE.DirectionalLight,
  ) {
    const [{ light: from }, { light: to }] = this.states
    sun.color.lerpColors(from.sun, to.sun, life)
    sun.intensity = THREE.MathUtils.lerp(from.power, to.power, life)
    this.fill.color.lerpColors(from.sky, to.sky, life)
    this.fill.groundColor.lerpColors(from.ground, to.ground, life)
    this.screen.material.uniforms.life.value = life
    const [w, h] = [camera.right, camera.top]
    const [right, up] = [new THREE.Vector3(), new THREE.Vector3()]
    const back = new THREE.Vector3()
    camera.matrixWorld.extractBasis(right, up, back)
    const center = camera.position.clone().addScaledVector(back, -110)
    for (const { object, x, y, far } of this.clouds) {
      const wide = 1 + (object.scale.x * 0.75) / w
      const drift = x - (yaw / 60) * far * 0.35 + time * 0.004 * far
      const at =
        ((((drift + wide) % (2 * wide)) + 2 * wide) % (2 * wide)) - wide
      object.position
        .copy(center)
        .addScaledVector(right, at * w)
        .addScaledVector(up, y * h)
      object.rotation.y = (yaw * Math.PI) / 180
    }
  }

  dispose() {
    for (const p of this.pictures) p.dispose()
  }
}
