import { level, row, one, stone, water } from './build.ts'

/** One gap by a stem, one by the look. */
export const pipe = level('pipe', {
  start: [0, 0, -2],
  goal: [4, 6, 2],
  pot: [5, 6, 2],
  look: { yaw: -130, pitch: 28 },
  parts: { lily: { kind: 'lily', rise: 2 } },
  blocks: [
    one([-1, 0, 0], 'w', { spring: true }),
    one([0, 0, 0], 'w'),
    row([0, 0, -1], [0, 0, -2]),
    row([3, 2, -2], [4, 2, -2], 'w'),
    one([4, 2, -1], 'w'),
    one([2, 4, 1], 'w'),
    one([2, 4, 2], 'o'),
    one([2, 4, 2], 'p', { part: 'lily' }),
    one([2, 4, 3]),
    row([3, 6, 2], [4, 6, 2]),
    one([5, 6, 2], 'g'),
  ],
  ends: [
    water('bud', [0, 0, 0], '+x', { bud: true, stand: [0, 0, -1] }),
    water('b', [3, 2, -2], '-x'),
    water('c', [4, 2, -1], '+z'),
    water('d', [2, 4, 1], '-z'),
    stone('e', [0, 0, -2], '+x'),
    stone('f', [2, 4, 3], '-x'),
  ],
})
