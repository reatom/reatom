import { level, one, row, water } from './build.ts'

/** Water waits in a cup while the player looks for another view. */
export const cup = level('cup', {
  start: [-1, 4, -1],
  goal: [3, 4, -1],
  pot: [4, 4, -1],
  look: { yaw: -50, pitch: 30 },
  parts: { fern: { kind: 'fern' } },
  blocks: [
    one([-1, 0, 0], 'w', { spring: true }),
    one([0, 0, 0], 'w'),
    one([3, 2, 3], 'c', { in: 'b', out: 'c' }),
    one([1, 4, 0], 'r', { feeds: 'fern' }),
    row([-1, 4, -1], [0, 4, -1]),
    one([1, 4, -1], 'p', { part: 'fern' }),
    row([2, 4, -1], [3, 4, -1]),
    one([4, 4, -1], 'g'),
  ],
  ends: [
    water('a', [0, 0, 0], '+x'),
    water('b', [3, 2, 3], '-x'),
    water('c', [3, 2, 3], '-z'),
    water('d', [1, 4, 0], '+z'),
  ],
})
