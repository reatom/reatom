import * as THREE from 'three'

import { isCalm } from './look.ts'
import { mix, Pen, randomOf } from './shapes.ts'

const FRAGMENT = /* glsl */ `
  varying vec2 at;
  uniform vec3 top, middle, low, near, far;
  uniform float aspect;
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
    // Light comes over the shoulder of the player.
    vec2 q = vec2(at.x, at.y * aspect) - vec2(.02, 1.06 * aspect);
    float d = length(q), a = atan(q.y, q.x);
    c += vec3(1., .86, .6) * .4 * exp(-d * 2.6);
    float ray = smoothstep(.45, .8, noise(vec2(a * 7., 1.))) * .6
      + smoothstep(.5, .8, noise(vec2(a * 17., 3.))) * .4;
    c += vec3(1., .9, .7) * ray * .12 * exp(-d * .7) * smoothstep(.06, .25, d);
    float high = fbm(vec2(at.x * 2.2 + 3., at.y * aspect * 6.));
    c = mix(c, vec3(1.), smoothstep(.52, .86, high) * .38 * smoothstep(.35, .7, at.y));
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

/** Asleep, and awake. */
const CALM = {
  dry: {
    top: '#7d6b9e',
    middle: '#d79aa6',
    low: '#ffd9b8',
    near: '#ffe6d0',
    far: '#f3b9a6',
  },
  green: {
    top: '#4f8fae',
    middle: '#a9d6cf',
    low: '#fdf0d2',
    near: '#fff8e6',
    far: '#cfe3cf',
  },
}
const MOODS = isCalm
  ? CALM
  : {
      dry: {
        top: '#6f86bd',
        middle: '#c9b9d2',
        low: '#ffdcb8',
        near: '#fff0e2',
        far: '#e3b3a8',
      },
      green: {
        top: '#2f86d6',
        middle: '#a4d8f4',
        low: '#ffeccb',
        near: '#ffffff',
        far: '#f2c3b2',
      },
    }

/**
 * The sky is painted once for each size of the screen, so it costs only one
 * look into two pictures. Some round clouds swim in front of it.
 */
export class Sky {
  readonly root = new THREE.Group()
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

  paint(renderer: THREE.WebGLRenderer, width: number, height: number) {
    const colour = () => ({ value: new THREE.Color() })
    const material = new THREE.ShaderMaterial({
      uniforms: {
        top: colour(),
        middle: colour(),
        low: colour(),
        near: colour(),
        far: colour(),
        aspect: { value: height / width },
      },
      vertexShader:
        'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 1., 1.); }',
      fragmentShader: FRAGMENT,
      depthTest: false,
    })
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
    quad.frustumCulled = false
    const camera = new THREE.Camera()
    Object.values(MOODS).forEach((mood, i) => {
      for (const [name, value] of Object.entries(mood))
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
  ) {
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
