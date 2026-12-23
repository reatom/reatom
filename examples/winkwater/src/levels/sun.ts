import { level, one, row, stone } from './build.ts'

/** The look turns the sunflower, and the weight of Wink stops it. */
export const sun = level('sun', {
  start: [-5, 2, 1],
  goal: [4, 2, 3],
  pot: [4, 2, 2],
  look: { yaw: -15, pitch: 36 },
  parts: { sunflower: { kind: 'sun', pivot: [0, 0, 0] } },
  blocks: [
    row([-5, 2, 1], [-4, 2, 1]),
    row([0, 0, 0], [0, 0, 1], 'p', { part: 'sunflower' }),
    row([3, 2, 3], [4, 2, 3]),
    one([4, 2, 2], 'g'),
  ],
  ends: [
    stone('a', [-4, 2, 1], '+x'),
    stone('back', [0, 0, 0], '-z', { part: 'sunflower' }),
    stone('tip', [0, 0, 1], '+z', { part: 'sunflower' }),
    stone('b', [3, 2, 3], '-x'),
  ],
})
