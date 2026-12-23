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
/** A cat sleeps on the short way up. The other way goes down and around. */
const CAT = 14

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
      exits: i === 11 ? ['-z'] : i === 17 ? ['+x'] : [],
      taken: i === CAT,
    },
  )
}
flight.deco('knob', [-2, 0.35, 0.5], { dir: '+z', size: 1.2 })
ring.deco('cat', next(at[CAT]!, '+y', 0.5 + (CAT + 1) * RISE))

const land = new PartBuilder('land')
  .path([2, 2, -4])
  .stair([1, 3, -4], '-x')
  .stair([0, 4, -4], '-x')
  .path([-1, 4, -4])
  .stair([-1, 5, -5], '-z')
  .stair([-1, 6, -6], '-z')
  .path([-1, 6, -7])
  // Nothing hangs lower than this: the ring must stay in full view.
  .fill([-1, 4, -7], [-1, 5, -6])
  .fill([-1, 4, -5], [-1, 4, -5])
  .fill([-1, 3, -4], [0, 3, -4])
  .fill([1, 2, -4], [1, 2, -4])
  .deco('root', [-1, 3.5, -7])
  .deco('root', [-1, 3.5, -6])
  .deco('root', [-1, 3.5, -5])
  .deco('root', [-1, 2.5, -4])
  .path([4, 3, 2], [5, 3, 2])
  .face([5, 3, 2], '+y', 'goal')
  .fill([5, -9, 2], [5, 2, 2])

export const stairs: Level = {
  id: 'stairs',
  groups: [land.part, ring.part, flight.part],
  start: { at: [-1, 6, -7], look: '+z' },
  goal: { at: [5, 3, 2] },
  sparks: [{ at: at[13]! }],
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
