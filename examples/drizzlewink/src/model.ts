import { action, atom, computed, withChangeHook } from '@reatom/core'
import { board, type Level } from './logic/board'
import {
  initial,
  solve,
  legalMoves,
  type Command,
  type Move,
  type State,
} from './logic/game'

type Feedback =
  { kind: 'unreachable'; tile: number } | { kind: 'refused'; mechanism: string }
type Screen = 'title' | 'play' | 'levels' | 'finale'

let serial = 0

export function reatomGame(level: Level, onComplete = () => {}) {
  const history = atom([initial(level)], 'game.history')
  const state = computed(() => history().at(-1)!, 'game.state')
  const motion = atom<(Move & { id: number; from: State }) | null>(
    null,
    'game.motion',
  )
  const hint = atom<{ id: number; command: Command; route: number[] } | null>(
    null,
    'game.hint',
  )
  const feedback = atom<(Feedback & { id: number }) | null>(
    null,
    'game.feedback',
  )
  // The held part until it crosses its first detent.
  const drag = atom<string | null>(null, 'game.drag')
  const scene = computed(() => board(level, state().poses), 'game.board')
  const moves = computed(
    () => legalMoves(level, state(), scene()),
    'game.moves',
  )
  const enabled = computed<ReadonlySet<string>>(
    () =>
      new Set(
        moves().flatMap(({ command: c }) => ('move' in c ? [c.move] : [])),
      ),
    'game.enabled',
  )
  const complete = computed(() => state().robot === level.goal, 'game.complete')
  const solution = computed(() => solve(level), 'game.solution')

  function clear() {
    hint.set(null)
    feedback.set(null)
  }
  function begin(move: Move | undefined, failure: Feedback) {
    if (motion() || complete()) return
    if (!move) {
      feedback.set({ ...failure, id: ++serial })
      return
    }
    clear()
    motion.set({ ...move, id: ++serial, from: state() })
  }
  const walk = action(
    (tile: number) =>
      begin(
        moves().find(({ command: c }) => 'walk' in c && c.walk === tile),
        { kind: 'unreachable', tile },
      ),
    'game.walk',
  )
  // Continue the last direction until an end stop. Derive it from
  // committed poses so undo and reset also restore the tap direction.
  function tapDelta(i: number) {
    const m = level.mechanisms[i]
    const command = hint()?.command
    if (command && 'move' in command && command.move === m.id)
      return command.delta
    if (m.wrap) return 1
    const pose = state().poses[i]
    if (pose === 0) return 1
    if (pose === m.detents.length - 1) return -1
    const last = history().findLast((s) => s.poses[i] !== pose)
    return last && last.poses[i] > pose ? -1 : 1
  }
  const move = action((id: string, delta?: -1 | 1) => {
    const i = level.mechanisms.findIndex((m) => m.id === id)
    const direction = delta ?? (i >= 0 ? tapDelta(i) : undefined)
    begin(
      moves().find(
        ({ command: c }) =>
          'move' in c && c.move === id && c.delta === direction,
      ),
      { kind: 'refused', mechanism: id },
    )
  }, 'game.move')
  const showHint = action(() => {
    if (motion()) return
    const next = solution().hint(state())
    if (next)
      hint.set({ id: ++serial, command: next.command, route: next.route })
  }, 'game.showHint')
  const finishMotion = action((id: number) => {
    const active = motion()
    if (active?.id !== id) return
    history.set([...history(), active.after])
    motion.set(null)
    if (complete()) onComplete()
  }, 'game.finishMotion')
  const undo = action(() => {
    // Cancel an uncommitted drag without undoing the previous move.
    if (drag() !== null && !motion()) {
      drag.set(null)
      return
    }
    clear()
    if (motion()) motion.set(null)
    else if (history().length > 1) history.set(history().slice(0, -1))
  }, 'game.undo')
  const reset = action(() => {
    drag.set(null)
    clear()
    motion.set(null)
    history.set([initial(level)])
  }, 'game.reset')
  return {
    level,
    state,
    scene,
    motion,
    drag,
    moves,
    complete,
    enabled,
    hint,
    feedback,
    walk,
    move,
    showHint,
    finishMotion,
    undo,
    reset,
  }
}

// Read and write independently. A browser may permit reads but reject writes.
function preference<T>(
  name: string,
  fallback: T,
  valid: (value: unknown) => value is T,
) {
  const key = 'drizzlewink.v1.' + name
  let value = fallback
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (valid(saved)) value = saved
  } catch {
    // Missing storage or malformed data. Keep the default.
  }
  return atom<T>(value, 'app.' + name).extend(
    withChangeHook((next) => {
      try {
        localStorage.setItem(key, JSON.stringify(next))
      } catch {
        // Continue in memory when storage is disabled or full.
      }
    }),
  )
}

export function reatomApp(levels: readonly Level[]) {
  const screen = atom<Screen>('title', 'app.screen')
  const index = atom(0, 'app.index')
  const completed = preference<number>(
    'completed',
    0,
    (n): n is number =>
      typeof n === 'number' &&
      Number.isInteger(n) &&
      n >= 0 &&
      n <= levels.length,
  )
  const sound = preference<boolean>(
    'sound',
    true,
    (v): v is boolean => typeof v === 'boolean',
  )
  const entry = atom(0, 'app.entry')
  const game = computed(() => {
    entry()
    const i = index()
    return reatomGame(levels[i], () =>
      completed.set(Math.max(completed(), i + 1)),
    )
  }, 'app.game')
  function enter(i: number, target: Screen) {
    game().reset()
    index.set(i)
    entry.set(entry() + 1)
    screen.set(target)
  }
  const play = action((i = Math.min(completed(), levels.length - 1)) => {
    if (Number.isInteger(i) && i >= 0 && i < levels.length && i <= completed())
      enter(i, 'play')
  }, 'app.play')
  const home = action(() => enter(0, 'title'), 'app.home')
  const openLevels = action(() => enter(index(), 'levels'), 'app.openLevels')
  const next = action(() => {
    if (!game().complete()) return
    if (index() === levels.length - 1) screen.set('finale')
    else play(index() + 1)
  }, 'app.next')
  return { screen, index, completed, sound, game, play, home, openLevels, next }
}
