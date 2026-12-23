import * as T from 'three'
import type { Level, Point } from '../logic/board'
import type { Palette } from '../palettes'
import { LIFT } from './blocks'
import { flat, mix } from './color'
import type { Lights } from './lights'
import { matrix } from './mesh'

const DARK = '#1d2a33'
const LIT = '#ffe08a'
/** Left and right face of each colored storey, from the ground. */
const STOREYS = [
  ['#e0703f', '#a8472b'],
  ['#f6cf6a', '#c39a3e'],
  ['#46aaa1', '#2c7a74'],
  ['#ef8f6f', '#b75f47'],
]
/** The storeys are a little grey, so that the blue door and its line win. */
const CALM = '#b9a792'

/**
 * Storeys of a tower: windows and a door, port holes, or colored planters. The
 * path tile on top of the tower is a storey too. The windows light up from the
 * ground to the roof while the line fills.
 */
export function dressHouse(
  level: Level,
  colors: Palette,
  length: number,
  { b, mark }: Lights,
) {
  const key = (p: Point) => p.join()
  const taken = new Set(
    [...level.tiles, ...level.solids.map((s) => s.p)].map(key),
  )
  const storeys = level.solids.filter(({ kind }) =>
    ['house', 'door', 'port', 'storey', 'bluedoor'].includes(kind),
  )
  const kinds = new Map(storeys.map(({ p, kind }) => [key(p), kind]))
  const roofs = level.tiles.flatMap((p) => {
    const kind = kinds.get(key([p[0], p[1] - 1, p[2]]))
    return kind
      ? [
          {
            p,
            kind:
              kind === 'door'
                ? ('house' as const)
                : kind === 'bluedoor'
                  ? ('storey' as const)
                  : kind,
            roof: true,
          },
        ]
      : []
  })
  const all = [...storeys.map((s) => ({ ...s, roof: false })), ...roofs]
  const floors = [...new Set(all.map(({ p }) => p[1]))].sort((x, y) => x - y)

  for (const { p, kind, roof } of all)
    for (const [dx, dz] of [
      [0, 1],
      [1, 0],
    ]) {
      const [x, y, z] = p
      if (taken.has(key([x + dx, y, z + dz]))) continue
      const right = dx > 0
      // The cap of a path tile needs the upper part of its side.
      const shift = roof ? 0.07 : 0
      const at = (u: number, v: number, out: number): Point => [
        x + dx * (0.5 + out) + dz * u,
        y - 1 + v - (v > 0.12 && kind !== 'storey' ? shift : 0),
        z + dz * (0.5 + out) - dx * u,
      ]
      const rect = (
        [u0, u1]: readonly [number, number],
        [v0, v1]: readonly [number, number],
        color: string,
        layer: number,
      ) => {
        const out = (2 + layer) * LIFT
        b.quad(
          [at(u0, v0, out), at(u1, v0, out), at(u1, v1, out), at(u0, v1, out)],
          flat(color),
        )
      }
      const circle = (
        radius: number,
        color: string,
        layer: number,
        v = 0.55,
        u = 0,
      ) =>
        b.add(
          new T.CircleGeometry(radius, 28),
          flat(color),
          matrix(at(u, v, (2 + layer) * LIFT), {
            rotate: [0, right ? Math.PI / 2 : 0, 0],
          }),
        )
      mark(0)
      const floor = floors.indexOf(y)
      const order = (length * (floor + 1)) / (floors.length + 0.5)
      if (kind === 'storey' || kind === 'bluedoor') {
        const color = mix(STOREYS[floor % 4][+right], CALM, 0.24)
        const cream = right ? '#dfcfb2' : '#fff6e2'
        const top = roof ? 0.8 : 1
        rect([-0.5 - LIFT, 0.5 + LIFT], [0, top], color, -1)
        for (let i = 0; i < 4; i++)
          rect(
            [i / 4 - 0.44, i / 4 - 0.33],
            [0, 0.76],
            mix(color, '#ffffff', 0.08),
            -0.5,
          )
        rect([-0.5, 0.5], [0.74, 0.8], mix(color, '#120d20', 0.32), 0)
        if (!roof) rect([-0.5, 0.5], [0.79, 1], mix(color, '#ffffff', 0.38), 0)
        if (kind === 'bluedoor' && right) {
          rect([-0.41, 0.41], [0, 0.98], '#fff4da', 1)
          rect([-0.3, 0.3], [0, 0.88], '#2558c4', 2)
          circle(0.05, '#ffd447', 3, 0.3, 0.2)
          mark(order, { lit: '#ffe9a0' })
          rect([-0.22, -0.03], [0.42, 0.78], '#16357a', 3)
          rect([0.03, 0.22], [0.42, 0.78], '#16357a', 3)
          continue
        }
        circle(0.265, cream, 1, 0.38)
        mark(order, { lit: right ? '#f3dc90' : '#fff0a8' })
        circle(0.2, '#33405c', 2, 0.38)
        continue
      }
      if (kind === 'port') {
        const pale = mix(colors.path[right ? 2 : 1], '#ffffff', 0.12)
        rect([-0.5, 0.5], [0, 0.1], pale, 0)
        circle(0.25, pale, 1)
        circle(0.175, '#241a30', 2)
        circle(0.05, mix('#241a30', '#ffffff', 0.35), 3, 0.62, -0.07)
        continue
      }
      const frame = right ? '#cdbb9d' : '#f1e3c6'
      const clay = right ? '#9a4a34' : '#c0643f'
      rect([-0.5, 0.5], [0, 0.1], frame, 0)
      if (kind === 'door' && !right) {
        rect([-0.33, 0.33], [0, 0.9], frame, 1)
        rect([-0.25, 0.25], [0, 0.82], '#d8503c', 2)
        circle(0.045, '#ffe9c7', 3, 0.32, 0.17)
        mark(order, { lit: LIT })
        rect([-0.2, -0.03], [0.44, 0.74], DARK, 3)
        rect([0.03, 0.2], [0.44, 0.74], DARK, 3)
        continue
      }
      rect([-0.28, 0.28], [0.26, 0.85], frame, 1)
      rect([-0.33, 0.33], [0.2, 0.28], clay, 2)
      mark(order, { lit: right ? mix(LIT, '#c98a3a', 0.3) : LIT })
      for (const [u0, u1] of [
        [-0.21, -0.03],
        [0.03, 0.21],
      ] as const)
        for (const [v0, v1] of [
          [0.33, 0.53],
          [0.58, 0.78],
        ] as const)
          rect([u0, u1], [v0, v1], DARK, 2)
    }
}
