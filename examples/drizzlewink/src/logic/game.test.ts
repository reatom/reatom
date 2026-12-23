import { levels } from '../levels'
import { expect, test } from 'vitest'
import { OrthographicCamera, Vector3 } from 'three'
import { board, project, transform, type Level, type Point } from './board'
import { initial, legalMoves, reach, solve } from './game'

const bridge: Level = {
  ...levels[0],
  stairs: [],
  solids: [],
  tiles: [
    [-2, 0, 0],
    [3, 2, 2],
    [3, 2, 3],
  ],
  mechanisms: [
    {
      id: 'bridge',
      kind: 'turn',
      pivot: [-1, 0, 0],
      tiles: [
        [-1, 0, 0],
        [0, 0, 0],
      ],
      solids: [],
      handle: { p: [-1, 0, 0], face: 'top' },
      detents: [1, 0],
      start: 0,
      wrap: false,
    },
  ],
  start: 0,
  goal: 2,
}

function pair(b: Point) {
  return board(
    { ...bridge, tiles: [[0, 0, 0], b], mechanisms: [], start: 0, goal: 1 },
    [],
  )
}

test('true neighbor and false joint retain both anchors', () => {
  expect(pair([1, 0, 0]).edges[0]).toEqual([
    { to: 1, projected: false, exit: [0.5, 0, 0], entry: [0.5, 0, 0] },
  ])
  expect(pair([3, 2, 2]).edges[1]).toEqual([
    { to: 0, projected: true, exit: [2.5, 2, 2], entry: [0.5, 0, 0] },
  ])
})
test('shifted edge and corner alone cannot connect', () => {
  expect(pair([4, 2, 2]).edges[0]).toEqual([])
  expect(pair([1, 0, 1]).edges[0]).toEqual([])
  expect(() => pair([1, 0, 0.25])).toThrow(/integer/)
})
test('side walls and multiple partners invalidate a pose', () => {
  expect(pair([-1, -2, -2]).hidden).toEqual(new Set([1]))
  expect(() =>
    board(
      {
        ...bridge,
        mechanisms: [],
        tiles: [
          [0, 0, 0],
          [1, 0, 0],
          [3, 2, 2],
        ],
      },
      [],
    ),
  ).toThrow(/Ambiguous/)
})
test('exact slide, negative turn, wrong pose', () => {
  expect(
    transform(
      {
        ...bridge.mechanisms[0],
        id: 's',
        kind: 'slide',
        axis: [0, 0, 1],
        tiles: [],
        detents: [-2],
        start: 0,
      },
      [1, 2, 3],
      0,
    ),
  ).toEqual([1, 2, 1])
  expect(
    transform({ ...bridge.mechanisms[0], detents: [-1] }, [0, 0, 0], 0),
  ).toEqual([-1, 0, 1])
  expect(board(bridge, [0]).edges[4].map((e) => e.to)).toEqual([3])
  expect(board(bridge, [1]).edges[4].map((e) => e.to)).toEqual([1, 3])
})
test('orthographic camera agrees in CSS pixels', () => {
  const camera = new OrthographicCamera(-1.95, 1.95, 4.22, -4.22, 0.1, 100)
  camera.position.set(12, 12, 12)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  for (const p of [
    [3, 2, 2],
    [-1, 0, 1],
    [0.5, 0, -0.5],
    [2.5, 2, 1.5],
  ] as const) {
    const v = new Vector3(...p).project(camera)
    const [u, w] = project(p)
    expect(195 * v.x).toBeCloseTo(100 * u, 9)
    expect(422 * v.y).toBeCloseTo(100 * w, 9)
  }
})
test('reach includes the start, respects goal stops and filters false joints', () => {
  const b = board(bridge, [1])
  expect([...reach(b, 3).keys()]).toEqual([3, 0, 4, 1, 2])
  expect(reach(b, 3).get(3)).toEqual([3])
  expect([...reach(b, 3, { goal: 1 }).keys()]).toEqual([3, 0, 4, 1])
  expect([...reach(b, 3, { physicalOnly: true }).keys()]).toEqual([3, 0, 4])
})

test('shortest witness requires both the turn and the illusion', () => {
  const result = solve(bridge)
  expect(result.witness).toEqual([{ move: 'bridge', delta: 1 }, { walk: 2 }])
  expect(result.deadEnds).toEqual([])
  for (const rules of [
    { frozen: true },
    { frozen: 'bridge' },
    { physicalOnly: true },
  ] as const)
    expect(solve(bridge, rules).witness).toBeUndefined()
  const b = board(bridge, [1])
  const moves = legalMoves(bridge, { robot: 3, poses: [1] }, b)
  expect(moves.every((m) => 'walk' in m.command)).toBe(true)
  expect(moves.find((m) => m.after.robot === 2)?.route).toEqual([3, 4, 1, 2])
})
test('pad blocks remote commands and unreachable goal yields dead ends', () => {
  const level: Level = {
    ...bridge,
    mechanisms: [{ ...bridge.mechanisms[0], pad: 1 }],
  }
  expect(legalMoves(level, initial(level), board(level, [0]))).toHaveLength(2)
  expect(solve(level).deadEnds).toHaveLength(3)
})

const expected: Record<string, [number, number]> = {
  Drawer: [2, 11],
  Valve: [2, 18],
  'Growing tower': [3, 52],
  'Always up': [3, 39],
  'The flat way up': [4, 50],
  'Front door to the roof': [5, 70],
  'Down to the roof': [6, 79],
  'The blue door': [6, 78],
}

for (const level of levels) {
  test(level.name + ' requires every mechanism and a projected edge', () => {
    const result = solve(level)
    expect([result.witness?.length, result.reached]).toEqual(
      expected[level.name],
    )
    expect(result.deadEnds).toEqual([])
    expect(solve(level, { physicalOnly: true }).witness).toBeUndefined()
    expect(solve(level, { frozen: true }).witness).toBeUndefined()
    for (const m of level.mechanisms)
      expect(solve(level, { frozen: m.id }).witness).toBeUndefined()
  })
}

test('a drawer cannot cover Wink on a neighboring tile', () => {
  const level: Level = {
    ...bridge,
    tiles: [
      [0, 0, 0],
      [-1, 0, 0],
    ],
    goal: 1,
    mechanisms: [
      {
        id: 'drawer',
        kind: 'slide',
        tiles: [],
        solids: [[1, 1, 1]],
        handle: { p: [1, 1, 1], face: 'top' },
        axis: [0, 0, 1],
        detents: [0, 2],
        start: 1,
        wrap: false,
      },
    ],
  }
  const hidden = board(level, [0])
  expect([...hidden.hidden]).toEqual([0])
  expect(hidden.edges).toEqual([[], []])
  const moves = legalMoves(level, initial(level), board(level, [1]))
  expect(moves.map((m) => m.command)).toEqual([{ walk: 1 }])
})
test('solids block a tile without becoming destinations', () => {
  const b = board({ ...bridge, solids: [{ p: [0, 2, 2], kind: 'wall' }] }, [1])
  expect(b.hidden.has(0)).toBe(true)
  expect(b.points).toHaveLength(5)
})
