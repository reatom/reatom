import { IslandBuilder, type TurnLevel } from './build.ts'
import { sand } from './moods.ts'

// The first gap is (1, 2, 2) and the second one (2, 2, -3): seen along these
// two directions, and along no other, the pieces join.
const land = new IslandBuilder('land')
  .path([-2, 0, 0], [0, 0, 0])
  .path([2, 2, 2], [3, 2, 2])
  .path([3, 2, 1])
  .path([5, 4, -3], [5, 4, -4])
  .stair([4, 5, -4], '-x')
  .fill([4, 4, -4], [3, 4, -4])
  .lantern(3, 5, -4)
  .rock(-2, 0, 0, 1)
  .rock(-1, 0, 0, 2)
  .rock(0, 0, 0)
  .house(-2, 0, -1, { high: 2, roof: 'spire', door: '+z', deep: 1 })
  .garden(-1, 0, -1)
  .deco('bush', [-1, 0.5, -1])
  .garden(-1, 0, 1)
  .deco('tree', [-1, 0.5, 1], { size: 1.2 })
  .rock(2, 2, 2)
  .rock(3, 2, 2, 1)
  .rock(3, 2, 1)
  .garden(4, 2, 2, 1)
  .deco('tree', [4, 2.5, 2], { size: 1.2 })
  .garden(4, 2, 3)
  .deco('mushroom', [4, 2.5, 3], { tone: 6, size: 1.4 })
  .rock(5, 4, -3)
  .rock(5, 4, -4, 1)
  .rock(4, 4, -4, 2)
  .rock(3, 4, -4, 1)
  .garden(4, 4, -3)
  .deco('tree', [4, 4.5, -3])
  .house(3, 5, -5, { high: 1, door: '+z', deep: 2 })
  .garden(4, 4, -5, 1)
  .deco('pot', [4, 4.5, -5], { tone: 6, size: 1.3 })
  .garden(2, 5, -4, 1)
  .deco('tree', [2, 5.5, -4], { size: 0.9 })

export const two: TurnLevel = {
  id: 'two',
  groups: [land.part],
  start: { at: [-2, 0, 0], look: '+x' },
  goal: { at: [3, 5, -4] },
  ends: [
    { at: [0, 0, 0], out: '+x' },
    { at: [2, 2, 2], out: '-x' },
    { at: [3, 2, 1], out: '-z' },
    { at: [5, 4, -3], out: '+z' },
  ],
  pitch: [14, 60],
  look: { yaw: -70, pitch: 34 },
  wanted: [
    { state: {}, ends: [0, 1] },
    { state: {}, ends: [2, 3] },
  ],
  mood: sand,
  key: 5,
  text: {
    en: { title: 'Two looks', line: 'One road, seen from two sides.' },
    ru: { title: 'Два взгляда', line: 'Одна дорога, но с двух сторон.' },
  },
}
