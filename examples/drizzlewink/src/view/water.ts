import * as T from 'three'
import type { Point } from '../logic/board'
import type { Palette } from '../palettes'
import { LIFT, stairFrame, TREADS } from './blocks'
import { mix } from './color'
import { clamp } from './effects'
import type { Loop, LoopView, Uniforms, Way } from './figure'
import { addMesh, brush, paint } from './mesh'

const WET = '#4db9e6'
const FOAM = '#dff6ff'
const HALF = 0.17
const SHEET = 0.24
const RISE_ABOVE = 2.5 * LIFT
/** Dashes per tile must be a whole number, so that a loop has no seam. */
const PERIOD = 0.5

const vertexShader = /* glsl */ `
attribute vec4 dry, wet;
attribute vec4 flow;
varying vec3 dryColor, wetColor;
varying vec4 at;
void main() {
  dryColor = dry.rgb;
  wetColor = wet.rgb;
  at = flow;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`

// at: place in the loop, distance along the stream, distance across, dashes.
const fragmentShader = /* glsl */ `
uniform float fill, wetness, time;
uniform bool sheet;
varying vec3 dryColor, wetColor;
varying vec4 at;
float dash(float along, float across, float width) {
  float x = fwidth(across), y = fwidth(at.y);
  float p = fract(along / ${PERIOD}) * ${PERIOD};
  return (1. - smoothstep(width - x, width + x, abs(across)))
    * smoothstep(0., y, p) * (1. - smoothstep(.24 - y, .24, p));
}
void main() {
  float water = wetness * (1. - smoothstep(fill - .15, fill, at.x));
  float foam = 0.;
  if (sheet) {
    float along = at.y - time * 1.5;
    foam = at.w * (dash(along, at.z + .15, .02)
      + dash(along + .21, at.z, .02)
      + dash(along + .1, at.z - .15, .02));
  } else if (at.w > .5) {
    float along = at.y - time;
    // Arrow shaped ripples show the way of the stream, also at a glance.
    float ripple = fract((along + abs(at.z) * 1.1) * 4.);
    foam = .3 * smoothstep(.55, .75, ripple) * (1. - smoothstep(.85, 1., ripple));
    foam = max(foam, dash(along, at.z, .027));
  }
  vec3 color = mix(wetColor, vec3(${[1, 3, 5]
    .map((i) => (parseInt(FOAM.slice(i, i + 2), 16) / 255).toFixed(4))
    .join()}), clamp(foam, 0., 1.));
  gl_FragColor = sheet
    ? vec4(color, water)
    : vec4(mix(dryColor, color, water), 1.);
}`

function material(shared: Uniforms, sheet: boolean) {
  return new T.ShaderMaterial({
    uniforms: { ...shared, sheet: { value: sheet } },
    vertexShader,
    fragmentShader,
    transparent: sheet,
    depthWrite: !sheet,
  })
}

/** Collects strips of water with their place in the loop. */
function stream() {
  const position: number[] = []
  const colors: Record<'dry' | 'wet', number[]> = { dry: [], wet: [] }
  const flow: number[] = []
  const rgb = (color: string) => [
    ...[1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)),
    255,
  ]
  return {
    /** Corners: start and end on one side, end and start on the other. */
    strip(
      corners: readonly Point[],
      {
        dry,
        wet = WET,
        order: [o0, o1],
        along: [a0, a1] = [o0, o1],
        half = HALF,
        dashes = true,
      }: {
        dry: string
        wet?: string
        order: Way
        along?: Way
        half?: number
        dashes?: boolean
      },
    ) {
      const data = [
        [o0, a0, -half],
        [o1, a1, -half],
        [o1, a1, half],
        [o0, a0, half],
      ]
      for (const k of [0, 1, 2, 0, 2, 3]) {
        position.push(...corners[k])
        flow.push(...data[k], dashes ? 1 : 0)
        colors.dry.push(...rgb(dry))
        colors.wet.push(...rgb(wet))
      }
    },
    build() {
      const geometry = new T.BufferGeometry()
      geometry.setAttribute(
        'position',
        new T.Float32BufferAttribute(position, 3),
      )
      geometry.setAttribute('flow', new T.Float32BufferAttribute(flow, 4))
      for (const name of ['dry', 'wet'] as const)
        geometry.setAttribute(
          name,
          new T.Uint8BufferAttribute(colors[name], 4, true),
        )
      return geometry
    },
  }
}

/** Channels in the tops and falls on the towers. */
export function buildWater(
  { stops, uniforms }: Loop,
  colors: Palette,
  parents: readonly T.Object3D[],
): LoopView {
  const bed = colors.path[1]
  const step = mix(bed, '#1b1024', 0.15)
  const streams = new Map<number, ReturnType<typeof stream>>()
  const falls = stream()
  const splashes: { group: T.Group; at: number }[] = []
  for (const { p, dir, owner, into, out, at: k, enter, fall } of stops) {
    if (!streams.has(owner)) streams.set(owner, stream())
    const { strip } = streams.get(owner)!
    if (dir) {
      const at = stairFrame({ p, dir })
      const climbs = out[0] === dir[0] && out[1] === dir[2]
      const order = (s: number) => (climbs ? k - 0.5 + s : k + 0.5 - s)
      for (let t = 0; t <= TREADS; t++) {
        const [s, h] = [t / TREADS, t / 5]
        const front = s - RISE_ABOVE - (t === TREADS ? 3 * LIFT : 0)
        const top = h + 0.2 + RISE_ABOVE + (t === TREADS ? 2 * LIFT : 0)
        strip(
          [
            at(front, h, HALF),
            at(front, h, -HALF),
            at(front, top, -HALF),
            at(front, top, HALF),
          ],
          {
            dry: step,
            wet: FOAM,
            order: [order(s), order(s)],
            dashes: false,
          },
        )
        if (t === TREADS) break
        const [end, y] = [s + 1 / TREADS, h + 0.2 + RISE_ABOVE]
        strip(
          [
            at(front, y, -HALF),
            at(end, y, -HALF),
            at(end, y, HALF),
            at(front, y, HALF),
          ],
          { dry: bed, order: [order(s), order(end)] },
        )
      }
    } else {
      const y = p[1] + RISE_ABOVE
      const arm = (
        [dx, dz]: Way,
        s0: number,
        s1: number,
        order: Way,
        dashes = true,
      ) => {
        const at = (s: number, w: number): Point => [
          p[0] + dx * s + dz * w,
          y,
          p[2] + dz * s - dx * w,
        ]
        const corners = [
          at(s0, -HALF),
          at(s1, -HALF),
          at(s1, HALF),
          at(s0, HALF),
        ]
        strip(corners, { dry: bed, order, dashes })
      }
      // A little longer than the tile, to close hairlines at a joint.
      const edge = 0.51
      const [ix, iz] = into
      const straight = ix === -out[0] && iz === -out[1]
      arm([-ix, -iz], -edge, 0, [enter - 0.5, enter])
      if (!straight) arm([-ix, -iz], 0, HALF, [k, k + HALF], false)
      const start = straight ? 0 : HALF
      arm(out, start, edge, [k + start, k + 0.5])
    }
    if (fall) {
      // In world space: a fall exists only in the closed pose.
      const [x, y, z] = fall.from
      const [dx, dz] = fall.out
      const at = (s: number, h: number, w: number): Point => [
        x + dx * s + dz * w,
        y + h,
        z + dz * s - dx * w,
      ]
      const [a, b, face] = [k + 0.5, k + 1.5, 0.525]
      const top = 2 * RISE_ABOVE
      falls.strip(
        [
          at(0.46, top, -SHEET),
          at(face, top, -SHEET),
          at(face, top, SHEET),
          at(0.46, top, SHEET),
        ],
        { dry: WET, order: [a, a], half: SHEET, dashes: false },
      )
      falls.strip(
        [
          at(face, top, -SHEET),
          at(face, -fall.height, -SHEET),
          at(face, -fall.height, SHEET),
          at(face, top, SHEET),
        ],
        { dry: WET, order: [a, b], half: SHEET, along: [0, fall.height] },
      )
      const foam = brush()
      for (const [w, h, s, r] of [
        [-0.2, 0.03, 0.66, 0.1],
        [0, 0.06, 0.64, 0.13],
        [0.2, 0.03, 0.66, 0.1],
        [0.07, 0.01, 0.78, 0.09],
      ])
        foam.ball(at(s, h - fall.height, w), r, [
          '#ffffff',
          FOAM,
          mix(FOAM, WET, 0.35),
        ])
      const group = new T.Group()
      addMesh(group, foam, paint())
      parents[0].add(group)
      splashes.push({ group, at: b })
    }
  }
  for (const [owner, { build }] of streams)
    parents[owner].add(new T.Mesh(build(), material(uniforms, false)))
  const sheet = new T.Mesh(falls.build(), material(uniforms, true))
  parents[0].add(sheet)
  return {
    flows: true,
    frame() {
      const { wetness, fill } = uniforms
      sheet.visible = wetness.value > 0
      for (const { group, at } of splashes)
        group.visible = wetness.value * clamp((fill.value - at) * 2) > 0.4
    },
  }
}
