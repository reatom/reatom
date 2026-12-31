import { level, one, row, stone, water } from './build.ts'

/**
 * Ride the bamboo to the first crossing. The last look joins both the butterfly
 * and the high path, so Wink can cross the petals in one walk.
 */
export const mega = level('mega', {
  start: [-2, 4, 3],
  goal: [-3, 9, 0],
  pot: [-3, 9, -1],
  look: { yaw: 25, pitch: 33 },
  parts: {
    bamboo: { kind: 'lift', pace: 2, max: 1 },
    lily: { kind: 'lily', rise: 3 },
    petal: { kind: 'petal' },
  },
  blocks: [
    one([-2, 4, 3], 'p', { part: 'bamboo' }),
    one([-1, 0, 0], 'w', { spring: true }),
    one([0, 0, 0], 'w'),
    row([4, 2, 1], [5, 2, 1], 'w'),
    one([5, 2, 0], 'w'),
    one([2, 4, -3], 'w'),
    one([2, 4, -4], 'o'),
    one([2, 4, -4], 'p', { part: 'lily' }),
    one([1, 4, -4]),
    one([3, 7, -4]),
    one([3, 7, -3], 'p', { part: 'petal' }),
    one([3, 7, -2]),
    row([-1, 9, 0], [-3, 9, 0]),
    one([-3, 9, -1], 'g'),
    one([3, 7, -1], 'g'),
    row([-1, 9, 1], [0, 9, 1], 'g'),
  ],
  ends: [
    water('bud', [0, 0, 0], '+x', { bud: true }),
    water('b', [4, 2, 1], '-x'),
    water('c', [5, 2, 0], '-z'),
    water('d', [2, 4, -3], '+z'),
    stone('e', [-2, 4, 3], '-z', { part: 'bamboo' }),
    stone('f', [1, 4, -4], '+z'),
    stone('g', [3, 7, -2], '-x'),
    stone('h', [-1, 9, 0], '+x'),
  ],
  halves: [
    { at: [0, 10.8, 1], face: '+z', side: 1 },
    { at: [3, 8.8, -1], face: '+z', side: -1 },
  ],
})
