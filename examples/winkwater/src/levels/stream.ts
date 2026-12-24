import { level, row, one, water } from './build.ts'

/** Water uses joints, too. It lifts the leaf under Wink. */
export const stream = level('stream', {
  start: [5, 2, -3],
  goal: [5, 4, -1],
  pot: [5, 4, 0],
  look: { yaw: 75, pitch: 26 },
  parts: { lily: { kind: 'lily', rise: 2 } },
  blocks: [
    one([-1, 0, 0], 'w', { spring: true }),
    one([0, 0, 0], 'w'),
    one([4, 2, -3], 'w'),
    one([5, 2, -3], 'o'),
    one([5, 2, -3], 'p', { part: 'lily' }),
    row([5, 4, -2], [5, 4, -1]),
    one([5, 4, 0], 'g'),
  ],
  ends: [water('a', [0, 0, 0], '+x'), water('b', [4, 2, -3], '-x')],
})
