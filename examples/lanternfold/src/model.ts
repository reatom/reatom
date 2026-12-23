import {
  action,
  atom,
  computed,
  reatomBoolean,
  reatomEnum,
  sleep,
  withAbort,
  withLocalStorage,
  wrap,
} from '@reatom/core'

import type { Level } from './engine/build.ts'
import { canMove, type Move, nextMove } from './engine/solver.ts'
import {
  compile,
  type Edge,
  findSpot,
  graphOf,
  normalize,
  route,
  settle,
  startState,
  type State,
} from './engine/world.ts'
import { levels } from './levels/index.ts'

export interface Step {
  from: number
  edge: Edge
  start: number
  ms: number
}

export interface Joint {
  from: number
  to: number
  /** Ports that seem to touch. */
  out: number
  in: number
}

const STEP_MS = 235

/**
 * Everything that happens in one level, without a single pixel. `isLive` says
 * whether somebody still plays it: long commands stop when nobody does.
 */
export const reatomGame = (
  level: Level,
  isLive: () => boolean,
  name = `game.${level.id}`,
) => {
  const compiled = compile(level)
  const { spots } = compiled
  const goal = findSpot(spots, level.goal).id
  const plates = (level.plates ?? []).map((plate) => ({
    ...plate,
    spot: findSpot(spots, plate).id,
  }))
  const sparks = (level.sparks ?? []).map((place) => findSpot(spots, place).id)

  const first = startState(level)
  const parts = level.groups.flatMap((group) => {
    if (!group.mover) return []
    const { mover, id } = group
    return {
      id,
      mover,
      /** Snapped pose. A turn counts on after a full circle. */
      value: atom(mover.start, `${name}.${id}.value`),
      /**
       * The pose where the part came to rest on the screen. The view sets it,
       * and it is `null` while a finger holds the part.
       */
      shown: atom<number | null>(first[id]!, `${name}.${id}.shown`),
    }
  })
  type GamePart = (typeof parts)[number]

  const pressed = atom<readonly number[]>([], `${name}.pressed`)

  const state = computed<State>(
    () =>
      settle(
        level,
        Object.fromEntries(
          parts.map((p) => [p.id, normalize(p.mover, p.value())]),
        ),
      ),
    `${name}.state`,
  )
  /** What looks connected right now. It follows from the poses alone. */
  const graph = computed(() => graphOf(compiled, state()), `${name}.graph`)
  /** Where a part has to go. Nobody drags an `auto` part: it follows. */
  const goalOf = (part: GamePart) =>
    part.mover.auto ? state()[part.id]! : part.value()
  const still = computed(
    () => parts.every((p) => p.shown() === goalOf(p)),
    `${name}.still`,
  )

  const at = atom(findSpot(spots, level.start).id, `${name}.at`)
  const step = atom<Step | null>(null, `${name}.step`)
  const target = atom<number | null>(null, `${name}.target`)
  const walking = reatomBoolean(false, `${name}.walking`)
  const found = atom<readonly number[]>([], `${name}.found`)
  const won = reatomBoolean(false, `${name}.won`)
  /** False joints that the robot went over: here is the trick. */
  const crossed = atom<readonly Joint[]>([], `${name}.crossed`)
  const hint = atom<Move | null>(null, `${name}.hint`)
  /** Someone touched the level: the first lesson is over. */
  const moves = atom(0, `${name}.moves`)

  const canReach = (to: number) =>
    route(graph(), step()?.edge.to ?? at(), to) !== null

  const arrive = action((spot: number) => {
    const spark = sparks.indexOf(spot)
    if (spark !== -1 && !found().includes(spark)) {
      found.set((list) => [...list, spark])
    }
    const plate = plates.find((p) => p.spot === spot)
    if (plate && !pressed().includes(spot)) {
      pressed.set((list) => [...list, spot])
      for (const part of parts) {
        const value = plate.set[part.id]
        if (value !== undefined) part.value.set(value)
      }
    }
    if (spot === goal) {
      target.set(null)
      won.setTrue()
    }
  }, `${name}.arrive`)

  /** Walks step by step, so the way can change under the feet. */
  const walk = action(async (to: number) => {
    if (won() || !isLive()) return
    hint.set(null)
    moves.set((n) => n + 1)
    target.set(to)
    if (walking()) return
    walking.setTrue()
    let clock = performance.now()
    while (isLive()) {
      while (isLive() && !still()) await wrap(sleep(30))
      const aim = target()
      if (aim === null || aim === at()) break
      const way = route(graph(), at(), aim)
      if (!way?.length) break
      const edge = graph().edges[at()]!.find((e) => e.to === way[0])!
      const now = performance.now()
      const start = Math.max(clock, now - 40)
      const kind = graph().spots[edge.to]!.spot.kind
      const ms = STEP_MS * (edge.bend ? 1.9 : kind === 'stair' ? 1.35 : 1)
      clock = start + ms
      step.set({ from: at(), edge, start, ms })
      await wrap(sleep(Math.max(0, clock - performance.now())))
      if (!isLive()) break
      if (!edge.real) {
        const joint = { from: at(), to: edge.to, out: edge.out, in: edge.in }
        crossed.set((list) => [...list, joint])
      }
      at.set(edge.to)
      step.set(null)
      arrive(edge.to)
    }
    step.set(null)
    target.set(null)
    walking.setFalse()
  }, `${name}.walk`)

  const mayMove = (part: GamePart) =>
    !won() && canMove(compiled, graph(), at(), part.id)

  /** One notch, for a tap on a wheel. Slides go there and back. */
  const nudge = action((part: GamePart) => {
    if (!mayMove(part) || step() || !still()) return false
    const { mover, value } = part
    let to = value() + 1
    if (mover.max !== undefined && to > mover.max) to = mover.min ?? 0
    if (!fits(part, to)) return false
    hint.set(null)
    moves.set((n) => n + 1)
    value.set(to)
    return true
  }, `${name}.nudge`)

  /** The robot must still have a floor and air above it. */
  const fits = (part: GamePart, value: number) => {
    const next = settle(level, {
      ...state(),
      [part.id]: normalize(part.mover, value),
    })
    return graphOf(compiled, next).spots[at()]!.active
  }

  /** Shows the next move, as soon as the robot and the parts stand still. */
  const help = action(async () => {
    while (isLive() && (walking() || !still())) await wrap(sleep(60))
    if (won() || !isLive()) return
    const down = plates.flatMap((p, i) =>
      pressed().includes(p.spot) ? [i] : [],
    )
    hint.set(
      nextMove(compiled, { state: state(), at: at(), pressed: down }, goal),
    )
  }, `${name}.help`).extend(withAbort())

  return {
    level,
    compiled,
    goal,
    plates,
    sparks,
    parts,
    pressed,
    state,
    graph,
    goalOf,
    still,
    at,
    step,
    target,
    walking,
    found,
    won,
    crossed,
    hint,
    moves,
    canReach,
    walk,
    mayMove,
    fits,
    nudge,
    help,
  }
}

export type Game = ReturnType<typeof reatomGame>

export const screen = reatomEnum(['title', 'map', 'play'], 'screen')
export const levelIndex = atom(0, 'levelIndex')

/** Lanterns that burn, and the fireflies found on the way. */
export const lit = atom<readonly string[]>([], 'lit').extend(
  withLocalStorage('lanternfold.lit'),
)
export const fireflies = atom<Readonly<Record<string, readonly number[]>>>(
  {},
  'fireflies',
).extend(withLocalStorage('lanternfold.fireflies'))
export const sound = reatomBoolean(true, 'sound').extend(
  withLocalStorage('lanternfold.sound'),
)

/** The camera leaves its place, and the trick falls apart. */
export const peeking = reatomBoolean(false, 'peeking')

/** The same after a win, for a moment: what was it, really? */
export const revealing = reatomBoolean(false, 'revealing')
export const reveal = action(async (done: Game) => {
  await wrap(sleep(1800))
  if (game() !== done || peeking()) return
  revealing.setTrue()
  await wrap(sleep(4400))
  if (game() === done) revealing.setFalse()
}, 'reveal')

const run = atom(0, 'run')
export const game = computed((): Game => {
  run()
  const current: Game = reatomGame(
    levels[levelIndex()]!,
    () => game() === current && screen() === 'play',
  )
  return current
}, 'game')

export const isOpen = (index: number) =>
  index === 0 ||
  lit().includes(levels[index - 1]!.id) ||
  lit().includes(levels[index]!.id)

export const play = action((index: number) => {
  peeking.setFalse()
  revealing.setFalse()
  levelIndex.set(index)
  run.set((n) => n + 1)
  screen.setPlay()
}, 'play')

export const restart = action(() => {
  peeking.setFalse()
  revealing.setFalse()
  run.set((n) => n + 1)
}, 'restart')

export const finish = action((done: Game) => {
  const { id } = done.level
  if (!lit().includes(id)) lit.set((list) => [...list, id])
  const before = fireflies()[id] ?? []
  const all = [...new Set([...before, ...done.found()])]
  if (all.length !== before.length) {
    fireflies.set((map) => ({ ...map, [id]: all }))
  }
}, 'finish')

export const moonPhase = computed(
  () => levels.filter((l) => lit().includes(l.id)).length / levels.length,
  'moonPhase',
)
