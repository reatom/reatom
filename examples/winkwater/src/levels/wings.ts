import { level, row, one } from './build.ts'

/** Join an animal, not a road. */
export const wings = level('wings', {
  start: [-1, 0, 0],
  goal: [3, 0, 0],
  pot: [3, 0, -1],
  look: { yaw: -24, pitch: 28 },
  parts: {
    lotus: { kind: 'boat', pivot: [2, 1, 3], start: 1 },
    petal: { kind: 'petal' },
  },
  blocks: [
    row([-1, 0, 0], [0, 0, 0]),
    one([1, 0, 0], 'p', { part: 'petal' }),
    row([2, 0, 0], [3, 0, 0]),
    one([3, 0, -1], 'g'),
    one([2, 1, 3], 'l', { part: 'lotus' }),
    row([0, 0, -3], [1, 0, -3], 'g'),
  ],
  halves: [
    { at: [0, 1.6, -3], face: '+z', side: -1 },
    { at: [2, 4.2, 3], face: '+z', side: 1, part: 'lotus' },
  ],
})
