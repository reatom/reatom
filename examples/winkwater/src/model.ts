import {
  action,
  atom,
  computed,
  reatomBoolean,
  reatomEnum,
  sleep,
  withLocalStorage,
  wrap,
} from '@reatom/core'

import { levels } from './levels/index.ts'
import {
  budAt,
  faceTo,
  goalOf,
  type Level,
  type Link,
  linksOf,
  type Look,
  type Move,
  PITCH,
  pour as pourAt,
  pull,
  pullPart,
  same,
  see,
  type Seen,
  solve,
  startOf,
  type State,
  step as stepTo,
  turnBy,
  views,
} from './rules.ts'

/** One step of Wink, from the middle of a tile to the middle of the next. */
export interface Step {
  link: Link
  from: number
  to: number
  start: number
  ms: number
}

const STEP_MS = 260
const WAIT_MS = 30

export const reatomGarden = (
  level: Level,
  isLive: () => boolean,
  name = `garden.${level.id}`,
) => {
  const goal = goalOf(level)
  const state = atom<State>(startOf(level), `${name}.state`)
  /** Where the finger wants the camera. */
  const look = atom<Look>(level.look, `${name}.look`)
  const held = reatomBoolean(false, `${name}.held`)
  /** A part is on its way. No view holds the picture. */
  const loose = reatomBoolean(false, `${name}.loose`)
  /** Something grows or rises. Wink waits. */
  const busy = reatomBoolean(false, `${name}.busy`)
  const step = atom<Step | null>(null, `${name}.step`)
  const target = atom<number | null>(null, `${name}.target`)
  const walking = reatomBoolean(false, `${name}.walking`)
  const pouring = reatomBoolean(false, `${name}.pouring`)
  const won = reatomBoolean(false, `${name}.won`)
  const hint = atom<Move | null>(null, `${name}.hint`)
  /** How many tries in a row changed nothing. */
  const misses = atom(0, `${name}.misses`)
  /** Counts everything that a player does. */
  const deeds = atom(0, `${name}.deeds`)

  const found = computed(() => views(level, state()), `${name}.views`)
  const links = computed(() => linksOf(level, state()), `${name}.links`)

  /** The picture does not come apart while Wink is on a joint. */
  const seen = computed<Seen>(() => {
    const free = { look: look(), view: null, close: null, warmth: 0 }
    if (won() || loose() || !isLive()) return free
    if (step()?.link.kind === 'joint') {
      const list = found()
      const index = list.findIndex(
        (v) => state().view && same(v.direction, state().view!),
      )
      if (index >= 0) {
        const to = list[index].look
        const yaw = look().yaw + turnBy(look().yaw, to.yaw)
        return {
          look: { yaw, pitch: to.pitch },
          view: index,
          close: index,
          warmth: 1,
        }
      }
    }
    return pull(look(), found())
  }, `${name}.seen`)

  const turn = action((yaw: number, pitch: number) => {
    if (hint()?.kind !== 'turn') hint.set(null)
    deeds.set((n) => n + 1)
    look.set((now) => ({
      yaw: now.yaw + yaw,
      pitch: Math.max(PITCH[0], Math.min(PITCH[1], now.pitch + pitch)),
    }))
  }, `${name}.turn`)

  /**
   * The camera on the screen has moved. A way opens only when the camera stands
   * exactly in the view, so nobody walks over a visible gap.
   */
  const rest = action((isThere: boolean) => {
    if (won() || step()?.link.kind === 'joint') return
    const { view } = seen()
    const { q } = state()
    let next = state()
    if (view === null) {
      next = see(level, next, null)
      // It turns late, so it does not tremble between two sides.
      if (Math.abs(turnBy(look().yaw, q * 90)) > 50) {
        next = faceTo(level, next, ((Math.round(look().yaw / 90) % 4) + 4) % 4)
      }
    } else if (isThere) next = see(level, next, found()[view].direction)
    if (next !== state()) state.set(next)
  }, `${name}.rest`)

  /** Without a finger the camera rolls the last bit into the view. */
  const settle = action((dt: number) => {
    const { look: shown, close, view } = seen()
    if (step()) return
    if (view !== null) {
      if (look() !== shown) look.set(shown)
      return
    }
    if (close === null || shown === look()) return
    const to = found()[close].look
    const k = Math.min(1, dt * 7)
    look.set((from) => ({
      yaw: from.yaw + turnBy(from.yaw, to.yaw) * k,
      pitch: from.pitch + (to.pitch - from.pitch) * k,
    }))
  }, `${name}.settle`)

  /** Around the finished garden. */
  const drift = action((yaw: number) => {
    look.set((from) => ({ ...from, yaw: from.yaw + yaw }))
  }, `${name}.drift`)

  const movePart = action((id: string, value: number) => {
    const next = !won() && !step() && pullPart(level, state(), id, value)
    if (!next) return
    hint.set(null)
    misses.set(0)
    deeds.set((n) => n + 1)
    state.set(next)
  }, `${name}.movePart`)

  /** The next tiles of the shortest way. */
  const routeTo = (to: number, from = step()?.to ?? state().at) => {
    const back = new Map<number, Link | null>([[from, null]])
    const list = [from]
    for (const at of list) {
      if (at === to) break
      for (const link of links()) {
        if (link.a !== at && link.b !== at) continue
        const next = link.a === at ? link.b : link.a
        if (back.has(next)) continue
        back.set(next, link)
        list.push(next)
      }
    }
    if (!back.has(to)) return null
    const way: { to: number; link: Link }[] = []
    for (let at = to; back.get(at);) {
      const link = back.get(at)!
      way.unshift({ to: at, link })
      at = link.a === at ? link.b : link.a
    }
    return way
  }

  const walk = action(async (to: number) => {
    if (won() || pouring() || !isLive()) return
    hint.set(null)
    deeds.set((n) => n + 1)
    target.set(to)
    if (walking()) return
    walking.setTrue()
    while (isLive()) {
      while (isLive() && (loose() || busy())) await wrap(sleep(WAIT_MS))
      const aim = target()
      const { at } = state()
      if (!isLive() || aim === null || aim === at) break
      // The picture may have come apart: then Wink waits on firm ground.
      const next = routeTo(aim, at)?.[0]
      if (!next) break
      const { link } = next
      const long = Math.hypot(...link.from.map((x, i) => link.to[i] - x))
      const ms = STEP_MS * (1 + (link.kind === 'stem' ? long : 0))
      const start = performance.now()
      step.set({ link, from: at, to: next.to, start, ms })
      await wrap(sleep(ms))
      if (!isLive()) return
      misses.set(0)
      state.set(stepTo(level, state(), next.to))
      step.set(null)
      if (next.to === goal) {
        won.setTrue()
        break
      }
    }
    step.set(null)
    target.set(null)
    walking.setFalse()
  }, `${name}.walk`)

  /** The bud grows, or the drop falls beside it. */
  const water = action(async (bud: string) => {
    const end = level.ends.find((e) => e.id === bud)!
    if (won() || pouring() || !isLive() || state().stems[bud]) return
    const stand = level.blocks.findIndex((b) => same(b.at, end.stand!))
    if (state().at !== stand) await wrap(walk(stand))
    if (!isLive() || state().at !== stand || walking()) return
    hint.set(null)
    deeds.set((n) => n + 1)
    pouring.setTrue()
    await wrap(sleep(700))
    if (!isLive()) return
    const next = budAt(level, state()) && pourAt(level, state())
    if (next) {
      misses.set(0)
      state.set(next)
    } else misses.set((n) => n + 1)
    await wrap(sleep(500))
    pouring.setFalse()
  }, `${name}.water`)

  const miss = action(() => {
    misses.set((n) => n + 1)
  }, `${name}.miss`)

  /** Shows the next move. */
  const help = action(async () => {
    while (isLive() && (walking() || pouring() || loose() || busy()))
      await wrap(sleep(WAIT_MS))
    if (won() || !isLive()) return
    misses.set(0)
    const cost = (moves: Move[] | null) =>
      moves?.filter((m) => m.kind !== 'walk').length ?? Infinity
    const { moves } = solve(level, state())
    const deed = moves?.find((m) => m.kind !== 'walk')
    if (!moves || !deed) {
      hint.set(moves?.at(-1) ?? null)
      return
    }
    // A walk that only comes too early teaches nothing.
    const first = moves[0]
    if (first.kind === 'walk' && deed.kind === 'turn') {
      const there = views(level, state()).find((v) =>
        same(v.direction, deed.to),
      )
      const next = there && see(level, state(), there.direction)
      if (next && cost(solve(level, next).moves) < cost(moves)) {
        hint.set(deed)
        return
      }
    }
    if (first.kind !== 'walk') {
      hint.set(first)
      return
    }
    const until = moves.findIndex((m) => m.kind !== 'walk')
    hint.set(moves[until - 1])
  }, `${name}.help`)

  return {
    level,
    goal,
    isLive,
    state,
    look,
    held,
    loose,
    busy,
    step,
    target,
    walking,
    pouring,
    won,
    hint,
    misses,
    deeds,
    views: found,
    links,
    seen,
    turn,
    rest,
    settle,
    drift,
    movePart,
    routeTo,
    walk,
    water,
    miss,
    help,
  }
}
export type Garden = ReturnType<typeof reatomGarden>

export const screen = reatomEnum(['title', 'play'], 'screen')
export const done = atom<readonly string[]>([], 'done').extend(
  withLocalStorage('winkwater.done'),
)
const run = atom(0, 'run')
export const levelIndex = atom(0, 'levelIndex')
export const game = computed((): Garden => {
  run()
  const current: Garden = reatomGarden(
    levels[levelIndex()],
    () => game() === current && screen() === 'play',
  )
  return current
}, 'game')
export const open = action((index: number) => {
  levelIndex.set(index)
  run.set((n) => n + 1)
  screen.setPlay()
}, 'open')
export const finish = action((id: string) => {
  if (!done().includes(id)) done.set((list) => [...list, id])
}, 'finish')
