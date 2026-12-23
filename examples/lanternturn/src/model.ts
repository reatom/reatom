import {
  action,
  atom,
  computed,
  reatomBoolean,
  sleep,
  wrap,
} from '@reatom/core'

import {
  compile,
  type Edge,
  findSpot,
  route,
} from '../../lanternfold/src/engine/world.ts'
import { levels, type TurnLevel } from './levels/index.ts'
import {
  graphFrom,
  type Look,
  pull,
  type Seen,
  solveTurns,
  type TurnMove,
  turnBy,
  viewsOf,
} from './views.ts'

export interface Step {
  from: number
  edge: Edge
  start: number
  ms: number
}

const STEP_MS = 235
const SWING_MS = 30

export const reatomTurnGame = (
  level: TurnLevel,
  isLive: () => boolean,
  name = `turn.${level.id}`,
) => {
  const compiled = compile(level)
  const views = viewsOf(compiled, level)
  // The levels do not move, so every graph is known before the game begins.
  const graphs = {
    still: graphFrom(compiled, level, null),
    views: views.map((view) => graphFrom(compiled, level, view)),
  }
  const goal = findSpot(compiled.spots, level.goal).id

  /** Where the finger wants the camera. */
  const look = atom<Look>(level.look, `${name}.look`)
  const held = reatomBoolean(false, `${name}.held`)
  const at = atom(findSpot(compiled.spots, level.start).id, `${name}.at`)
  const step = atom<Step | null>(null, `${name}.step`)
  const target = atom<number | null>(null, `${name}.target`)
  const walking = reatomBoolean(false, `${name}.walking`)
  const won = reatomBoolean(false, `${name}.won`)
  const hint = atom<TurnMove | null>(null, `${name}.hint`)
  const turned = atom(0, `${name}.turned`)

  /** The view under the feet, while the robot goes over a false joint. */
  const crossing = atom<number | null>(null, `${name}.crossing`)

  /** The camera. Nothing tears the picture while the robot is on the joint. */
  const seen = computed<Seen>(() => {
    const feet = crossing()
    if (feet === null) return pull(look(), views)
    return { look: views[feet]!.look, view: feet, close: feet, warmth: 1 }
  }, `${name}.seen`)
  const view = computed(() => seen().view, `${name}.view`)
  /** What looks connected now. It follows from the view alone. */
  const graph = computed(() => {
    const now = view()
    return now === null ? graphs.still : graphs.views[now]!
  }, `${name}.graph`)

  const turn = action((yaw: number, pitch: number) => {
    const [low, high] = level.pitch
    hint.set(null)
    turned.set((n) => n + Math.abs(yaw) + Math.abs(pitch))
    look.set((now) => ({
      yaw: now.yaw + yaw,
      pitch: Math.max(low, Math.min(high, now.pitch + pitch)),
    }))
  }, `${name}.turn`)

  /** Without a finger the camera rolls the last bit into the notch. */
  const settle = action((dt: number) => {
    const { look: shown, close, view: now } = seen()
    if (now !== null) {
      if (look() !== shown && crossing() === null) look.set(shown)
      return
    }
    if (close === null || shown === look()) return
    const to = views[close]!.look
    const k = Math.min(1, dt * 7)
    look.set((from) => ({
      yaw: from.yaw + turnBy(from.yaw, to.yaw) * k,
      pitch: from.pitch + (to.pitch - from.pitch) * k,
    }))
  }, `${name}.settle`)

  const canReach = (to: number) =>
    route(graph(), step()?.edge.to ?? at(), to) !== null

  const walk = action(async (to: number) => {
    if (won() || !isLive()) return
    hint.set(null)
    target.set(to)
    if (walking()) return
    walking.setTrue()
    let clock = performance.now()
    while (isLive()) {
      const aim = target()
      if (aim === null || aim === at()) break
      const now = graph()
      const way = route(now, at(), aim)
      // The picture came apart: the robot waits where it is, on firm ground.
      if (!way?.length) break
      const edge = now.edges[at()]!.find((e) => e.to === way[0])!
      if (!edge.real) crossing.set(view())
      const time = performance.now()
      const start = Math.max(clock, time - 40)
      const kind = now.spots[edge.to]!.spot.kind
      const ms = STEP_MS * (kind === 'stair' ? 1.35 : 1)
      clock = start + ms
      step.set({ from: at(), edge, start, ms })
      await wrap(sleep(Math.max(0, clock - performance.now())))
      if (!isLive()) break
      at.set(edge.to)
      step.set(null)
      crossing.set(null)
      if (edge.to === goal) {
        won.setTrue()
        break
      }
    }
    step.set(null)
    crossing.set(null)
    target.set(null)
    walking.setFalse()
  }, `${name}.walk`)

  const help = action(async () => {
    while (isLive() && walking()) await wrap(sleep(SWING_MS))
    if (won() || !isLive()) return
    hint.set(solveTurns(graphs, at(), goal, view())?.[0] ?? null)
  }, `${name}.help`)

  return {
    level,
    compiled,
    views,
    graphs,
    goal,
    look,
    held,
    seen,
    view,
    graph,
    at,
    step,
    target,
    walking,
    won,
    hint,
    turned,
    crossing,
    turn,
    settle,
    canReach,
    walk,
    help,
  }
}
export type TurnGame = ReturnType<typeof reatomTurnGame>

const run = atom(0, 'turn.run')
export const levelIndex = atom(0, 'turn.levelIndex')
export const game = computed((): TurnGame => {
  run()
  const current: TurnGame = reatomTurnGame(
    levels[levelIndex()]!,
    () => game() === current,
  )
  return current
}, 'turn.game')
export const open = action((index: number) => {
  levelIndex.set(index)
  run.set((n) => n + 1)
}, 'turn.open')
