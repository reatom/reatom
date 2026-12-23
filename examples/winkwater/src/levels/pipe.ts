import { level, row, one, stone, water } from './build.ts'

/** One gap by a stem, one by the look. */
export const pipe = level('pipe', {
  start: [-1, 0, 1],
  goal: [4, 6, 4],
  pot: [5, 6, 4],
  look: { yaw: -150, pitch: 30 },
  parts: { lily: { kind: 'lily', rise: 2 } },
  blocks: [
    one([-1, 0, 0], 'w', { spring: true }),
    one([0, 0, 0], 'w'),
    row([-1, 0, 1], [0, 0, 1]),
    row([3, 2, -3], [4, 2, -3], 'w'),
    one([4, 2, -2], 'w'),
    one([2, 4, 3], 'w'),
    one([2, 4, 4], 'o'),
    one([2, 4, 4], 'p', { part: 'lily' }),
    one([1, 4, 4]),
    row([3, 6, 4], [4, 6, 4]),
    one([5, 6, 4], 'g'),
  ],
  ends: [
    water('bud', [0, 0, 0], '+x', { bud: true, stand: [0, 0, 1] }),
    water('b', [3, 2, -3], '-x'),
    water('c', [4, 2, -2], '+z'),
    water('d', [2, 4, 3], '-z'),
    stone('e', [-1, 0, 1], '+z'),
    stone('f', [1, 4, 4], '-z'),
  ],
})
