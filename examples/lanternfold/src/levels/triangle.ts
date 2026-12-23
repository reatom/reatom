import { foldPillar, type Level, PartBuilder } from '../engine/build.ts'
import type { State } from '../engine/world.ts'
import { mint } from './moods.ts'

// A triangle of three right angles. The top of the pillar is four floors
// above the beam, and seen from here it is its corner.
const land = new PartBuilder('land')
  .path([1, 0, 0], [4, 0, 0])
  .path([4, 0, 1], [4, 0, 3])
  .stair([4, 1, -1], '-z')
  .stair([4, 2, -2], '-z')
  .path([4, 2, -3], [4, 2, -4])
  .face([4, 2, -4], '+y', 'goal')
  .fill([4, -9, -4], [4, 1, -3])
  .fill([4, -9, -2], [4, 1, -2])
  .fill([4, -9, -1], [4, 0, -1])

const closed = (state: State) => state.pillar === 0

// It touches the top of the pillar, so it has the same fold. Without it, the
// walkway would cover the pillar.
const walkway = new PartBuilder('walkway', {
  fold: () => -4,
  foldWhen: closed,
})
  .path([3, 4, 4], [1, 4, 4])
  .fill([1, -9, 4], [1, 3, 4])

const pillar = new PartBuilder('pillar', {
  mover: { kind: 'slide', dir: '+y', min: -4, max: 0, start: -4, empty: true },
  fold: foldPillar(0.5, 4.5, 4),
  foldWhen: closed,
})
  .fill([4, 0, 4], [4, 3, 4], { tone: 2, side: 'plain' })
  .path([4, 4, 4], [4, 4, 4], { tone: 2, top: 'grip' })
  .deco('knob', [4, 3, 4.5], { dir: '+z', size: 1.15 })

export const triangle: Level = {
  id: 'triangle',
  groups: [land.part, walkway.part, pillar.part],
  start: { at: [1, 4, 4], look: '+x' },
  goal: { at: [4, 2, -4] },
  sparks: [{ at: [4, 0, 3] }],
  mood: mint,
  key: 5,
  text: {
    en: { title: 'Three right corners', line: 'Down below is just next door.' },
    ru: { title: 'Три прямых угла', line: 'Внизу — это совсем рядом.' },
  },
}
