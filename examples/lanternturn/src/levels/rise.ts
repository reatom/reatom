import { IslandBuilder, liftAt, type TurnLevel } from './build.ts'
import { mint } from './moods.ts'

// From below, the last island is too steep. The camera does not go that high.
const land = new IslandBuilder('land')
  .path([-2, 0, 0], [0, 0, 0])
  .path([0, 5, -2], [0, 5, -3])
  .lantern(1, 5, -3)
  .rock(-2, 0, 0, 1)
  .rock(-1, 0, 0, 2)
  .rock(0, 0, 0, 1)
  .house(-1, 0, -1, { door: '+z', deep: 1 })
  .garden(-2, 0, -1)
  .deco('tree', [-2, 0.5, -1], { size: 1.3 })
  .garden(-1, 0, 1, 1)
  .deco('bush', [-1, 0.5, 1], { size: 1.2 })
  .garden(0, 0, 1)
  .deco('mushroom', [0, 0.5, 1], { tone: 6, size: 1.5 })
  .rock(0, 5, -2)
  .rock(0, 5, -3, 1)
  .rock(1, 5, -3, 2)
  .house(2, 5, -3, { high: 2, roof: 'dome', door: '-x', deep: 1 })
  .garden(0, 5, -4, 1)
  .deco('mushroom', [0, 5.5, -4], { tone: 6, size: 1.4 })
  .garden(1, 5, -2, 1)
  .deco('tree', [1, 5.5, -2], { size: 1.2 })
  .garden(1, 5, -4)
  .deco('bush', [1, 5.5, -4])
const lift = liftAt(1, 0, 0, { max: 3, start: 0, sides: ['+x', '+z'] })

export const rise: TurnLevel = {
  id: 'rise',
  groups: [land.part, lift.part],
  start: { at: [-2, 0, 0], look: '+x' },
  goal: { at: [1, 5, -3] },
  ends: [
    { at: [0, 0, 0], out: '+x' },
    { at: [1, 0, 0], out: '-x', group: 'lift' },
    { at: [1, 0, 0], out: '-z', group: 'lift' },
    { at: [0, 5, -2], out: '+z' },
  ],
  pitch: [14, 60],
  look: { yaw: 40, pitch: 30 },
  wanted: [{ state: { lift: 3 }, ends: [2, 3] }],
  mood: mint,
  key: 2,
  text: {
    en: { title: 'Higher!', line: 'Ride up. Then look again.' },
    ru: { title: 'Выше!', line: 'Поднимись. И посмотри ещё раз.' },
  },
}
