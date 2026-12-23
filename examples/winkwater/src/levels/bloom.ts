import { level, row, one, stone, water } from './build.ts'

/** The order: first lift, then grow. */
export const bloom = level('bloom', {
  start: [-1, 0, -1],
  goal: [4, 6, -4],
  pot: [5, 6, -4],
  look: { yaw: -65, pitch: 32 },
  parts: {
    lily: { kind: 'lily', rise: 2 },
    bamboo: { kind: 'lift', pace: 2, max: 1 },
  },
  blocks: [
    one([-1, 0, 0], 'w', { spring: true }),
    one([0, 0, 0], 'w'),
    row([-1, 0, -1], [0, 0, -1]),
    row([4, 0, 2], [5, 0, 2], 'w', { part: 'bamboo' }),
    one([5, 0, 1], 'w', { part: 'bamboo' }),
    one([2, 4, -3], 'w'),
    one([2, 4, -4], 'o'),
    one([2, 4, -4], 'p', { part: 'lily' }),
    one([1, 4, -4]),
    row([3, 6, -4], [4, 6, -4]),
    one([5, 6, -4], 'g'),
  ],
  ends: [
    water('bud', [0, 0, 0], '+x', { bud: true, stand: [0, 0, -1] }),
    water('b', [4, 0, 2], '-x', { part: 'bamboo' }),
    water('c', [5, 0, 1], '-z', { part: 'bamboo' }),
    water('d', [2, 4, -3], '+z'),
    stone('e', [-1, 0, -1], '-z'),
    stone('f', [1, 4, -4], '+z'),
  ],
})
