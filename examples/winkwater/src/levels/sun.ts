import { level, one, row, stone } from './build.ts'

/**
 * The look turns the sunflower, and the weight of Wink stops it. The flower
 * stands in the middle and higher than both paths.
 */
export const sun = level('sun', {
  start: [-4, -2, 1],
  goal: [5, -2, 1],
  pot: [5, -2, 0],
  look: { yaw: 54, pitch: 30 },
  parts: { sunflower: { kind: 'sun', pivot: [0, 0, 0] } },
  blocks: [
    row([-4, -2, 1], [-3, -2, 1]),
    row([0, 0, 0], [0, 0, 1], 'p', { part: 'sunflower' }),
    row([4, -2, 1], [5, -2, 1]),
    one([5, -2, 0], 'g'),
  ],
  ends: [
    stone('a', [-3, -2, 1], '+x'),
    stone('back', [0, 0, 0], '-z', { part: 'sunflower' }),
    stone('tip', [0, 0, 1], '+z', { part: 'sunflower' }),
    stone('b', [4, -2, 1], '-x'),
  ],
})
