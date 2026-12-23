import { boatAt, IslandBuilder, type TurnLevel } from './build.ts'
import { sea } from './moods.ts'

// The boat takes the robot in through a view, turns with it, and lets it out
// through another view. So a view and a part need each other.
const land = new IslandBuilder('land')
  .path([-2, 0, 0], [0, 0, 0])
  .path([5, 4, -1], [5, 4, -2])
  .stair([4, 5, -2], '-x')
  .fill([4, 4, -2], [3, 4, -2])
  .lantern(3, 5, -2)
  .rock(-2, 0, 0, 1)
  .rock(-1, 0, 0, 2)
  .rock(0, 0, 0)
  .house(-1, 0, -1, { high: 2, roof: 'dome', door: '+z', deep: 1 })
  .garden(-2, 0, -1)
  .deco('tree', [-2, 0.5, -1])
  .garden(-2, 0, 1)
  .deco('mushroom', [-2, 0.5, 1], { tone: 6, size: 1.5 })
  .garden(-1, 0, 1, 1)
  .deco('tree', [-1, 0.5, 1], { size: 1.2 })
  .rock(5, 4, -1)
  .rock(5, 4, -2, 1)
  .rock(4, 4, -2, 2)
  .rock(3, 4, -2, 1)
  .garden(4, 4, -1)
  .deco('tree', [4, 4.5, -1])
  .house(2, 5, -2, { door: '+x', deep: 2 })
  .garden(4, 4, -3, 1)
  .deco('bush', [4, 4.5, -3], { size: 1.2 })
  .garden(3, 5, -3, 1)
  .deco('mushroom', [3, 5.5, -3], { tone: 6, size: 1.4 })
const boat = boatAt(4, 2, 3, 3)

export const ferry: TurnLevel = {
  id: 'ferry',
  groups: [land.part, boat.part],
  start: { at: [-2, 0, 0], look: '+x' },
  goal: { at: [3, 5, -2] },
  ends: [
    { at: [0, 0, 0], out: '+x' },
    { at: [5, 2, 3], out: '+x', group: 'boat' },
    { at: [5, 4, -1], out: '+z' },
  ],
  pitch: [14, 60],
  look: { yaw: -60, pitch: 38 },
  wanted: [
    { state: { boat: 2 }, ends: [0, 1] },
    { state: { boat: 1 }, ends: [1, 2] },
  ],
  mood: sea,
  key: 9,
  text: {
    en: { title: 'The ferry', line: 'Turn the boat. Then find the view.' },
    ru: { title: 'Паром', line: 'Поверни лодку. Потом найди взгляд.' },
  },
}
