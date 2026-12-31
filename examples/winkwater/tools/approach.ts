/**
 * How well a player sees the two ends on the way into each view. `node
 * tools/approach.ts [garden]` prints the worst of both floors, from 0 to 9, for
 * looks from 40 degrees left to 40 degrees right.
 */
import { levels } from '../src/levels/index.ts'
import {
  approachOf,
  lookOf,
  place,
  see,
  solve,
  startOf,
  views,
} from '../src/rules.ts'

for (const level of levels) {
  if (process.argv[2] && level.id !== process.argv[2]) continue
  console.log(level.id)
  const { moves, states } = solve(level)
  for (const move of moves ?? []) {
    if (move.kind !== 'turn') continue
    const state = states.find((s) =>
      views(level, s).some((v) => v.direction.join() === move.to.join()),
    )!
    const view = views(level, state).find(
      (v) => v.direction.join() === move.to.join(),
    )!
    const { boxes, ends } = place(level, see(level, state, null))
    const { yaw, pitch } = lookOf(move.to)
    for (const joint of view.joints) {
      const row = approachOf(boxes, ends, joint)
      console.log(
        `  ${Math.round(yaw)}/${Math.round(pitch)} ${(joint.a + '-' + joint.b).padEnd(10)}`,
        row.map((k) => Math.round(k * 9)).join(' '),
      )
    }
  }
}
void startOf
