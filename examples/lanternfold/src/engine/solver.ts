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
  | { kind: 'walk'; to: number }
  | { kind: 'move'; group: string; by: 1 | -1; value: number }

interface Position {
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
  if (!mover.empty && (mover.kind === 'slide' || mover.axis === 'y')) {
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
 * Breadth-first search over everything the player can do. `honest` turns the
 * illusions off, which shows whether a level needs them.
 */
export const solve = (
  compiled: Compiled,
  from: Position,
  target: Place | number,
  { honest = false, limit = 60_000 } = {},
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
    back: Item | null
    move: Move | null
  }
  const seen = new Set<string>()
  const queue: Item[] = []
  const visit = (item: Item) => {
    const key = `${item.at}|${item.pressed}|${JSON.stringify(item.state)}`
    if (seen.has(key)) return
    seen.add(key)
    queue.push(item)
  }
  visit({ ...from, back: null, move: null })

  for (const item of queue) {
    if (seen.size > limit) return null
    if (item.at === goal) {
      const moves: Move[] = []
      for (let i: Item | null = item; i?.move; i = i.back) moves.unshift(i.move)
      return { moves: joinWalks(moves), seen: seen.size }
    }
    const graph = graphAt(item.state)
    for (const edge of graph.edges[item.at]!) {
      if (honest && !edge.real) continue
      let { state, pressed } = item
      const plate = plates.indexOf(edge.to)
      if (plate !== -1 && !pressed.includes(plate)) {
        pressed = [...pressed, plate].sort()
        state = settle(shape, { ...state, ...shape.plates![plate]!.set })
      }
      visit({
        state,
        pressed,
        at: edge.to,
        back: item,
        move: { kind: 'walk', to: edge.to },
      })
    }
    for (const group of movers) {
      if (!canMove(compiled, graph, item.at, group.id)) continue
      for (const by of [1, -1] as const) {
        const value = normalize(group.mover!, item.state[group.id]! + by)
        if (value === item.state[group.id]) continue
        const state = settle(shape, { ...item.state, [group.id]: value })
        if (!graphAt(state).spots[item.at]!.active) continue
        visit({
          ...item,
          state,
          back: item,
          move: { kind: 'move', group: group.id, by, value },
        })
      }
    }
  }
  return null
}

const joinWalks = (moves: Move[]) =>
  moves.filter(
    (move, i) => move.kind !== 'walk' || moves[i + 1]?.kind !== 'walk',
  )
