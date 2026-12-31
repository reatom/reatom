import { action, atom, computed, withLocalStorage } from '@reatom/core'

import { screen } from './model.ts'
import {
  available,
  begin,
  plots,
  solved,
  solvePlot,
  turn,
  type TurnMove,
  type TurnState,
} from './turns.ts'

/** One saved mark for each turning garden. A later plain win keeps the star. */
export const marks = atom<Record<string, 'bloom' | 'star'>>(
  {},
  'turns.marks',
).extend(withLocalStorage('winkwater.turns'))
export const unlocked = (index: number) =>
  index === 0 ||
  !!marks()[plots[index].id] ||
  !!marks()[plots[index - 1].id] ||
  plots.some((p) => p.shortcut === index && marks()[p.id] === 'star')

export interface Journey {
  move: TurnMove
  from: TurnState
  to: TurnState
}

function reatomRound(index: number) {
  const plot = plots[index]
  const name = plot.id
  const state = atom(begin(plot), name + '.state')
  const pending = atom<Journey | null>(null, name + '.pending')
  const hint = atom<TurnMove | null>(null, name + '.hint')
  const won = computed(() => solved(plot, state()), name + '.won')
  const moves = computed(
    () => (won() || pending() ? [] : available(plot, state())),
    name + '.moves',
  )
  const help = action((gold = false) => {
    if (won() || pending()) return
    const path =
      (gold && plot.sequence.length ? solvePlot(plot, state(), true) : null) ??
      solvePlot(plot, state())
    hint.set(path?.[0] ?? null)
  }, name + '.help')
  const play = action((move: TurnMove) => {
    if (won() || pending()) return false
    const from = state(),
      to = turn(plot, from, move)
    if (to === from) {
      help()
      return false
    }
    hint.set(null)
    pending.set({ from, to, move })
    return true
  }, name + '.play')
  // A walk ends only after the last drop has landed. Leaving mid-walk
  // discards this round without awarding a flower to the next one.
  const land = action((journey: Journey) => {
    if (pending() !== journey || round() !== self || screen() !== 'turns')
      return
    state.set(journey.to)
    pending.set(null)
    if (won())
      marks.set((old) => ({
        ...old,
        [plot.id]: journey.to.star ? 'star' : (old[plot.id] ?? 'bloom'),
      }))
  }, name + '.land')
  const self = {
    plot,
    index,
    state,
    pending,
    hint,
    won,
    moves,
    play,
    land,
    help,
  }
  return self
}
export type Round = ReturnType<typeof reatomRound>
export const round = atom<Round | null>(null, 'turns.round')
export const startPlot = action((index: number) => {
  if (!plots[index] || !unlocked(index)) return
  round.set(reatomRound(index))
  screen.setTurns()
}, 'turns.open')
