import { IslandBuilder, type TurnLevel } from './build.ts'
import { peach } from './moods.ts'

// One look makes the whole road: both gaps are (1, 0, -1) with one floor up.
const land = new IslandBuilder('land')
  .path([-2, 0, 0], [0, 0, 0])
  .path([2, 1, -1], [2, 1, -2])
  .path([3, 2, -4], [2, 2, -4])
  .stair([1, 3, -4], '-x')
  .fill([1, 2, -4], [0, 2, -4])
  .path([0, 3, -4])
  .lantern(-1, 3, -4)
  .rock(-2, 0, 0, 1)
  .rock(-1, 0, 0, 2)
  .rock(0, 0, 0)
  .garden(-1, 0, 1, 1)
  .deco('tree', [-1, 0.5, 1], { size: 1.2 })
  .garden(-2, 0, 1)
  .deco('bush', [-2, 0.5, 1])
  .house(-2, 0, -1, { door: '+z', deep: 1 })
  .rock(2, 1, -1, 1)
  .rock(2, 1, -2)
  .garden(2, 1, 0)
  .deco('tree', [2, 1.5, 0])
  .garden(3, 1, -1)
  .rock(3, 2, -4)
  .rock(2, 2, -4, 1)
  .rock(1, 2, -4, 2)
  .rock(0, 2, -4, 1)
  .rock(-1, 3, -4, 1)
  .garden(2, 2, -5)
  .deco('mushroom', [2, 2.5, -5], { tone: 6, size: 1.4 })
  .house(-2, 3, -4, { high: 2, roof: 'dome', door: '+x', deep: 1 })
  .garden(-1, 3, -3)
  .deco('tree', [-1, 3.5, -3], { size: 1.1 })
  .garden(-1, 3, -5)
  .deco('bush', [-1, 3.5, -5])

export const look: TurnLevel = {
  id: 'look',
  groups: [land.part],
  start: { at: [-2, 0, 0], look: '+x' },
  goal: { at: [-1, 3, -4] },
  ends: [
    { at: [0, 0, 0], out: '+x' },
    { at: [2, 1, -1], out: '-x' },
    { at: [2, 1, -2], out: '-z' },
    { at: [3, 2, -4], out: '+z' },
  ],
  pitch: [14, 60],
  look: { yaw: -50, pitch: 30 },
  wanted: [
    { state: {}, ends: [0, 1] },
    { state: {}, ends: [2, 3] },
  ],
  mood: peach,
  key: 0,
  text: {
    en: { title: 'One look', line: 'Turn the world until the road is whole.' },
    ru: {
      title: 'Один взгляд',
      line: 'Поверни мир, пока дорога не станет целой.',
    },
  },
}
