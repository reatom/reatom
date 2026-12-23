import { IslandBuilder, type TurnLevel } from './build.ts'
import { violet } from './moods.ts'

// The tower hides the first gap. Down, it opens the view. Up, it carries.
const land = new IslandBuilder('land')
  .path([-2, 0, 0], [0, 0, 0])
  .path([3, 3, 4], [4, 3, 4])
  .path([0, 4, -2], [0, 4, -3])
  .lantern(-1, 4, -3)
  .rock(-2, 0, 0, 1)
  .rock(-1, 0, 0, 2)
  .rock(0, 0, 0)
  .garden(-1, 0, -1, 1)
  .deco('tree', [-1, 0.5, -1], { size: 1.3 })
  .house(-2, 0, -1, { door: '+z', deep: 1 })
  .garden(-2, 0, 1)
  .deco('bush', [-2, 0.5, 1])
  .rock(3, 3, 4)
  .rock(4, 3, 4, 1)
  .garden(4, 3, 5)
  .garden(3, 3, 5)
  .rock(0, 4, -2)
  .rock(0, 4, -3, 2)
  .rock(-1, 4, -3, 1)
  .house(1, 4, -3, { high: 2, roof: 'spire', door: '-x', deep: 1 })
  .garden(1, 4, -2)
  .deco('bush', [1, 4.5, -2])
  .garden(0, 4, -4, 1)
  .deco('mushroom', [0, 4.5, -4], { tone: 6, size: 1.5 })
  .garden(-2, 4, -3)
  .deco('tree', [-2, 4.5, -3], { size: 1.1 })
const tower = new IslandBuilder('tower', {
  mover: { kind: 'slide', dir: '+y', min: 0, max: 1, pace: 3, start: 1 },
})
  .fill([0, -4, 1], [1, -2, 1], { side: 'windows' })
  .path([0, -1, 1], [1, -1, 1])
  .deco('knob', [1.5, -2, 1], { dir: '+x', size: 1.15 })
  .deco('knob', [-0.5, -2, 1], { dir: '-x', size: 1.15 })
  .deco('knob', [0.5, -2, 1.5], { dir: '+z', size: 1.15 })

export const behind: TurnLevel = {
  id: 'behind',
  groups: [land.part, tower.part],
  start: { at: [-2, 0, 0], look: '+x' },
  goal: { at: [-1, 4, -3] },
  ends: [
    { at: [0, 0, 0], out: '+x' },
    { at: [3, 3, 4], out: '-x' },
    { at: [4, 3, 4], out: '-z' },
    { at: [1, -1, 1], out: '+z', group: 'tower' },
    { at: [1, -1, 1], out: '-z', group: 'tower' },
    { at: [0, 4, -2], out: '+z' },
  ],
  pitch: [18, 60],
  look: { yaw: -60, pitch: 30 },
  wanted: [
    { state: { tower: 0 }, ends: [0, 1] },
    { state: { tower: 0 }, ends: [2, 3] },
    { state: { tower: 1 }, ends: [4, 5] },
  ],
  // The camera sees nothing of it while the tower is up.
  covered: [{ state: { tower: 1 }, ends: [0, 1] }],
  mood: violet,
  key: 7,
  text: {
    en: { title: 'Behind the tower', line: 'Something is in the way.' },
    ru: { title: 'За башней', line: 'Что-то мешает смотреть.' },
  },
}
