import {
  clashes,
  compile,
  findSpot,
  startState,
  type State,
} from '../../lanternfold/src/engine/world.ts'
import type { TurnLevel } from '../src/levels/index.ts'
import {
  allJoints,
  angleBetween,
  directionOf,
  holdOf,
  placeBlocks,
  type Position,
  pull,
  scenesOf,
  solveTurns,
  statesOf,
  type TurnMove,
} from '../src/views.ts'

/** Pim, with the lamp on the head. */
const TALL = 1.35

/** The rules of a level. Each one returns what is wrong. */
export const inspect = (level: TurnLevel) => {
  const compiled = compile(level)
  const scenes = scenesOf(compiled, level)
  const start: Position = {
    state: startState(level),
    at: findSpot(compiled.spots, level.start).id,
    view: null,
  }
  const goal = findSpot(compiled.spots, level.goal).id
  const movers = level.groups.filter((g) => g.mover)
  const solve = (
    from = start,
    options: Parameters<typeof solveTurns>[5] = {},
  ) => solveTurns(compiled, level, scenes, from, goal, options)

  const states = statesOf(level)

  /** Everything a player can get into. */
  const positions = () => {
    const list: Position[] = []
    solveTurns(compiled, level, scenes, start, -1, {
      visit: ({ state, at, view }) => list.push({ state, at, view }),
    })
    return list
  }

  const tell = (answer: TurnMove[]) => {
    let { state } = start
    return answer
      .map((m) => {
        if (m.kind === 'walk') return `→${compiled.spots[m.to]!.block.at}`
        if (m.kind === 'part') {
          state = { ...state, [m.id]: m.value }
          return `${m.id}=${m.value}`
        }
        const { yaw, pitch } = scenes(state).views[m.view]!.look
        return `view ${Math.round(yaw)}°/${Math.round(pitch)}°`
      })
      .join('  ')
  }

  const joints = () =>
    states.flatMap((state) =>
      allJoints(compiled, level, state)
        .filter((j) => j.verdict !== 'out of reach')
        .map((j) => ({ ...j, state })),
    )

  const rules = {
    'needs its views and every part': () => {
      const bad: string[] = []
      if (!solve()) bad.push('no solution')
      if (solve(start, { views: false })) bad.push('works without a view')
      for (const { id } of movers) {
        const parts = movers.map((g) => g.id).filter((other) => other !== id)
        if (solve(start, { parts })) bad.push(`works without the ${id}`)
      }
      return bad
    },

    'needs every joint': () => {
      const kinds = new Set(level.wanted.map((w) => [...w.ends].sort().join()))
      return [...kinds].filter((kind) => {
        // The same level, but this joint never opens.
        const [a, b] = kind.split(',').map(Number)
        const cut = (state: State) => {
          const scene = scenes(state)
          const [from, to] = [scene.ends[a!]!.spot, scene.ends[b!]!.spot]
          return {
            ...scene,
            graphs: scene.graphs.map((graph) => ({
              ...graph,
              edges: graph.edges.map((list, at) =>
                list.filter(
                  (e) =>
                    e.real ||
                    !(
                      (at === from && e.to === to) ||
                      (at === to && e.to === from)
                    ),
                ),
              ),
            })),
          }
        }
        return solveTurns(compiled, level, cut, start, goal) !== null
      })
    },

    'has exactly the joints that it names': () => {
      const name = (state: State, ends: readonly number[]) =>
        `${JSON.stringify(state)} ${[...ends].sort()}`
      const spell = (list: TurnLevel['wanted'] = []) =>
        list.flatMap(({ state, ends }) =>
          states
            .filter((s) => Object.entries(state).every(([k, v]) => s[k] === v))
            .map((s) => name(s, ends)),
        )
      const named = {
        joined: new Set(spell(level.wanted)),
        covered: new Set(spell(level.covered)),
      }
      const bad = [...level.wanted, ...(level.covered ?? [])]
        .filter((joint) => !spell([joint]).length)
        .map((joint) => `no such pose: ${JSON.stringify(joint.state)}`)
      for (const { verdict, state, far, near } of joints()) {
        const id = name(state, [far, near])
        if (verdict === 'joined' || verdict === 'covered') {
          if (!named[verdict].delete(id))
            bad.push(`not named: ${verdict} ${id}`)
        } else bad.push(`half hidden: ${id}`)
      }
      for (const id of named.joined) bad.push(`never joins: ${id}`)
      for (const id of named.covered) bad.push(`never covered: ${id}`)
      return bad
    },

    'has views that never pull at the same time': () =>
      states.flatMap((state) => {
        const { views } = scenes(state)
        return views.flatMap((a, i) =>
          views.slice(i + 1).flatMap((b) => {
            const angle = angleBetween(a.direction, b.direction)
            const need = holdOf(a).hold + holdOf(b).hold + holdOf(a).pull * 2
            return angle > need ? [] : [`${angle} ≤ ${need}`]
          }),
        )
      }),

    'begins away from every view': () =>
      states.flatMap((state) => {
        const { views } = scenes(state)
        const far = views.every(
          (v) => angleBetween(directionOf(level.look), v.direction) > 25,
        )
        return far && pull(level.look, views).warmth < 0.6
          ? []
          : [JSON.stringify(state)]
      }),

    'never gets anybody stuck': () =>
      positions()
        .filter((from) => !solve(from))
        .map((from) => JSON.stringify(from)),

    'has parts that never cut into anything, also on the way': () => {
      const bad = states.flatMap((state) => clashes(compiled, state))
      for (const { id, mover } of movers) {
        const { kind, axis, dir, pivot, pace = 1, max } = mover!
        for (const state of states) {
          const all = placeBlocks(compiled, level, state)
          const own = all.filter((b) => b.group === id)
          const others = all.filter((b) => b.group !== id)
          if (kind === 'slide') {
            if (dir !== '+y') bad.push(`${id} slides to the side`)
            // The whole way to the next notch, with the robot.
            const rise = state[id]! < max! ? pace : 0
            const meets = others.some(({ min, max }) =>
              own.some(
                (b) =>
                  [0, 2].every(
                    (k) =>
                      b.min[k]! < max[k]! - 0.01 && min[k]! < b.max[k]! - 0.01,
                  ) &&
                  b.min[1] < max[1] + (rise && TALL) &&
                  min[1] < b.max[1] + rise + TALL,
              ),
            )
            if (meets) bad.push(`${id} meets something at ${state[id]}`)
            continue
          }
          if (axis !== 'y') bad.push(`${id} turns over`)
          const [px, , pz] = pivot!
          // Everything that the part and the robot on it sweep over.
          const reach = Math.max(
            1.35,
            ...own.map(({ min, max }) =>
              Math.hypot(
                Math.max(Math.abs(min[0] - px), Math.abs(max[0] - px)),
                Math.max(Math.abs(min[2] - pz), Math.abs(max[2] - pz)),
              ),
            ),
          )
          const low = Math.min(...own.map((b) => b.min[1])) - 0.35
          const high = Math.max(...own.map((b) => b.max[1])) + TALL
          for (const { group, min, max } of others) {
            const away = Math.hypot(
              Math.max(min[0] - px, px - max[0], 0),
              Math.max(min[2] - pz, pz - max[2], 0),
            )
            const apart = min[1] >= high || max[1] + TALL <= low
            if (!apart && away < reach) bad.push(`${id} meets ${group}`)
          }
        }
      }
      return [...new Set(bad)]
    },

    'leaves room for the robot on every floor': () =>
      states.flatMap((state) => {
        const blocks = placeBlocks(compiled, level, state)
        return scenes(state)
          .still.spots.filter(({ center: [x, y, z], normal, spot }) => {
            if (normal[1] < 0.5) return false
            const low = y + (spot.kind === 'stair' ? 0.6 : 0.1)
            return blocks.some(
              ({ min, max }) =>
                x > min[0] &&
                x < max[0] &&
                z > min[2] &&
                z < max[2] &&
                max[1] > low &&
                min[1] < y + TALL,
            )
          })
          .map(({ center }) => `no room at ${center}`)
      }),
  }
  return { compiled, scenes, states, solve, positions, joints, tell, rules }
}
