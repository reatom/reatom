import { boatAt, IslandBuilder, liftAt, type TurnLevel } from './build.ts'
import { night } from './moods.ts'

// Everything from the way here, all around the world.
const land = new IslandBuilder('land')
  .path([-2, 0, 0], [0, 0, 0])
  .path([4, 3, -4], [4, 3, -6])
  .path([7, 1, -5], [7, 1, -3])
  .lantern(7, 1, -2)
  .rock(-2, 0, 0, 1)
  .rock(-1, 0, 0, 2)
  .rock(0, 0, 0)
  .house(-2, 0, -1, { door: '+z', deep: 1 })
  .garden(-1, 0, -1)
  .deco('tree', [-1, 0.5, -1], { size: 1.2 })
  .garden(-1, 0, 1, 1)
  .deco('bush', [-1, 0.5, 1])
  .rock(4, 3, -4)
  .rock(4, 3, -5, 2)
  .rock(4, 3, -6, 1)
  .house(3, 3, -5, { roof: 'dome', door: '+x', deep: 1 })
  .garden(3, 3, -4)
  .deco('tree', [3, 3.5, -4])
  .rock(7, 1, -5)
  .rock(7, 1, -4, 1)
  .rock(7, 1, -3, 2)
  .rock(7, 1, -2, 2)
  .house(7, 1, -1, { high: 3, roof: 'spire', door: '-z', deep: 1 })
  .garden(8, 1, -3, 1)
  .deco('tree', [8, 1.5, -3], { size: 1.2 })
  .garden(8, 1, -2, 1)
  .deco('pot', [8, 1.5, -2], { tone: 6, size: 1.4 })
  .garden(6, 1, -2)
  .deco('tree', [6, 1.5, -2], { size: 0.9 })
const boat = boatAt(3, 2, 2, 3)
const lift = liftAt(2, 2, -2, {
  max: 1,
  start: 0,
  sides: ['+x', '-x', '+z', '-z'],
})

export const finale: TurnLevel = {
  id: 'finale',
  groups: [land.part, boat.part, lift.part],
  start: { at: [-2, 0, 0], look: '+x' },
  goal: { at: [7, 1, -2] },
  ends: [
    { at: [0, 0, 0], out: '+x' },
    { at: [4, 2, 2], out: '+x', group: 'boat' },
    { at: [2, 2, -2], out: '+z', group: 'lift' },
    { at: [2, 2, -2], out: '-z', group: 'lift' },
    { at: [4, 3, -4], out: '+z' },
    { at: [4, 3, -6], out: '+x' },
    { at: [7, 1, -5], out: '-x' },
  ],
  pitch: [14, 60],
  look: { yaw: -50, pitch: 30 },
  wanted: [
    { state: { boat: 2 }, ends: [0, 1] },
    { state: { boat: 1, lift: 1 }, ends: [1, 2] },
    { state: { lift: 0 }, ends: [3, 4] },
    { state: {}, ends: [5, 6] },
  ],
  mood: night,
  key: 0,
  text: {
    en: { title: 'Around the world', line: 'Only one lantern is left.' },
    ru: { title: 'Вокруг света', line: 'Остался один фонарь.' },
  },
}
