import { level, row, one, stone } from './build.ts'

/** Height decides which views exist. */
export const bamboo = level('bamboo', {
  start: [-1, 0, 0],
  goal: [5, 7, 2],
  pot: [6, 7, 2],
  look: { yaw: 15, pitch: 28 },
  parts: { bamboo: { kind: 'lift', pace: 3, max: 1 } },
  blocks: [
    row([-1, 0, 0], [0, 0, 0]),
    one([1, 0, 0], 'p', { part: 'bamboo' }),
    row([4, 7, 2], [5, 7, 2]),
    one([6, 7, 2], 'g'),
  ],
  ends: [
    stone('a', [1, 0, 0], '+x', { part: 'bamboo' }),
    stone('b', [4, 7, 2], '-x'),
  ],
})
