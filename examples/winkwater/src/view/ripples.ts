import * as THREE from 'three'

const SIZE = 96
const HZ = 60
const LIFE = 3

/**
 * One cell holds the current height and the last height. A tap starts a wave on
 * the surface of the pond. Only the light uses it, so reflected paths and the
 * two halves of the butterfly still meet at the exact view.
 */
export class Ripples {
  readonly height = { value: null as THREE.Texture | null }
  readonly amount = { value: 0 }
  private readonly buffers = [0, 1].map(
    () =>
      new THREE.WebGLRenderTarget(SIZE, SIZE, {
        type: THREE.HalfFloatType,
        depthBuffer: false,
      }),
  )
  private readonly camera = new THREE.Camera()
  private readonly drop = new THREE.Vector3()
  private readonly quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        water: this.height,
        drop: { value: this.drop },
        cell: { value: 1 / SIZE },
      },
      vertexShader: /* glsl */ `
        varying vec2 at;
        void main() {
          at = uv;
          gl_Position = vec4(position.xy, 0., 1.);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 at;
        uniform sampler2D water;
        uniform vec3 drop;
        uniform float cell;
        void main() {
          vec2 h = texture2D(water, at).rg;
          vec2 dx = vec2(cell, 0.);
          float around = texture2D(water, at + dx).r + texture2D(water, at - dx).r
            + texture2D(water, at + dx.yx).r + texture2D(water, at - dx.yx).r;
          float next = h.x + .974 * (h.x - h.y) + .36 * (around - 4. * h.x);
          vec2 delta = (at - drop.xy) * 32.;
          float r = dot(delta, delta);
          next += drop.z * (1. - r) * exp(-r);
          gl_FragColor = vec4(next, h.x, 0., 1.);
        }`,
    }),
  )
  private remaining = 0
  private ticks = 0
  private write = 0

  splash(x: number, z: number) {
    if (x < 0 || x > 1 || z < 0 || z > 1) return false
    this.drop.set(x, z, 1)
    this.remaining = LIFE
    return true
  }

  update(renderer: THREE.WebGLRenderer, dt: number, enabled: boolean) {
    if (!this.remaining) return
    this.remaining = enabled ? Math.max(0, this.remaining - dt) : 0
    if (!this.remaining) {
      this.amount.value = this.ticks = this.drop.z = 0
      this.height.value = null
      return
    }
    // With no texture bound, the first step samples a flat black surface.
    this.ticks += Math.min(3, dt * HZ)
    if (this.ticks < 1 - 1e-8) return
    const previous = renderer.getRenderTarget()
    while (this.ticks >= 1 - 1e-8) {
      const target = this.buffers[this.write]
      renderer.setRenderTarget(target)
      renderer.render(this.quad, this.camera)
      this.height.value = target.texture
      this.drop.z = 0
      this.write = 1 - this.write
      this.ticks--
    }
    renderer.setRenderTarget(previous)
    this.amount.value = Math.min(1, this.remaining * 2)
  }

  dispose() {
    this.quad.geometry.dispose()
    this.quad.material.dispose()
    for (const buffer of this.buffers) buffer.dispose()
  }
}
