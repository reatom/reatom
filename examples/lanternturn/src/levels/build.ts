import {
  type LevelText,
  type Mood,
  type Part,
  PartBuilder,
} from '../../../lanternfold/src/engine/build.ts'
import { type Dir, DIRS } from '../../../lanternfold/src/engine/world.ts'
import type { TurnShape } from '../views.ts'

export interface TurnLevel extends TurnShape {
  id: string
  groups: Part[]
  mood: Mood
  /** Root of the chords: semitones from C. */
  key: number
  text: { en: LevelText; ru: LevelText }
}

/** Tone 2 is only for parts that move. Everything else keeps off it. */
export const ROOF = 6

interface House {
  high?: number
  roof?: 'gable' | 'dome' | 'spire'
  door: Dir
  tone?: number
  deep?: number
}

/** Islands in the sky, seen from everywhere: also their backs are finished. */
export class IslandBuilder extends PartBuilder {
  /** Rock under a floor: `deep` cubes, and a tip. */
  rock(x: number, y: number, z: number, deep = 0) {
    if (deep) this.fill([x, y - deep, z], [x, y - 1, z])
    return this.deco('root', [x, y - deep - 0.5, z], {
      // Not all tips are the same.
      size: 0.75 + (((x * 7 + z * 13) % 5) + 5) * 0.06,
    })
  }

  /** Grass next to the way. Nobody walks there. */
  garden(x: number, y: number, z: number, deep = 0) {
    this.fill([x, y, z], [x, y, z], { tone: 4, top: 'grass' })
    return this.rock(x, y, z, deep)
  }

  /**
   * Someone lives here. The house stands on its own rock, and the door shows to
   * the way.
   */
  house(
    x: number,
    y: number,
    z: number,
    { high = 1, roof = 'gable', door, tone = 1, deep = 0 }: House,
  ) {
    this.rock(x, y, z, deep).fill([x, y, z], [x, y, z], { tone })
    this.fill([x, y + 1, z], [x, y + high, z], { tone, side: 'window' })
    const top = y + high
    if (high > 1) this.fill([x, y + 1, z], [x, y + 1, z], { tone })
    this.face([x, y + 1, z], door, 'door')
    return this.deco(roof, [x, top + 0.5, z], { dir: door, tone: ROOF })
  }

  /** The place under the lantern. */
  lantern(x: number, y: number, z: number) {
    return this.path([x, y, z]).face([x, y, z], '+y', 'goal')
  }
}

/** A boat turns around its first tile. Its gate is on the other one. */
export const boatAt = (x: number, y: number, z: number, start: number) =>
  new IslandBuilder('boat', {
    mover: { kind: 'turn', axis: 'y', pivot: [x, y, z], start },
  })
    .path([x, y, z], [x + 1, y, z])
    .deco('root', [x, y - 0.6, z])

/**
 * A lift on a column. The column is as long as its way, so it never ends. The
 * knobs with two arrows are on the sides where nothing else is.
 */
export const liftAt = (
  x: number,
  y: number,
  z: number,
  { max, start, sides }: { max: number; start: number; sides: Dir[] },
) => {
  const lift = new IslandBuilder('lift', {
    mover: { kind: 'slide', dir: '+y', min: 0, max, start },
  })
    .fill([x, y - max, z], [x, y - 1, z])
    .path([x, y, z])
  for (const dir of sides) {
    const [dx, , dz] = DIRS[dir]
    lift.deco('knob', [x + dx / 2, y - 1, z + dz / 2], { dir, size: 1.15 })
  }
  return lift
}
