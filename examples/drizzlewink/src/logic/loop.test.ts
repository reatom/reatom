import { expect, test } from 'vitest'
import { levels } from '../levels'
import { board, offset, type Point } from './board'
import { initial, solve } from './game'
import { impossibleLoop, structure } from './loop'

// Independent checker paths in node order, with signed displacement along
// (1,1,1). Preserve the traversal direction, including the uphill return.
const proofs: Record<string, [number, number[]][]> = {
  'Growing tower': [
    [-4, [1, 17, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]],
    [-4, [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 17, 13, 12]],
  ],
  'Always up': [
    [
      -3,
      [0, 20, 21, 19, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 18, 17, 0],
    ],
  ],
  'The flat way up': [[4, [0, 6, 13, 12, 11, 5, 4, 3, 15, 14, 2, 1, 0]]],
  'Front door to the roof': [
    [4, [3, 14, 22, 21, 20, 13, 12, 11, 19, 18, 10, 9, 3]],
    [4, [4, 3, 14, 22, 21, 20, 13, 12, 11, 19, 18, 10, 9, 8, 4]],
    [4, [1, 0, 3, 14, 22, 21, 20, 13, 12, 11, 19, 18, 10, 9, 8, 4, 1]],
    [4, [5, 4, 3, 14, 22, 21, 20, 13, 12, 11, 19, 18, 10, 9, 8, 7, 5]],
    [4, [2, 1, 0, 3, 14, 22, 21, 20, 13, 12, 11, 19, 18, 10, 9, 8, 7, 5, 2]],
  ],
  'Down to the roof': [
    [
      6,
      [
        0, 14, 17, 16, 13, 12, 11, 21, 20, 19, 10, 9, 8, 7, 6, 5, 4, 23, 22, 3,
        2, 1, 0,
      ],
    ],
  ],
  'The blue door': [
    [4, [1, 6, 7, 21, 20, 19, 8, 9, 10, 11, 23, 22, 12, 13, 1]],
    [4, [3, 1, 6, 7, 21, 20, 19, 8, 9, 10, 11, 23, 22, 12, 13, 14, 3]],
    [4, [5, 3, 1, 6, 7, 21, 20, 19, 8, 9, 10, 11, 23, 22, 12, 13, 14, 15, 5]],
  ],
}
for (const level of levels) {
  test(level.name + ' has the expected visible structure', () => {
    let state = initial(level)
    expect(impossibleLoop(board(level, state.poses))).toBeUndefined()
    const solution = solve(level)
    for (const _ of solution.witness!) state = solution.hint(state)!.after
    expect(state.robot).toBe(level.goal)
    const solved = board(level, state.poses)
    const loops = proofs[level.name] ?? []
    expect(Boolean(impossibleLoop(solved))).toBe(loops.length > 0)
    const links = structure(solved)
    for (const trail of level.trail?.loops ?? []) {
      for (const [i, from] of trail.entries()) {
        const to = trail[(i + 1) % trail.length]
        expect(links[from].has(to)).toBe(true)
      }
    }
    for (const [d, route] of loops) {
      expect(route.at(-1)).toBe(route[0])
      let sum: Point = [0, 0, 0]
      for (const [i, to] of route.slice(1).entries()) {
        const step = links[route[i]].get(to)
        expect(step).toBeDefined()
        sum = offset(sum, step!, 1)
      }
      expect(sum).toEqual([d, d, d])
    }
  })
}

test('only an unbroken, visible tower face connects two landings', () => {
  const tower = (walls: Point[]) =>
    board(
      {
        ...levels[0],
        stairs: [],
        mechanisms: [],
        tiles: [
          [0, 3, 0],
          [1, 0, 0],
        ],
        solids: walls.map((p) => ({ p, kind: 'tower' })),
      },
      [],
    )
  const stack: Point[] = [
    [0, 2, 0],
    [0, 1, 0],
  ]
  const full = tower(stack)
  expect(full.edges[0]).toEqual([])
  expect(structure(full)[0].get(1)).toEqual([1, -3, 0])
  expect(structure(tower(stack.slice(1)))[0].has(1)).toBe(false)
  const blocked = tower([...stack, [2, 3, 1]])
  expect(blocked.hidden.size).toBe(0)
  expect(structure(blocked)[0].has(1)).toBe(false)
})
