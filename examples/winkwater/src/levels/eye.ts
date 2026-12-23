import { add, type Block, type Plant, type Vec } from '../rules.ts'
import { level, stone } from './build.ts'

/** From this side the island is whole: yaw 45, pitch 35. */
const gap: Vec = [2, 2, 2]
/** The island as it was. `P` is the path, `#` is grass, `^` is a small hill. */
const island = [
  ' ^^#### ', // z = -2
  '^######^',
  '#PPPPPPo', // z = 0
  '########',
  ' ####### ', // z = 2
  '   ###  ',
]
/** The first column of the second half, for each row. */
const cut = [5, 5, 4, 4, 3, 3]
const [LEFT, BACK] = [-3, -2]

const isMoved = (column: number, row: number) => column >= cut[row]
const move = (at: Vec, column: number, row: number) =>
  isMoved(column, row) ? add(at, gap) : at
const blocks = island.flatMap((line, row) =>
  [...line].flatMap((kind, column): Block[] => {
    if (kind === ' ') return []
    const at = move([column + LEFT, 0, row + BACK], column, row)
    const moved = isMoved(column, row)
    if (kind === 'P') return [{ at, type: 'p', moved }]
    const grass: Block = { at, type: 'g', moved }
    return kind === '^'
      ? [grass, { at: add(at, [0, 1, 0]), type: 'g', moved }]
      : [grass]
  }),
)
const plant = (
  kind: Plant['kind'],
  x: number,
  y: number,
  z: number,
  more = {},
): Plant => ({
  kind,
  at: move([x, y, z], x - LEFT, z - BACK),
  ...more,
})
const place = (x: number, y: number, z: number) =>
  move([x, y, z], x - LEFT, z - BACK)

/** What touches in the picture is joined: here it is the whole island. */
export const eye = level('eye', {
  start: place(-1, 0, 0),
  goal: place(3, 0, 0),
  pot: place(4, 0, 0),
  look: { yaw: -28, pitch: 28 },
  gap,
  blocks: [blocks],
  ends: [stone('a', place(0, 0, 0), '+x'), stone('b', place(1, 0, 0), '-x')],
  plants: [
    plant('arch', 1, 0, -1, { side: 1 }),
    plant('arch', 2, 0, -1, { side: -1 }),
    plant('tree', -2, 1, -2, { size: 1.5 }),
    plant('tree', -1, 1, -2, { size: 1.05 }),
    plant('tree', 3, 0, -2, { size: 1.35 }),
    plant('tree', 4, 1, -1, { size: 0.95 }),
    plant('dandelion', -3, 1, -1),
    plant('dandelion', 4, 0, 1),
    plant('bush', -3, 0, 1),
    plant('bush', 3, 0, 2),
    plant('mushroom', -1, 0, 2),
  ],
})
