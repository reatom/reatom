/** Finds looks for the start of a garden. `node tools/looks.ts [garden]` */
import { levels } from '../src/levels/index.ts'
import {
  angleBetween,
  directionOf,
  place,
  shown,
  startOf,
  views,
} from '../src/rules.ts'

for (const level of levels) {
  if (process.argv[2] && level.id !== process.argv[2]) continue
  const state = startOf(level)
  const { boxes, tiles } = place(level, state)
  const list = views(level, state)
  const found: { yaw: number; pitch: number; score: number }[] = []
  for (let yaw = -180; yaw < 180; yaw += 5) {
    for (const pitch of [24, 28, 32, 36, 40]) {
      const d = directionOf({ yaw, pitch })
      const floor = (center: readonly [number, number, number]) =>
        shown(boxes, center, d)
      const spots = [
        tiles.get(state.at)!.center,
        ...[level.goal, level.pot].map(
          (p) => [p[0], p[1] + 0.5, p[2]] as const,
        ),
      ].map(floor)
      if (Math.min(...spots) < 0.9) continue
      const away = Math.min(
        180,
        ...list.map((v) => angleBetween(v.direction, d)),
      )
      if (away < 28) continue
      // The more ways are clear, the better.
      const all = [...tiles.values()].map((t) => floor(t.center))
      const clear = all.reduce((a, b) => a + b, 0) / all.length
      found.push({ yaw, pitch, score: clear - Math.abs(away - 55) / 400 })
    }
  }
  found.sort((a, b) => b.score - a.score)
  console.log(
    level.id,
    'now',
    level.look.yaw,
    level.look.pitch,
    '| best',
    found
      .slice(0, 5)
      .map((f) => `${f.yaw}/${f.pitch} ${f.score.toFixed(2)}`)
      .join('  '),
  )
}
