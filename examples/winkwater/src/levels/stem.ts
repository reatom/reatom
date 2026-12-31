import { level, one, row, water } from './build.ts'

/**
 * One stream over two gaps that never close in the same view. Water makes the
 * bud grow, and the stem holds the first gap after the turn.
 */
export const stem = level('stem', {
  start: [0, 4, 2],
  goal: [2, 6, 2],
  pot: [3, 6, 2],
  look: { yaw: 5, pitch: 26 },
  parts: { lily: { kind: 'lily', rise: 2 } },
  blocks: [
    one([-1, 0, 0], 'w', { spring: true }),
    one([0, 0, 0], 'w'),
    one([3, 2, -2], 'w'),
    one([0, 4, 1], 'w'),
    one([0, 4, 2], 'o'),
    one([0, 4, 2], 'p', { part: 'lily' }),
    row([1, 6, 2], [2, 6, 2]),
    one([3, 6, 2], 'g'),
  ],
  ends: [
    water('a', [0, 0, 0], '+x', { bud: true }),
    water('b', [3, 2, -2], '-x'),
    water('c', [3, 2, -2], '+z'),
    water('d', [0, 4, 1], '-z'),
  ],
})
