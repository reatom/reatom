import { board, type Board, type Level } from './board'

export interface State {
  robot: number
  poses: readonly number[]
}

export type Command = { walk: number } | { move: string; delta: -1 | 1 }
export interface Move {
  command: Command
  after: State
  route: number[]
}

export function initial(level: Level): State {
  return { robot: level.start, poses: level.mechanisms.map((m) => m.start) }
}

export interface Restrictions {
  frozen?: true | string
  physicalOnly?: boolean
}

// Breadth first discovery gives one shortest route per destination.
export function reach(
  board: Board,
  start: number,
  { goal, physicalOnly }: { goal?: number; physicalOnly?: boolean } = {},
) {
  const routes = new Map([[start, [start]]])
  for (const [tile, route] of routes) {
    if (tile === goal) continue
    for (const { to, projected } of board.edges[tile]) {
      if (routes.has(to) || (physicalOnly && projected)) continue
      routes.set(to, [...route, to])
    }
  }
  return routes
}

export function legalMoves(
  level: Level,
  state: State,
  b: Board,
  rules: Restrictions = {},
  getBoard = (poses: readonly number[]) => board(level, poses),
) {
  const { robot, poses } = state
  const moves: Move[] = []
  if (robot === level.goal) return moves
  const routes = reach(b, robot, {
    goal: level.goal,
    physicalOnly: rules.physicalOnly,
  })
  for (const [to, route] of routes) {
    if (to !== robot)
      moves.push({ command: { walk: to }, after: { robot: to, poses }, route })
  }
  level.mechanisms.forEach((m, i) => {
    if (
      rules.frozen === true ||
      rules.frozen === m.id ||
      b.owners[robot] === m.id ||
      (m.pad !== undefined && m.pad !== robot)
    )
      return
    for (const delta of [-1, 1] as const) {
      const count = m.detents.length
      const step = poses[i] + delta
      const next = m.wrap ? (step + count) % count : step
      if (m.detents[next] === undefined) continue
      const target = poses.with(i, next)
      if (getBoard(target).hidden.has(robot)) continue
      moves.push({
        command: { move: m.id, delta },
        after: { robot, poses: target },
        route: [],
      })
    }
  })
  return moves
}

const key = (s: State) => [s.robot, ...s.poses].join(',')

export function solve(level: Level, rules: Restrictions = {}) {
  const start = initial(level)
  const boards = new Map<string, Board>()
  const reached = new Map([[key(start), start]])
  function getBoard(poses: readonly number[]) {
    const id = poses.join(',')
    if (!boards.has(id)) boards.set(id, board(level, poses))
    return boards.get(id)!
  }
  const incoming = new Map<string, { source: string; move: Move }[]>()
  const distance = new Map<string, number>()
  const hints = new Map<string, Move>()
  for (const [id, state] of reached) {
    if (state.robot === level.goal) {
      distance.set(id, 0)
      continue
    }
    for (const move of legalMoves(
      level,
      state,
      getBoard(state.poses),
      rules,
      getBoard,
    )) {
      const dest = key(move.after)
      const sources = incoming.get(dest) ?? []
      sources.push({ source: id, move })
      incoming.set(dest, sources)
      if (!reached.has(dest)) reached.set(dest, move.after)
    }
  }
  // Reverse breadth-first search from every terminal state. The first
  // incoming step found for each source shortens its distance by one.
  for (const [id, d] of distance) {
    for (const { source, move } of incoming.get(id) ?? []) {
      if (distance.has(source)) continue
      distance.set(source, d + 1)
      hints.set(source, move)
    }
  }
  const hint = (state: State) => hints.get(key(state))
  const witness: Command[] = []
  for (let step = hint(start); step; step = hint(step.after))
    witness.push(step.command)
  const deadEnds = [...reached.values()].filter((s) => !distance.has(key(s)))
  return {
    witness: distance.has(key(start)) ? witness : undefined,
    deadEnds,
    reached: reached.size,
    hint,
  }
}
