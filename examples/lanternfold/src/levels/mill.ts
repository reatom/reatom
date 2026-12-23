import { foldAlong, type Level, PartBuilder } from '../engine/build.ts'
import { mint } from './moods.ts'

// The water runs along a level gutter and comes out above its own wheel.
const closed = (state: Readonly<Record<string, number>>) => state.gutter === 0

const land = new PartBuilder('land')
  .water([5, 0, 5], ['-z'])
  .water([5, 0, 4], ['+z', '-z'])
  .water([5, 0, 3], ['+z', '-z'])
  .water([5, 0, 2], ['+z', '-z'])
  .water([5, 0, 1], ['+z', '-z'])
  .water([5, 0, 0], ['+z', '-x'])
  .fill([5, -9, 5], [5, -1, 5])
  .deco('root', [5, -0.5, 0])
  .deco('root', [5, -0.5, 3])
  .path([3, 0, 8], [3, 0, 6])
  .fill([3, -9, 8], [3, -1, 8])
  .path([2, 4, 5], [2, 4, 4])
  .path([1, 4, 5])
  .fill([2, -9, 4], [2, 3, 4])
  .path([0, 2, 1])
  .stair([0, 3, 0], '-z')
  .stair([0, 4, -1], '-z')
  .path([0, 4, -2], [0, 4, -3])
  .face([0, 4, -3], '+y', 'goal')
  .fill([0, 2, -3], [0, 3, -2])
  .fill([0, 2, -1], [0, 3, -1])
  .fill([0, 2, 0], [0, 2, 0])
  .deco('root', [0, 1.5, 1])
  .deco('root', [0, 1.5, 0])
  .deco('root', [0, 1.5, -1])
  .deco('root', [0, 1.5, -2])
  .deco('root', [0, 1.5, -3])
  .deco('wheel', [5, 1.1, 6.35])

const fall = new PartBuilder('fall', {
  fold: foldAlong([5, 1, 5], [5, 5.5, 5], 0, -5),
  foldWhen: closed,
})
  .fill([5, 1, 5], [5, 4, 5], { side: 'brick' })
  .water([5, 5, 5], ['+x', '+z'])
  .deco('fall', [5, 0.5, 5.5], { size: 5 })

const gutter = new PartBuilder('gutter', {
  mover: {
    kind: 'turn',
    axis: 'z',
    pivot: [5, 0, 0],
    min: 0,
    max: 1,
    start: 1,
  },
})
  .water([4, 0, 0], ['+x', '-x'], 2)
  .water([3, 0, 0], ['+x', '-x'], 2)
  .water([2, 0, 0], ['+x', '-x'], 2)
  .water([1, 0, 0], ['+x', '-x'], 2)
  .deco('knob', [2, -0.1, 0.5], { dir: '+z', size: 1.15 })

const lift = new PartBuilder('lift', {
  mover: { kind: 'slide', dir: '+y', min: 0, max: 4, start: 0, auto: true },
})
  .path([2, 0, 6], [2, 0, 6], { tone: 6, top: 'plate' })
  .fill([2, -5, 6], [2, -1, 6], { tone: 6 })

export const mill: Level = {
  id: 'mill',
  groups: [land.part, fall.part, gutter.part, lift.part],
  derive: (state) => ({ ...state, lift: closed(state) ? 4 : 0 }),
  wet: closed,
  // From the end of the gutter to the top of the fall.
  gaps: (state) =>
    closed(state)
      ? [
          [
            [0.5, 0.3, 0],
            [5.5, 5.3, 5],
          ],
        ]
      : [],
  start: { at: [3, 0, 8], look: '+x' },
  goal: { at: [0, 4, -3] },
  sparks: [{ at: [1, 4, 5] }],
  mood: mint,
  key: 2,
  text: {
    en: {
      title: 'The mill that feeds itself',
      line: 'Give the water its way back.',
    },
    ru: { title: 'Мельница сама для себя', line: 'Верни воде дорогу назад.' },
  },
}
