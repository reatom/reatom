import { OrthographicCamera, Vector3 } from 'three'
import { expect, test } from 'vitest'
import { levels } from '../levels'
import {
  board,
  foot,
  project,
  type Level,
  type Point,
  type Stair,
} from './board'
import { impossibleLoop } from './loop'

const flight: Stair = { p: [0, 0, 0], dir: [-1, 0, 0] }
const terrace: Level = {
  ...levels[0],
  tiles: [
    [1, 0, 0],
    [-1, 1, 0],
  ],
  stairs: [flight],
  mechanisms: [],
  solids: [],
  start: 0,
  goal: 1,
}

test('walk up and down a real flight through its two ends', () => {
  const b = board(terrace, [])
  expect(b.points[2]).toEqual([0, 0.5, 0])
  expect(b.edges[2].map((e) => [e.to, e.projected])).toEqual([
    [0, false],
    [1, false],
  ])
  expect(foot(b, 0, 2, 0.5)).toEqual([0.5, 0, 0])
  expect(foot(b, 0, 2, 0.75)).toEqual([0.25, 0.25, 0])
  expect(foot(b, 2, 1, 0.25)).toEqual([-0.25, 0.75, 0])
  expect(foot(b, 2, 1, 0.5)).toEqual([-0.5, 1, 0])
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    expect(foot(b, 1, 2, t)).toEqual(foot(b, 2, 1, 1 - t))
    expect(foot(b, 2, 0, t)).toEqual(foot(b, 0, 2, 1 - t))
  }
})

test('a false joint changes depth at the high port, in either direction', () => {
  const b = board({ ...terrace, tiles: [[-3, -1, -2]] }, [])
  expect(b.edges[1]).toEqual([
    { to: 0, projected: true, exit: [-0.5, 1, 0], entry: [-2.5, -1, -2] },
  ])
  expect(foot(b, 1, 0, 0.5)).toEqual([-2.5, -1, -2])
  expect(foot(b, 0, 1, 0.5)).toEqual([-0.5, 1, 0])
  for (const t of [0.25, 0.49, 0.5, 0.51, 0.75]) {
    const up = project(foot(b, 1, 0, t))
    const down = project(foot(b, 0, 1, 1 - t))
    for (const i of [0, 1]) expect(up[i]).toBeCloseTo(down[i], 12)
  }
})

test('two flights form one straight screen path through a real or false joint', () => {
  for (const p of [
    [-1, 1, 0],
    [-3, -1, -2],
  ] as const) {
    const b = board(
      { ...terrace, tiles: [], stairs: [flight, { ...flight, p }] },
      [],
    )
    expect(b.edges[0][0].projected).toBe(p[1] !== 1)
    for (const t of [0, 0.25, 0.49, 0.5, 0.51, 0.75, 1]) {
      const screen = project(foot(b, 0, 1, t))
      const expected = project([-t, 0.5 + t, 0])
      for (const i of [0, 1]) expect(screen[i]).toBeCloseTo(expected[i], 12)
    }
  }
})

test('the side of a flight and coincident flights do not connect', () => {
  const side = board({ ...terrace, tiles: [[0, 0, 1]] }, [])
  expect(side.hidden.size).toBe(0)
  expect(side.edges).toEqual([[], []])
  const same = board(
    { ...terrace, tiles: [], stairs: [flight, { ...flight, p: [2, 2, 2] }] },
    [],
  )
  expect([...same.hidden]).toEqual([0])
  expect(same.edges).toEqual([[], []])
})

test('rotations and slides transform both ends and retain node IDs', () => {
  const member = {
    id: 'flight',
    tiles: [],
    solids: [],
    stairs: [{ p: [1, 0, 1], dir: [0, 0, -1] }],
    handle: { p: [1, 0, 1], face: 'top' },
    detents: [0, 1],
    wrap: false,
    start: 0,
  } as const
  const turn: Level = {
    ...terrace,
    stairs: [],
    mechanisms: [{ ...member, kind: 'turn', pivot: [0, 0, 1] }],
  }
  const turned = board(turn, [1])
  expect(turned.stairs.get(2)).toEqual({ p: [0, 0, 0], dir: [-1, 0, 0] })
  expect(turned.edges[2].map((e) => e.to)).toEqual([0, 1])
  expect(turned.owners[2]).toBe('flight')
  const slid = board(
    { ...turn, mechanisms: [{ ...member, kind: 'slide', axis: [0, 1, 0] }] },
    [1],
  )
  expect(slid.stairs.get(2)).toEqual({ p: [1, 1, 1], dir: [0, 0, -1] })
  expect(slid.ports[2].map((a) => a.mid)).toEqual([
    [1, 1, 1.5],
    [1, 2, 0.5],
  ])
})

test('a partial overlap hides the whole node in either depth order', () => {
  const blocked = board(
    { ...terrace, solids: [{ kind: 'wall', p: [0, 1, 1] }] },
    [],
  )
  expect(blocked.hidden.has(2)).toBe(true)
  expect(blocked.edges[2]).toEqual([])
  const behind = board({ ...terrace, tiles: [[0, 0, -1]] }, [])
  expect([...behind.hidden]).toEqual([0])
  const edgeOn = board(
    { ...terrace, tiles: [], stairs: [{ p: [0, 0, 0], dir: [1, 0, 0] }] },
    [],
  )
  expect([...edgeOn.hidden]).toEqual([0])
})

test('both endpoints of projected ports coincide in the render camera', () => {
  const b = board({ ...terrace, tiles: [[-3, -1, -2]] }, [])
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
  camera.position.set(12, 12, 12)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  const high = b.ports[1][1]
  const flat = b.ports[0][0]
  for (const dz of [-0.5, 0.5]) {
    const points = [high, flat].map(({ mid: [x, y, z] }) => {
      const v = new Vector3(x, y, z + dz).project(camera)
      const [u, w] = project([x, y, z + dz])
      expect(v.x).toBeCloseTo(u, 12)
      expect(v.y).toBeCloseTo(w, 12)
      return v
    })
    expect(points[0].x).toBeCloseTo(points[1].x, 12)
    expect(points[0].y).toBeCloseTo(points[1].y, 12)
  }
})

test('a loop can climb and return to the same screen position', () => {
  const b = board(
    {
      ...terrace,
      tiles: [
        [1, 0, 0],
        [-1, 1, 0],
        [-2, 0, -2],
        [-1, 0, -2],
        [0, 0, -2],
        [1, 0, -2],
        [1, 0, -1],
      ],
    },
    [],
  )
  expect(impossibleLoop(b)).toEqual({
    loop: [0, 7, 1, 2, 3, 4, 5, 6, 0],
    displacement: [1, 1, 1],
  })
})

test('a square with cancelling depth jumps closes in 3D', () => {
  const b = board(
    {
      ...terrace,
      stairs: [],
      tiles: [
        [0, 0, 0],
        [3, 2, 2],
        [3, 2, 3],
        [0, 0, 1],
      ],
    },
    [],
  )
  expect(b.edges.map((es) => es.length)).toEqual([2, 2, 2, 2])
  expect(impossibleLoop(b)).toBeUndefined()
})
