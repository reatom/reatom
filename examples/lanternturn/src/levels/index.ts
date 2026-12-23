import {
  type LevelText,
  type Mood,
  type Part,
  PartBuilder,
} from '../../../lanternfold/src/engine/build.ts'
import type { TurnShape } from '../views.ts'

export interface TurnLevel extends TurnShape {
  id: string
  groups: Part[]
  mood: Mood
  key: number
  text: { en: LevelText; ru: LevelText }
}

/** Without art: only light, middle and dark. */
const grey: Mood = {
  sky: ['#8d97b5', '#b9c0d3', '#e6e8ee'],
  dusk: ['#3c4260', '#5a6283', '#858cab'],
  shade: '#c3c7dc',
  glow: '#ffe28a',
  tones: [
    ['#f4f4f6', '#c9cbd6', '#a3a6b8'],
    ['#dcdde4', '#b0b3c3', '#8b8fa5'],
    ['#ffb35c', '#ea8a4b', '#c76a48'],
    ['#9a8b86', '#7b6d6c', '#605457'],
    ['#9fb3a5', '#7c9488', '#627a73'],
    ['#dfe9f2', '#9db7cb', '#8f98ab'],
    ['#e4e0dc', '#bdb5b1', '#968e90'],
  ],
}

// Three pieces. The first gap is (1, 2, 2) and the second one (2, 2, -3): seen
// along these two directions, and along no other, the pieces join.
const pieces = new PartBuilder('pieces')
  .path([-2, 0, 0], [0, 0, 0])
  .path([2, 2, 2], [3, 2, 2])
  .path([3, 2, 1])
  .path([5, 4, -3], [5, 4, -4])
  .stair([4, 5, -4], '-x')
  .fill([4, 4, -4], [3, 4, -4])
  .path([3, 5, -4])
  .face([3, 5, -4], '+y', 'goal')
for (const [x, y, z] of [
  [-2, 0, 0],
  [-1, 0, 0],
  [3, 2, 2],
  [5, 4, -4],
  [4, 4, -4],
  [3, 4, -4],
] as const) {
  pieces.deco('root', [x, y - 0.5, z])
}

export const proto: TurnLevel = {
  id: 'proto',
  groups: [pieces.part],
  start: { at: [-2, 0, 0], look: '+x' },
  goal: { at: [3, 5, -4] },
  ends: [
    { at: [0, 0, 0], out: '+x' },
    { at: [2, 2, 2], out: '-x' },
    { at: [3, 2, 1], out: '-z' },
    { at: [5, 4, -3], out: '+z' },
  ],
  pitch: [14, 62],
  look: { yaw: -70, pitch: 34 },
  mood: grey,
  key: 0,
  text: {
    en: {
      title: 'Find the view',
      line: 'Turn the world until the path is whole.',
    },
    ru: {
      title: 'Найди взгляд',
      line: 'Поверни мир, пока дорога не станет целой.',
    },
  },
}

export const levels: TurnLevel[] = [proto]
