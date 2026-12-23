import {
  type Compiled,
  type Graph,
  findSpot,
  graphOf,
  normalize,
  type Place,
  settle,
  type State,
} from './world.ts'

export type Move =
  | { kind: 'walk'; to: number; press?: boolean }
  | { kind: 'move'; group: string; by: 1 | -1; value: number }

export interface Position {
  state: State
  at: number
  /** Plates that are already down. */
  pressed: readonly number[]
}

export interface Solution {
  moves: Move[]
  /** Positions the search saw. */
  seen: number
}

/** The robot stays where it is when the part under it moves. */
export const canMove = (
  compiled: Compiled,
  graph: Graph,
  at: number,
  group: string,
): boolean => {
  const part = compiled.shape.groups.find((g) => g.id === group)!
  const { mover } = part
  if (!mover || mover.auto) return false
  const { normal } = graph.spots[at]!
  const axis = { x: 0, y: 1, z: 2 }[mover.axis ?? 'y']
  // A turn around the own axis of the robot does not change where "up" is.
  if (!mover.empty && (mover.kind === 'slide' || normal[axis] !== 0)) {
    return true
  }
  // Turning over with the robot on it would drop the robot.
  let id: string | undefined = graph.spots[at]!.spot.group
  while (id) {
    if (id === group) return false
    id = compiled.shape.groups.find((g) => g.id === id)?.parent
  }
  return true
}

/**
 * Searches everything the player can do and finds the way with the fewest turns
 * and pulls, then with the fewest steps. `honest` switches the illusions off,
 * which shows whether a level needs them.
 */
export const solve = (
  compiled: Compiled,
  from: Position,
  target: Place | number,
  {
    honest = false,
    limit = 60_000,
    visit,
  }: {
    honest?: boolean
    limit?: number
    visit?: (position: Position) => void
  } = {},
): Solution | null => {
  const { shape, spots } = compiled
  const goal = typeof target === 'number' ? target : findSpot(spots, target).id
  const plates = (shape.plates ?? []).map(
    (p) => findSpot(spots, { at: p.at, group: p.group }).id,
  )
  const movers = shape.groups.filter((g) => g.mover && !g.mover.auto)
  const graphs = new Map<string, Graph>()
  const graphAt = (state: State) => {
    const key = JSON.stringify(state)
    let graph = graphs.get(key)
    if (!graph) graphs.set(key, (graph = graphOf(compiled, state)))
    return graph
  }

  interface Item extends Position {
    /** Tiles since the last turn or pull, and before it. */
    steps: number
    back: Item | null
    move: Move | null
  }
  const seen = new Set<string>()
  let now: Item[][] = [[{ ...from, steps: 0, back: null, move: null }]]

  while (now.length) {
    // First every place on foot, the close ones first. Then one turn or pull.
    const later: Item[][] = []
    const put = (queue: Item[][], item: Item) =>
      (queue[item.steps] ??= []).push(item)
    for (let steps = 0; steps < now.length; steps++) {
      for (const item of now[steps] ?? []) {
        const key = `${item.at}|${item.pressed}|${JSON.stringify(item.state)}`
        if (seen.has(key)) continue
        seen.add(key)
        visit?.(item)
        if (seen.size > limit) return null
        if (item.at === goal) {
          const moves: Move[] = []
          for (let i: Item | null = item; i?.move; i = i.back) {
            moves.unshift(i.move)
          }
          return { moves: joinWalks(moves), seen: seen.size }
        }
        const graph = graphAt(item.state)
        for (const edge of graph.edges[item.at]!) {
          if (honest && !edge.real) continue
          let { state, pressed } = item
          const plate = plates.indexOf(edge.to)
          const press = plate !== -1 && !pressed.includes(plate)
          if (press) {
            pressed = [...pressed, plate].sort()
            state = settle(shape, { ...state, ...shape.plates![plate]!.set })
          }
          put(now, {
            state,
            pressed,
            at: edge.to,
            steps: steps + 1,
            back: item,
            move: { kind: 'walk', to: edge.to, press },
          })
        }
        for (const group of movers) {
          if (!canMove(compiled, graph, item.at, group.id)) continue
          for (const by of [1, -1] as const) {
            const value = normalize(group.mover!, item.state[group.id]! + by)
            if (value === item.state[group.id]) continue
            const state = settle(shape, { ...item.state, [group.id]: value })
            if (!graphAt(state).spots[item.at]!.active) continue
            put(later, {
              ...item,
              state,
              back: item,
              move: { kind: 'move', group: group.id, by, value },
            })
          }
        }
      }
    }
    now = later
  }
  return null
}

const joinWalks = (moves: Move[]) =>
  moves.filter(
    (move, i) =>
      move.kind !== 'walk' || move.press || moves[i + 1]?.kind !== 'walk',
  )

/** What to do now. It does not send the robot anywhere without a need. */
export const nextMove = (
  compiled: Compiled,
  from: Position,
  target: Place | number,
): Move | null => {
  const answer = solve(compiled, from, target)
  if (!answer) return null
  const [first, second] = answer.moves
  if (first?.kind !== 'walk' || first.press || second?.kind !== 'move') {
    return first ?? null
  }
  const { shape } = compiled
  const graph = graphOf(compiled, from.state)
  if (canMove(compiled, graph, from.at, second.group)) {
    const state = settle(shape, {
      ...from.state,
      [second.group]: second.value,
    })
    const turns = (moves: Move[]) =>
      moves.filter((m) => m.kind === 'move').length
    if (graphOf(compiled, state).spots[from.at]!.active) {
      const rest = solve(compiled, { ...from, state }, target)
      if (rest && turns(rest.moves) < turns(answer.moves)) return second
    }
  }
  return first
}

/** Every position a player can get into. */
export const reachable = (compiled: Compiled, from: Position): Position[] => {
  const all: Position[] = []
  const visit = ({ state, at, pressed }: Position) =>
    all.push({ state, at, pressed })
  solve(compiled, from, NOWHERE, { visit })
  return all
}
const NOWHERE = -1
