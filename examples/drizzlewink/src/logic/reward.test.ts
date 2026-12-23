import { Group, Quaternion } from 'three'
import { expect, test } from 'vitest'
import { levels } from '../levels'
import { palettes } from '../palettes'
import { buildFigures } from '../view/figure'
import { board } from './board'
import { initial, legalMoves } from './game'

for (const [i, level] of levels.entries()) {
  if (!(level.trail?.loops ?? level.water)?.length) continue
  test(level.name + ' cannot be won without starting the figure reward', () => {
    // Use the reward trigger itself, without a renderer.
    const figures = buildFigures(
      level,
      palettes[i],
      new Quaternion(),
      Array.from({ length: level.mechanisms.length + 1 }, () => new Group()),
    )
    const seen = new Set<string>()
    const queue = [initial(level)]
    for (const state of queue) {
      const key = [state.robot, ...state.poses].join()
      if (seen.has(key)) continue
      seen.add(key)
      const scene = board(level, state.poses)
      figures.check(scene, 0)
      if (figures.sources.length) continue
      expect(state.robot).not.toBe(level.goal)
      for (const move of legalMoves(level, state, scene)) queue.push(move.after)
    }
  })
}
