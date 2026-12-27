/**
 * The rules of the turning gardens, as pure functions. The game and the hints
 * use the same ones, so a hint is always a legal move.
 *
 * Each garden is a hub with a spring, and one path from it to every flower. The
 * camera has two views. In view 0 the halves of the aqueduct meet and the
 * spring fills the can. In view 1 the halves of the paths meet and Wink walks.
 */
export type TurnState = {
  /** 0 joins the aqueduct, 1 joins the paths. */
  view: 0 | 1
  /** 1 makes the wall a floor. The spring is dry then. */
  gravity: 0 | 1
  /** Which of the two linked stairs is up. */
  stairs: 0 | 1
  /** The flower where Wink stands, or `HUB`. */
  at: number
  /** Drops in the can. */
  water: number
  /** Flowers in bloom, the first one first. */
  order: number[]
  /** All flowers are in bloom, and in the order of `sequence`. */
  star: boolean
}

/** A number is a place to walk to: a flower, or `HUB`. */
export type TurnMove = 'view' | 'gravity' | 'stairs' | number

/** What the path to a flower needs. Without a value, both settings are good. */
export type Branch = { gravity?: 0 | 1; stairs?: 0 | 1 }

export type Plot = {
  id: string
  branches: Branch[]
  /** The watering order that gives the star. Empty means no star here. */
  sequence: number[]
  /** The garden that the star opens, by index in `plots`. */
  shortcut?: number
}

export const HUB = -1
/** The spring fills the can up to this. */
export const DROPS = 2

/** Flat paths need gravity 0 as soon as the garden has a wall to walk on. */
export const plots: Plot[] = [
  { id: 'turn-spring', branches: [{}, {}], sequence: [] },
  {
    id: 'turn-stairs',
    branches: [{ stairs: 0 }, { stairs: 1 }],
    sequence: [1, 0],
    shortcut: 3,
  },
  {
    id: 'turn-wall',
    branches: [{ gravity: 0 }, { gravity: 1 }],
    sequence: [1, 0],
    shortcut: 4,
  },
  {
    id: 'turn-refill',
    branches: [
      { gravity: 0, stairs: 0 },
      { gravity: 0, stairs: 1 },
      { gravity: 1 },
    ],
    sequence: [2, 1, 0],
  },
  {
    // The last two climb the wall: one up, one down over the raised stairs.
    id: 'turn-crown',
    branches: [
      { gravity: 0, stairs: 0 },
      { gravity: 0, stairs: 1 },
      { gravity: 1 },
      { gravity: 1, stairs: 1 },
    ],
    sequence: [3, 0, 2, 1],
  },
]

export const begin = (_plot: Plot): TurnState => ({
  view: 1,
  gravity: 0,
  stairs: 0,
  at: HUB,
  water: 0,
  order: [],
  star: false,
})

/** The path to this flower is whole, in the view for walking. */
const isOpen = ({ gravity, stairs }: Branch, state: TurnState) =>
  (gravity ?? state.gravity) === state.gravity &&
  (stairs ?? state.stairs) === state.stairs

/** Every legal move. A flower in bloom needs no water, so no walk goes there. */
export const available = (plot: Plot, state: TurnState): TurnMove[] => {
  const moves: TurnMove[] = ['view']
  if (state.at !== HUB) {
    if (state.view === 1) moves.push(HUB)
    return moves
  }
  if (plot.branches.some((b) => b.gravity !== undefined)) moves.push('gravity')
  if (plot.branches.some((b) => b.stairs !== undefined)) moves.push('stairs')
  if (state.view === 1 && state.water > 0) {
    plot.branches.forEach((branch, i) => {
      if (!state.order.includes(i) && isOpen(branch, state)) moves.push(i)
    })
  }
  return moves
}

/** The spring runs by itself as soon as nothing stops it. */
const fill = (state: TurnState): TurnState =>
  state.at === HUB && state.view === 0 && state.gravity === 0
    ? { ...state, water: DROPS }
    : state

const flip = (value: 0 | 1) => (value === 0 ? 1 : 0)

/** The state after a move. A move that is not legal gives back the same object. */
export const turn = (
  plot: Plot,
  state: TurnState,
  move: TurnMove,
): TurnState => {
  if (!available(plot, state).includes(move)) return state
  if (move === 'view') return fill({ ...state, view: flip(state.view) })
  if (move === 'gravity')
    return fill({ ...state, gravity: flip(state.gravity) })
  if (move === 'stairs') return { ...state, stairs: flip(state.stairs) }
  if (move === HUB) return { ...state, at: HUB }
  const order = [...state.order, move]
  return {
    ...state,
    at: move,
    water: state.water - 1,
    order,
    star:
      order.length === plot.branches.length &&
      order.length === plot.sequence.length &&
      order.every((flower, i) => flower === plot.sequence[i]),
  }
}

export const solved = (plot: Plot, state: TurnState): boolean =>
  state.order.length === plot.branches.length

/**
 * The shortest way from `state` to the win, or with `bonus` to the star. Gives
 * `[]` when it is already there. Gives `null` when there is no way: a flower
 * that got water too early loses the star until the garden begins again.
 */
export const solvePlot = (
  plot: Plot,
  state: TurnState,
  bonus = false,
): TurnMove[] | null => {
  const done = (s: TurnState) => (bonus ? s.star : solved(plot, s))
  const seen = new Set([JSON.stringify(state)])
  const queue: { state: TurnState; moves: TurnMove[] }[] = [
    { state, moves: [] },
  ]
  // The queue grows while the loop reads it.
  for (const node of queue) {
    if (done(node.state)) return node.moves
    for (const move of available(plot, node.state)) {
      const next = turn(plot, node.state, move)
      const key = JSON.stringify(next)
      if (seen.has(key)) continue
      seen.add(key)
      queue.push({ state: next, moves: [...node.moves, move] })
    }
  }
  return null
}
