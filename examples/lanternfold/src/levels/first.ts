import { type Level, PartBuilder } from '../engine/build.ts'
import { peach } from './moods.ts'

// The arm is three floors higher than the first path. Seen from here it is
// the next tile of it.
const land = new PartBuilder('land')
  .pillar([-1, -2, 4], -9)
  .pillar([-1, -2, 3], -9)
  .pillar([-1, -1, 2], -9)
  .pillar([-1, 0, 1], -9)
  .pillar([-1, 0, 0], -9)
  .pillar([0, 0, 0], -9)
  .path([-1, -2, 4], [-1, -2, 3])
  .stair([-1, -1, 2], '-z')
  .stair([-1, 0, 1], '-z')
  .path([-1, 0, 0], [0, 0, 0])
  .pillar([6, 2, 3], -9)
  .pillar([6, 3, 0], -9)
  .pillar([5, 3, 0], -9)
  .pillar([4, 4, 0], -9)
  .pillar([3, 5, 0], -9)
  .path([6, 3, 0])
  .stair([5, 4, 0], '-x')
  .stair([4, 5, 0], '-x')
  .path([3, 5, 0], [2, 5, 0], { side: 'trim' })
  .face([2, 5, 0], '+y', 'goal')
  .pillar([2, 4, 0], -9)

const arm = new PartBuilder('arm', {
  mover: { kind: 'turn', axis: 'y', pivot: [6, 3, 3], start: 2 },
})
  .path([4, 3, 3], [6, 3, 3], { tone: 2, top: 'grip' })
  .path([6, 3, 2], [6, 3, 1], { tone: 2, top: 'grip' })

export const first: Level = {
  id: 'first',
  groups: [land.part, arm.part],
  start: { at: [-1, -2, 4], look: '+z' },
  goal: { at: [2, 5, 0] },
  sparks: [{ at: [6, 3, 0] }],
  mood: peach,
  key: 0,
  text: {
    en: {
      title: 'The first lantern',
      line: 'If it looks joined, it is joined.',
    },
    ru: { title: 'Первый фонарь', line: 'Выглядит вместе — значит вместе.' },
  },
}
