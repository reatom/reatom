import {
  add,
  type Block,
  type Dir,
  DIRS,
  type Group,
  type LevelShape,
  type Mover,
  type Paint,
  type State,
  type Vec,
} from './world.ts'

/** Something to look at. It never changes where the robot can go. */
export interface Decor {
  kind:
    | 'tree'
    | 'bush'
    | 'dome'
    | 'spire'
    | 'flag'
    | 'rail'
    | 'crank'
    | 'lantern'
    | 'pot'
    | 'mushroom'
    | 'chimney'
    | 'wheel'
    | 'arch'
    | 'knob'
    | 'gable'
    | 'cat'
    | 'fall'
    | 'disc'
    | 'root'
    | 'bolt'
  at: Vec
  dir?: Dir
  tone?: number
  size?: number
  /** Turns around with the water. */
  id?: string
}

export interface Part extends Group {
  decor: Decor[]
}

interface CubeOptions {
  tone?: number
  walk?: boolean
  magnet?: Dir[]
  paint?: Partial<Record<Dir, Paint>>
  side?: Paint
  top?: Paint
}

const range = (a: number, b: number) =>
  Array.from(
    { length: Math.abs(b - a) + 1 },
    (_, i) => a + Math.sign(b - a) * i,
  )

/** Small language to describe one rigid part of a level. */
export class PartBuilder {
  readonly part: Part

  constructor(
    id: string,
    options: Omit<Partial<Group>, 'id' | 'blocks' | 'mover'> & {
      mover?: Mover
    } = {},
  ) {
    this.part = { id, blocks: [], decor: [], ...options }
  }

  private put(block: Block) {
    const { blocks } = this.part
    const old = blocks.findIndex(
      (b) => b.at.join() === block.at.join() && b.kind !== 'step',
    )
    if (old !== -1) blocks.splice(old, 1)
    blocks.push(block)
    return this
  }

  /** Fills a box with cubes. */
  fill(a: Vec, b: Vec, options: CubeOptions = {}) {
    const { side = 'plain', top, walk = false, tone = 1 } = options
    for (const x of range(a[0], b[0])) {
      for (const y of range(a[1], b[1])) {
        for (const z of range(a[2], b[2])) {
          this.put({
            kind: 'cube',
            at: [x, y, z],
            tone,
            walk,
            magnet: options.magnet,
            paint: {
              '+x': side,
              '-x': side,
              '+z': side,
              '-z': side,
              '+y': top ?? (walk ? 'tile' : 'plain'),
              ...options.paint,
            },
          })
        }
      }
    }
    return this
  }

  /** Floor to walk on, one cube thick. */
  path(a: Vec, b: Vec = a, options: CubeOptions = {}) {
    return this.fill(a, b, { tone: 0, walk: true, side: 'trim', ...options })
  }

  /** Column under a floor, down to `bottom`. */
  pillar(top: Vec, bottom: number, options: CubeOptions = {}) {
    return this.fill([top[0], bottom, top[2]], top, options)
  }

  stair(at: Vec, up: Dir, tone = 0) {
    return this.put({ kind: 'stair', at, up, tone })
  }

  step(
    at: Vec,
    from: Dir,
    to: Dir,
    low: number,
    rise: number,
    deep: number,
    extra: Partial<Block> = {},
  ) {
    return this.put({
      kind: 'step',
      at,
      from,
      to,
      low,
      rise,
      deep,
      tone: 0,
      ...extra,
    })
  }

  water(at: Vec, open: Dir[], tone = 0) {
    return this.put({ kind: 'water', at, open, tone })
  }

  /** Changes the look of one face. */
  face(at: Vec, dir: Dir, paint: Paint) {
    const block = this.part.blocks.find((b) => b.at.join() === at.join())
    if (!block) throw new Error(`No block at ${at} in ${this.part.id}`)
    block.paint = { ...block.paint, [dir]: paint }
    return this
  }

  deco(kind: Decor['kind'], at: Vec, options: Omit<Decor, 'kind' | 'at'> = {}) {
    this.part.decor.push({ kind, at, ...options })
    return this
  }
}

export type Color = string
export interface Mood {
  sky: [Color, Color, Color]
  /** Top, right (+x) and left (+z) side of each tone. */
  tones: [Color, Color, Color][]
  /** Sky before the lantern burns. */
  dusk: [Color, Color, Color]
  /** What the dusk does to every colour. */
  shade: Color
  glow: Color
}

export interface LevelText {
  title: string
  line: string
}

export interface Level extends LevelShape {
  id: string
  groups: Part[]
  mood: Mood
  text: { en: LevelText; ru: LevelText }
  /** The water runs in these poses. */
  wet?: (state: State) => boolean
  /** More false joints to show, for example of the water. */
  gaps?: (state: State) => [Vec, Vec][]
  /** Root of the chords: semitones from C. */
  key: number
  /** Screen height where the mist begins, below the lowest floor. */
  mist?: number
  /** Shift and zoom of the picture. */
  frame?: { x?: number; y?: number; pad?: number }
}

/**
 * Fold of a pillar whose top seems to stand `steps` floors lower and far
 * behind. Close to both ends it changes by less than one step for a cube: there
 * the pillar has neighbours, real ones at the foot and false ones at the top,
 * and it must stay on the right side of them. The middle does the rest.
 */
export const foldPillar =
  (foot: number, top: number, steps: number) =>
  ([, y]: Vec): number => {
    const points: [number, number][] = [
      [foot, 0],
      [foot + 1, 0.5],
      [top - 2, steps - 0.5],
      [top - 1, steps],
    ]
    for (const [i, [to, b]] of points.entries()) {
      if (y > to) continue
      if (i === 0) return 0
      const [from, a] = points[i - 1]!
      return -(a + ((b - a) * (y - from)) / (to - from))
    }
    return -steps
  }

export const next = (at: Vec, dir: Dir, k = 1) => add(at, DIRS[dir], k)
export type { State }
