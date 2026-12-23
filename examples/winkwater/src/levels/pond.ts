import { level, row, one } from './build.ts'

/** The missing half is a reflection. */
export const pond = level('pond', {
  start: [-3, 0, 2],
  goal: [-3, 0, -2],
  pot: [-3, 0, -3],
  look: { yaw: -22, pitch: 40 },
  parts: {
    bamboo: { kind: 'lift', pace: 2, max: 1 },
    petal: { kind: 'petal' },
  },
  pond: { level: 0.2, min: [-2.4, -2.4], max: [2.4, 2.4] },
  blocks: [
    row([-3, 0, 2], [-3, 0, 1]),
    one([-3, 0, 0], 'p', { part: 'petal' }),
    row([-3, 0, -1], [-3, 0, -2]),
    one([-3, 0, -3], 'g'),
    row([-1, 0, -3], [1, 0, -3], 'g'),
    one([1, -1, 4], 'l', { part: 'bamboo' }),
  ],
  halves: [
    { at: [0, 2.4, -3], face: '+z', side: -1, mirror: true },
    { at: [1, 1, 4], face: '+z', side: 1, part: 'bamboo' },
  ],
})
