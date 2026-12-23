// @jsxRuntime classic
// @jsx h
import { effect, wrap } from '@reatom/core'
import { h } from '@reatom/jsx'

import { Pointer } from '../../lanternfold/src/ui/Pointer.tsx'
import type { TurnGame } from './model.ts'
import type { TurnStage } from './stage.ts'
import { turnBy } from './views.ts'

const theStage = () =>
  (window as unknown as { lanternturn: { stage: TurnStage } }).lanternturn.stage

/** The way of a finger for the next move, from 0 to 1. */
const wayOf = (game: TurnGame): ((k: number) => [number, number]) | null => {
  const move = game.hint()
  const stage = theStage()
  if (!move) return null
  if (move.kind === 'walk') return () => stage.spotOnScreen(move.to)
  if (move.kind === 'part') {
    return (k) => {
      const path = stage.handlePath(move.id, move.by)
      return path[Math.round(k * (path.length - 1))]!
    }
  }
  const to = game.scene().views[move.view]?.look ?? game.look()
  const [from, end] = stage.swipePath(
    turnBy(game.look().yaw, to.yaw),
    to.pitch - game.look().pitch,
  )
  return (k) => [
    from[0] + (end[0] - from[0]) * k,
    from[1] + (end[1] - from[1]) * k,
  ]
}

/**
 * A hand that shows the next move: a tap, a pull or a turn of the world. It
 * comes when somebody asks, and by itself when nothing happens for a while.
 */
export const Guide = ({ game, first }: { game: TurnGame; first: boolean }) => {
  const run = (el: HTMLElement) => {
    let frame = 0
    let start = 0
    let idle: ReturnType<typeof setTimeout>
    const watch = effect(() => {
      const touched = game.turned() + game.pulled() + game.at() + game.crossed()
      const quiet = !game.held() && !game.won() && !game.hint()
      clearTimeout(idle)
      if (!quiet) return
      const isNew = first && !game.turned() && !game.crossed()
      idle = setTimeout(
        wrap(() => void game.help()),
        isNew ? 1500 : touched ? 25_000 : 12_000,
      )
    }, 'guide.watch')
    const show = effect(() => {
      cancelAnimationFrame(frame)
      if (!game.hint() || game.held() || game.won()) {
        el.style.opacity = '0'
        return
      }
      start = performance.now()
      let round = -1
      let way: ReturnType<typeof wayOf> = null
      const draw = wrap(() => {
        const time = (performance.now() - start) / 1900
        // The scene may have turned since the last round.
        if (Math.floor(time) !== round) {
          round = Math.floor(time)
          way = wayOf(game)
        }
        if (!way) return
        const t = time % 1
        const press = Math.min(1, t * 5) * Math.min(1, (1 - t) * 5)
        const k = Math.min(1, Math.max(0, (t - 0.2) / 0.55))
        const [x, y] = way(k * k * (3 - 2 * k))
        el.style.opacity = String(press)
        el.style.transform = `translate(${x}px, ${y}px) scale(${1.25 - 0.25 * press})`
        frame = requestAnimationFrame(draw)
      })
      draw()
    }, 'guide.show')
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(idle)
      watch.unsubscribe()
      show.unsubscribe()
    }
  }
  return <Pointer ref={run} />
}
