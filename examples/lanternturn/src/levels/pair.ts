import { boatAt, IslandBuilder, liftAt, type TurnLevel } from './build.ts'
import { rose } from './moods.ts'

// The boat and the lift can meet only when both are in the right place.
const land = new IslandBuilder('land')
  .path([-2, 0, 0], [0, 0, 0])
  .path([3, 5, 4], [1, 5, 4])
  .lantern(0, 5, 4)
  .rock(-2, 0, 0, 1)
  .rock(-1, 0, 0, 2)
  .rock(0, 0, 0)
  .house(-2, 0, 1, { door: '-z', deep: 1 })
  .garden(-1, 0, 1, 1)
  .deco('tree', [-1, 0.5, 1], { size: 1.2 })
  .garden(-1, 0, -1)
  .deco('bush', [-1, 0.5, -1])
  .rock(3, 5, 4)
  .rock(2, 5, 4, 1)
  .rock(1, 5, 4, 2)
  .rock(0, 5, 4, 2)
  .garden(4, 5, 4)
  .deco('tree', [4, 5.5, 4])
  .garden(2, 5, 5)
  .garden(1, 5, 5, 1)
  .house(-1, 5, 4, { high: 2, roof: 'dome', door: '+x', deep: 1 })
  .garden(0, 5, 3, 1)
  .deco('tree', [0, 5.5, 3], { size: 1.1 })
  .garden(-1, 5, 3)
  .deco('mushroom', [-1, 5.5, 3], { tone: 6, size: 1.4 })
const boat = boatAt(5, 4, -2, 1)
const lift = liftAt(6, 3, 1, {
  max: 2,
  start: 1,
  sides: ['+x', '-x', '+z', '-z'],
})

export const pair: TurnLevel = {
  id: 'pair',
  groups: [land.part, boat.part, lift.part],
  start: { at: [-2, 0, 0], look: '+x' },
  goal: { at: [0, 5, 4] },
  ends: [
    { at: [0, 0, 0], out: '+x' },
    { at: [6, 4, -2], out: '+x', group: 'boat' },
    { at: [6, 3, 1], out: '-z', group: 'lift' },
    { at: [6, 3, 1], out: '+z', group: 'lift' },
    { at: [3, 5, 4], out: '-z' },
  ],
  pitch: [18, 60],
  look: { yaw: -10, pitch: 30 },
  wanted: [
    { state: { boat: 2 }, ends: [0, 1] },
    { state: { boat: 3, lift: 0 }, ends: [1, 2] },
    { state: { boat: 3, lift: 2 }, ends: [1, 2] },
    { state: { lift: 0 }, ends: [3, 4] },
  ],
  mood: rose,
  key: 4,
  text: {
    en: { title: 'Two friends', line: 'The boat and the lift have to meet.' },
    ru: { title: 'Два друга', line: 'Лодке и лифту надо встретиться.' },
  },
}
