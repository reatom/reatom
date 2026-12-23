import { foldAlong, type Level, PartBuilder } from '../engine/build.ts'
import { night } from './moods.ts'

// Everything from the way here, one more time and higher.
const land = new PartBuilder('land')
  .path([0, 0, 5], [0, 0, 4])
  .fill([0, -9, 5], [0, -1, 5])
  .path([0, 0, 0])
  .face([0, 0, 0], '+y', 'plate')
  .deco('root', [0, -0.5, 0])
  // The lower two sides of the triangle.
  .path([1, 0, -1], [4, 0, -1])
  .path([4, 0, 0], [4, 0, 2])
  .fill([4, -9, -1], [4, -1, -1])
  // The last stairs hang four floors lower and far behind.
  .stair([-2, 5, -7], '-x')
  .stair([-3, 6, -7], '-x')
  .path([-4, 6, -7])
  .face([-4, 6, -7], '+y', 'goal')
  .fill([-2, 4, -7], [-2, 4, -7])
  .fill([-4, 5, -7], [-3, 5, -7])
  .deco('root', [-4, 4.5, -7])
  .deco('root', [-3, 4.5, -7])
  .deco('root', [-2, 3.5, -7])

// The wall for the magnet feet. It continues the pillar, so it has the same
// fold as the top of it.
const wall = new PartBuilder('wall', { fold: () => -4 })
  .path([4, 4, 2], [4, 4, 1])
  .path([4, 4, 0], [4, 4, 0], { magnet: ['+y'] })
  .fill([4, 3, -1], [4, 4, -1])
  .fill([4, 5, -1], [4, 7, -1], { magnet: ['+z'] })
  .fill([4, 8, -1], [4, 8, -1], { magnet: ['+z', '+y'], tone: 0 })
  .deco('root', [4, 2.5, -1])

const bridge = new PartBuilder('bridge', {
  mover: {
    kind: 'turn',
    axis: 'x',
    pivot: [0, 0, 3],
    min: 0,
    max: 1,
    start: 1,
  },
})
  .path([0, 0, 3], [0, 0, 1], { tone: 2, top: 'grip' })
  .deco('crank', [0.5, 0, 3], { dir: '+x', size: 0.8 })

const pillar = new PartBuilder('pillar', {
  mover: { kind: 'slide', dir: '+y', min: -4, max: 0, start: -4, auto: true },
  fold: foldAlong([4, 0.5, 3], [4, 4.5, 3], 0, -4),
  foldWhen: (state) => state.pillar === 0,
})
  .fill([4, 0, 3], [4, 3, 3], { tone: 6 })
  .path([4, 4, 3], [4, 4, 3], { tone: 6 })

const arm = new PartBuilder('arm', {
  mover: {
    kind: 'turn',
    axis: 'y',
    pivot: [-1, 4, -7],
    min: 0,
    max: 2,
    start: 2,
  },
}).path([-1, 4, -7], [-1, 4, -5], { tone: 2, top: 'grip' })

export const moon: Level = {
  id: 'moon',
  groups: [land.part, wall.part, bridge.part, pillar.part, arm.part],
  start: { at: [0, 0, 5], look: '+x' },
  goal: { at: [-4, 6, -7] },
  sparks: [{ at: [4, 0, -1] }],
  plates: [{ at: [0, 0, 0], set: { pillar: 0 } }],
  mood: night,
  key: 0,
  text: {
    en: { title: 'The way to the moon', line: 'Only one lantern is left.' },
    ru: { title: 'Дорога к луне', line: 'Остался один фонарь.' },
  },
}
