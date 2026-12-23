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
  normalize,
  route,
  type State,
} from '../../lanternfold/src/engine/world.ts'
import { canMove } from '../../lanternfold/src/engine/solver.ts'
import { reatomProgress } from '../../lanternfold/src/progress.ts'
import { levels, type TurnLevel } from './levels/index.ts'
import {
  type Look,
  nearLook,
  nextTurn,
  pull,
  scenesOf,
  type Seen,
  statesOf,
  type TurnMove,
  turnBy,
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
  const scenes = scenesOf(compiled, level)
  const goal = findSpot(compiled.spots, level.goal).id

  const parts = level.groups.flatMap(({ id, mover }) => {
    if (!mover) return []
    return {
      id,
      mover,
      /** Snapped pose. A turn counts on after a full circle. */
      value: atom(mover.start, `${name}.${id}.value`),
      /** Where it came to rest on the screen. `null`: a finger holds it. */
      shown: atom<number | null>(mover.start, `${name}.${id}.shown`),
    }
  })
  type TurnPart = (typeof parts)[number]
  const state = computed<State>(
    () =>
      Object.fromEntries(
        parts.map((p) => [p.id, normalize(p.mover, p.value())]),
      ),
    `${name}.state`,
  )
  const still = computed(
    () => parts.every((p) => p.shown() === p.value()),
    `${name}.still`,
  )
  /** Which views exist depends on the parts. */
  const scene = computed(() => scenes(state()), `${name}.scene`)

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
  const pulled = atom(0, `${name}.pulled`)
  /** False joints that the robot went over in this level. */
  const crossed = atom(0, `${name}.crossed`)

  /** The gates that the robot went through, two by two. */
  const jumps = atom<readonly (readonly [number, number])[]>(
    [],
    `${name}.jumps`,
  )

  /** The view under the feet, while the robot goes over a false joint. */
  const crossing = atom<number | null>(null, `${name}.crossing`)

  /**
   * The camera. Nothing tears the picture while the robot is on the joint, and
   * nothing joins while a part is on its way.
   */
  const seen = computed<Seen>(() => {
    const { views } = scene()
    const feet = crossing()
    if (won() || !isLive()) {
      return { look: look(), view: null, close: null, warmth: 0 }
    }
    if (feet !== null) {
      return {
        look: nearLook(views[feet]!.look, look()),
        view: feet,
        close: feet,
        warmth: 1,
      }
    }
    return still()
      ? pull(look(), views)
      : { look: look(), view: null, close: null, warmth: 0 }
  }, `${name}.seen`)
  /**
   * A part that lands in a view moves the camera a little. Until the camera is
   * there, the floors do not meet on the screen, and nobody can cross.
   */
  const glide = reatomBoolean(false, `${name}.glide`)
  const view = computed(() => (glide() ? null : seen().view), `${name}.view`)
  /** What looks connected now. It follows from the parts and the view. */
  const graph = computed(() => {
    const now = view()
    return now === null ? scene().still : scene().graphs[now]!
  }, `${name}.graph`)

  /** A part waits for the robot to finish its step. Then the robot rides. */
  const mayPull = (part: TurnPart) =>
    !won() && !step() && canMove(compiled, scene().still, at(), part.id)
  const pullPart = action((part: TurnPart, notches: number) => {
    const { mover, value } = part
    const { min = -Infinity, max = Infinity } = mover
    const to = Math.max(min, Math.min(max, value() + notches))
    const next = scenes({ ...state(), [part.id]: normalize(mover, to) })
    if (!mayPull(part) || !next.still.spots[at()]!.active) return
    hint.set(null)
    pulled.set((n) => n + 1)
    value.set(to)
  }, `${name}.pullPart`)

  const turn = action((yaw: number, pitch: number) => {
    const [low, high] = level.pitch
    // The hand that shows this turn stays until the player is there.
    if (hint()?.kind !== 'turn') hint.set(null)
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
    const to = scene().views[close]!.look
    const k = Math.min(1, dt * 7)
    look.set((from) => ({
      yaw: from.yaw + turnBy(from.yaw, to.yaw) * k,
      pitch: from.pitch + (to.pitch - from.pitch) * k,
    }))
  }, `${name}.settle`)

  /** Around the finished level, or around the title. */
  const drift = action((yaw: number) => {
    look.set((from) => ({ ...from, yaw: from.yaw + yaw }))
  }, `${name}.drift`)

  /** Parts and camera have come to rest. */
  const ready = () => still() && !glide()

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
      while (isLive() && !ready()) await wrap(sleep(SWING_MS))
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
      if (!edge.real) {
        crossed.set((n) => n + 1)
        const { ends } = scene()
        const gate = (spot: number, port: number) =>
          ends.findIndex((e) => e.spot === spot && e.port === port)
        const pair = [gate(at(), edge.out), gate(edge.to, edge.in)] as const
        jumps.set((list) => [...list, pair])
      }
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
    while (isLive() && (walking() || !ready())) await wrap(sleep(SWING_MS))
    if (won() || !isLive()) return
    const from = { state: state(), at: at(), view: view() }
    hint.set(nextTurn(compiled, level, scenes, from, goal))
  }, `${name}.help`)

  return {
    level,
    isLive,
    compiled,
    scenes,
    states: statesOf(level),
    scene,
    parts,
    state,
    still,
    goal,
    look,
    held,
    seen,
    view,
    glide,
    graph,
    at,
    step,
    target,
    walking,
    won,
    hint,
    turned,
    pulled,
    crossed,
    jumps,
    mayPull,
    pullPart,
    crossing,
    turn,
    settle,
    drift,
    canReach,
    walk,
    help,
  }
}
export type TurnGame = ReturnType<typeof reatomTurnGame>

export const progress = reatomProgress(levels, 'lanternturn')
const run = atom(0, 'turn.run')
export const levelIndex = atom(0, 'turn.levelIndex')
export const game = computed((): TurnGame => {
  run()
  const current: TurnGame = reatomTurnGame(
    levels[levelIndex()]!,
    () => game() === current && progress.screen() === 'play',
  )
  return current
}, 'turn.game')
/** Nobody plays any more: all that waits for the screen comes to an end. */
export const close = action(() => {
  run.set((n) => n + 1)
  progress.screen.setTitle()
}, 'turn.close')
export const open = action((index: number) => {
  levelIndex.set(index)
  run.set((n) => n + 1)
  progress.screen.setPlay()
}, 'turn.open')
