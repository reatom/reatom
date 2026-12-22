import { type Level, next, PartBuilder } from '../engine/build.ts'
import type { Dir, Vec } from '../engine/world.ts'
import { violet } from './moods.ts'

// Eighteen steps up, and you are where you began: the step after the last
// one is three floors above the first one, and three tiles closer.
const WAY: Dir[] = [
  ...Array<Dir>(3).fill('-x'),
  ...Array<Dir>(3).fill('-z'),
  ...Array<Dir>(6).fill('+x'),
  ...Array<Dir>(6).fill('+z'),
]
const STEPS = WAY.length
const BACK: Record<string, Dir> = {
  '-x': '+x',
  '+x': '-x',
  '-z': '+z',
  '+z': '-z',
}
const RISE = 1 / 6

const at: Vec[] = [[0, 0, 0]]
for (const dir of WAY) at.push(next(at.at(-1)!, dir))

/** Every step goes back along the view as much as it went up. */
const fold = (p: Vec) => {
  let best = 0
  let distance = Infinity
  for (let i = 0; i < STEPS; i++) {
    const d = Math.max(Math.abs(at[i]![0] - p[0]), Math.abs(at[i]![2] - p[2]))
    if (d < distance) {
      distance = d
      best = i
    }
  }
  return -(best + 0.5) * RISE
}

const ring = new PartBuilder('ring', { fold })
const flight = new PartBuilder('flight', {
  mover: { kind: 'slide', dir: '+y', min: -3, max: 0, start: -3 },
  fold,
  foldWhen: (state) => state.flight === 0,
})
for (let i = 0; i < STEPS; i++) {
  const part = i >= 1 && i <= 3 ? flight : ring
  part.step(
    at[i]!,
    BACK[WAY[(i + STEPS - 1) % STEPS]!]!,
    WAY[i]!,
    0.5 + i * RISE,
    RISE,
    1.4,
    {
      tone: part === flight ? 2 : 0,
      exits: i === 5 ? ['-x'] : i === 17 ? ['+x'] : [],
      taken: i === 11,
    },
  )
}
flight.deco('knob', [-2, 0.35, 0.5], { dir: '+z', size: 1.2 })
ring.deco('cat', [2, 2.5, -3])

const land = new PartBuilder('land')
  .path([-4, 1, -2])
  .stair([-5, 2, -2], '-x')
  .stair([-6, 3, -2], '-x')
  .path([-7, 3, -2])
  .stair([-7, 4, -3], '-z')
  .stair([-7, 5, -4], '-z')
  .path([-7, 5, -5])
  .fill([-7, -9, -5], [-7, 4, -4])
  .fill([-7, -9, -3], [-7, 3, -3])
  .fill([-7, -9, -2], [-7, 2, -2])
  .fill([-6, -9, -2], [-6, 2, -2])
  .fill([-5, -9, -2], [-5, 1, -2])
  .path([4, 3, 2], [5, 3, 2])
  .face([5, 3, 2], '+y', 'goal')
  .fill([5, -9, 2], [5, 2, 2])

export const stairs: Level = {
  id: 'stairs',
  groups: [land.part, ring.part, flight.part],
  start: { at: [-7, 5, -5], look: '+z' },
  goal: { at: [5, 3, 2] },
  sparks: [{ at: at[9]! }],
  mood: violet,
  key: 9,
  text: {
    en: {
      title: 'Stairs without a top',
      line: 'Go down, down, down — and you are up.',
    },
    ru: {
      title: 'Лестница без верха',
      line: 'Вниз, вниз, вниз — и ты наверху.',
    },
  },
}
