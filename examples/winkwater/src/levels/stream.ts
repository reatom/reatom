import { level, row, one, water } from './build.ts'

/** Water uses joints, too. It lifts the leaf under Wink. */
export const stream = level('stream', {
  start: [5, 3, 4],
  goal: [7, 5, 4],
  pot: [8, 5, 4],
  look: { yaw: -10, pitch: 30 },
  parts: { lily: { kind: 'lily', rise: 2 } },
  blocks: [
    one([-1, 0, 0], 'w', { spring: true }),
    one([0, 0, 0], 'w'),
    one([4, 3, 4], 'w'),
    one([5, 3, 4], 'o'),
    one([5, 3, 4], 'p', { part: 'lily' }),
    row([6, 5, 4], [7, 5, 4]),
    one([8, 5, 4], 'g'),
  ],
  ends: [water('a', [0, 0, 0], '+x'), water('b', [4, 3, 4], '-x')],
})
