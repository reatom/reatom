import { level, one, row, stone } from './build.ts'

/** A watered bud keeps a joint after the turn. */
export const stem = level('stem', {
  start: [-1, 0, 0],
  goal: [9, 0, -3],
  pot: [9, 0, -4],
  look: { yaw: 5, pitch: 27 },
  blocks: [
    row([-1, 0, 0], [0, 0, 0]),
    row([4, 3, 3], [5, 3, 3]),
    one([5, 3, 2]),
    row([9, 0, -1], [9, 0, -3]),
    one([9, 0, -4], 'g'),
  ],
  ends: [
    stone('bud', [0, 0, 0], '+x', { bud: true, stand: [0, 0, 0] }),
    stone('b', [4, 3, 3], '-x'),
    stone('c', [5, 3, 2], '-z'),
    stone('d', [9, 0, -1], '+z'),
  ],
})
