import type { Object3D, Quaternion } from 'three'
import { foot, type Board, type Point } from '../logic/board'
import { reach } from '../logic/game'
import type { Palette } from '../palettes'
import { ease, type Effects } from './effects'
import { between, up, type openEdge } from './route'

/** Short wordless signs on the board. Each one starts at `now`. */
export function createCues(
  effects: Effects,
  colors: Palette,
  /** Behind and in front of Wink. */
  {
    world,
    front,
    facing,
  }: { world: Object3D; front: Object3D; facing: Quaternion },
) {
  return {
    /** Lights the joined edges and sends a spark along the new route. */
    join(
      now: number,
      scene: Board,
      robot: number,
      fresh: (readonly [number, number])[],
      reduced: boolean,
    ) {
      const routes = reach(scene, robot)
      let route: readonly number[] = []
      for (const pair of fresh) {
        const [a, b] = pair
        const edge = scene.edges[a].find(({ to }) => to === b)!
        const alongX = edge.exit[0] === scene.points[a][0]
        // White alone does not show on a pale top, so it has an accent rim.
        for (const [color, size] of [
          [colors.accent, 0.34],
          ['#ffffff', 0.16],
        ] as const)
          effects.play('board', 'bar', color, world, now, 300, (t, bar) => {
            const wide = size * (1 - t / 2)
            bar.at(up(edge.exit, 0.02), alongX ? [1, 1, wide] : [wide, 1, 1])
            bar.fade(1 - t ** 3)
          })
        const routeTo = [a, b]
          .map((tile) => routes.get(tile) ?? [])
          .sort((x, y) => y.length - x.length)[0]
        if (routeTo.length > route.length) route = routeTo
        else if (!route.length) route = pair
      }
      if (reduced || route.length < 2) return
      const legs = route.length - 1
      for (const [color, size] of [
        [colors.accent, 0.46],
        ['#ffffff', 0.27],
      ] as const)
        effects.play(
          'board',
          'spark',
          color,
          world,
          now,
          legs * 110 + 120,
          (t, spark) => {
            const d = Math.min(t * legs, legs - 1e-6)
            const i = Math.floor(d)
            spark.at(
              up(foot(scene, route[i], route[i + 1], d - i), 0.12),
              size * ease.bump(t * 0.9 + 0.1),
            )
            spark.mesh.quaternion.copy(facing)
            spark.mesh.rotateZ(t * legs)
            spark.fade(1)
          },
        )
    },
    /** Dots run from a pad to its handle. */
    wire(now: number, from: Point, to: Point) {
      for (let k = 0; k < 6; k++)
        effects.play(
          'board',
          'dot',
          colors.accent,
          front,
          now + k * 35,
          210,
          (t, dot) => {
            const at = (k + ease.out(t)) / 6
            dot.at(
              [0, 1, 2].map((c) =>
                between(from[c], to[c], at),
              ) as unknown as Point,
              0.09 * ease.bump(t * 0.8 + 0.2),
            )
            dot.fade(1)
          },
        )
    },
    refused(now: number, at: Point) {
      effects.play(
        'feedback',
        'ripple',
        colors.accent,
        world,
        now,
        320,
        (t, ring) => {
          ring.at(at, 0.35 + 0.25 * ease.out(t))
          ring.fade(0.8 * (1 - t))
        },
      )
    },
    touched(now: number, target: Point) {
      effects.play(
        'feedback',
        'ripple',
        colors.wall[1],
        world,
        now,
        500,
        (t, ring) => {
          ring.at(up(target, 0.02), 0.12 + 0.3 * ease.out(t))
          ring.fade(0.9 * (1 - t))
        },
      )
    },
    /** Dots fall into the gap at an open edge. */
    gap(now: number, edge: ReturnType<typeof openEdge>) {
      for (let k = 0; k < 3; k++)
        effects.play(
          'feedback',
          'dot',
          colors.path[0],
          front,
          now + k * 90,
          320,
          (t, dot) => {
            const far = 0.1 + 0.18 * k + t * 0.08
            dot.at(
              [
                edge.at[0] + edge.out[0] * far,
                edge.at[1] + 0.08 - 0.7 * t * t,
                edge.at[2] + edge.out[1] * far,
              ],
              0.07,
            )
            dot.fade(1 - t ** 3)
          },
        )
    },
    /** Still replacement for a drop. */
    mark(now: number, at: Point) {
      effects.play(
        'hint',
        'ripple',
        '#5cc6e8',
        world,
        now,
        Infinity,
        (_, ring) => ring.at(up(at, 0.02), 0.36),
      )
    },
    /** Two drops jump up where a foot meets the water. */
    splash(now: number, [x, y, z]: Point) {
      for (const side of [-1, 1])
        effects.play('board', 'dot', '#dff6ff', front, now, 200, (t, dot) => {
          const out = 0.12 + 0.16 * t
          dot.at(
            [x + side * out, y + 0.05 + 0.15 * ease.bump(t), z - side * out],
            0.045 * (1 - t * 0.4),
          )
          dot.fade(1)
        })
    },
    drip(now: number, at: Point) {
      effects.play('hint', 'drop', '#8be3ff', front, now, 300, (t, drop) => {
        drop.at(up(at, 0.06 + 1.5 * (1 - t * t)), 0.1)
        drop.fade(Math.min(1, t * 5))
      })
      effects.play(
        'hint',
        'ripple',
        '#5cc6e8',
        world,
        now + 290,
        420,
        (t, ring) => {
          ring.at(up(at, 0.02), 0.1 + 0.32 * ease.out(t))
          ring.fade(1 - t)
        },
      )
    },
  }
}
