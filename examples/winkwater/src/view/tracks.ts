import * as THREE from 'three'

import type { Level } from '../rules.ts'

const COUNT = 16
const DRY = 3.2

/** A print can straddle two different islands. Clip each half to its own stone. */
export class Tracks {
  private cursor = 0
  private readonly marks = Array.from({ length: COUNT }, () => ({
    tile: 0,
    offset: new THREE.Vector3(),
    turn: new THREE.Quaternion(),
    wet: 0,
  }))
  private readonly floor = new THREE.InstancedBufferAttribute(
    new Float32Array(COUNT * 3),
    3,
  )
  private readonly matrix = new THREE.Matrix4()
  readonly mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.36, 0.46).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec3 floorMark;
        varying vec2 sole, edge;
        varying float wet;
        void main() {
          vec4 p = instanceMatrix * vec4(position, 1.);
          edge = p.xz - floorMark.xy;
          wet = floorMark.z;
          sole = uv * 2. - 1.;
          gl_Position = projectionMatrix * modelViewMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 sole, edge;
        varying float wet;
        void main() {
          if (max(abs(edge.x), abs(edge.y)) > .495) discard;
          float d = length(sole * vec2(1. + .14 * sole.y, 1.));
          float mask = 1. - smoothstep(.72, .98, d);
          float glint = smoothstep(.48, .67, d) * smoothstep(.1, .6, sole.x);
          vec3 colour = mix(vec3(.016, .27, .39), vec3(.6, .95, 1.), glint * wet);
          gl_FragColor = vec4(colour, mask * wet * .78);
          #include <colorspace_fragment>
        }`,
    }),
    COUNT,
  )

  constructor() {
    this.mesh.geometry.setAttribute('floorMark', this.floor)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
  }

  reset() {
    for (const mark of this.marks) mark.wet = 0
    this.mesh.visible = false
    this.cursor = 0
  }

  stamp(
    level: Level,
    tile: number,
    offset: THREE.Vector3,
    turn: THREE.Quaternion,
  ) {
    const { type, part } = level.blocks[tile]
    if (type !== 'p' || (part && level.parts[part].kind !== 'lift')) return
    if (Math.max(Math.abs(offset.x), Math.abs(offset.z)) > 0.73) return
    const mark = this.marks[this.cursor++ % COUNT]
    mark.tile = tile
    mark.offset.copy(offset)
    // Stay just above the paving stones, including the raised inlays.
    mark.offset.y = part ? 0.004 : 0.016
    mark.turn.copy(turn)
    mark.wet = 1
  }

  update(dt: number, floorOf: (tile: number) => THREE.Vector3) {
    let n = 0
    for (const mark of this.marks) {
      mark.wet = Math.max(0, mark.wet - dt / DRY)
      if (!mark.wet) continue
      const floor = floorOf(mark.tile)
      this.floor.setXYZ(n, floor.x, floor.z, mark.wet)
      this.matrix.makeRotationFromQuaternion(mark.turn)
      this.matrix.setPosition(floor.add(mark.offset))
      this.mesh.setMatrixAt(n++, this.matrix)
    }
    this.mesh.visible = n > 0
    this.mesh.count = n
    if (n) this.floor.needsUpdate = this.mesh.instanceMatrix.needsUpdate = true
  }

  dispose() {
    this.mesh.dispose()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
