import { level, one, row, stone } from './build.ts'

/** What touches in the picture is joined. */
export const eye = level('eye', {
  start: [-1, 0, 0],
  goal: [6, 3, 4],
  pot: [7, 3, 4],
  look: { yaw: -12, pitch: 27 },
  blocks: [
    row([-1, 0, 0], [1, 0, 0]),
    row([5, 3, 4], [6, 3, 4]),
    one([7, 3, 4], 'g'),
  ],
  ends: [stone('a', [1, 0, 0], '+x'), stone('b', [5, 3, 4], '-x')],
})
