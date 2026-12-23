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
  wanted: [
    { state: {}, ends: [0, 1] },
    { state: {}, ends: [2, 3] },
  ],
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

// A boat with one gate. It takes the robot in through a view, turns with it,
// and lets it out through another view. So a view and a part need each other.
const shore = new PartBuilder('shore')
  .path([-2, 0, 0], [0, 0, 0])
  .path([5, 4, -1], [5, 4, -2])
  .stair([4, 5, -2], '-x')
  .fill([4, 4, -2], [3, 4, -2])
  .path([3, 5, -2])
  .face([3, 5, -2], '+y', 'goal')
for (const [x, y, z] of [
  [-2, 0, 0],
  [-1, 0, 0],
  [5, 4, -1],
  [4, 4, -2],
  [3, 4, -2],
] as const) {
  shore.deco('root', [x, y - 0.5, z])
}
const boat = new PartBuilder('boat', {
  mover: { kind: 'turn', axis: 'y', pivot: [4, 2, 3], start: 3 },
})
  .path([4, 2, 3], [5, 2, 3], { tone: 0 })
  .deco('root', [4, 1.4, 3])

export const ferry: TurnLevel = {
  id: 'ferry',
  groups: [shore.part, boat.part],
  start: { at: [-2, 0, 0], look: '+x' },
  goal: { at: [3, 5, -2] },
  ends: [
    { at: [0, 0, 0], out: '+x' },
    { at: [5, 2, 3], out: '+x', group: 'boat' },
    { at: [5, 4, -1], out: '+z' },
  ],
  pitch: [16, 60],
  look: { yaw: -60, pitch: 38 },
  wanted: [
    { state: { boat: 2 }, ends: [0, 1] },
    { state: { boat: 1 }, ends: [1, 2] },
  ],
  mood: grey,
  key: 5,
  text: {
    en: { title: 'The ferry', line: 'Turn the boat. Then find the view.' },
    ru: { title: 'Паром', line: 'Поверни лодку. Потом найди взгляд.' },
  },
}

export const levels: TurnLevel[] = [proto, ferry]
