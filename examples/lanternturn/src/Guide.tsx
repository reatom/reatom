// @jsxRuntime classic
// @jsx h
import { effect, wrap } from '@reatom/core'
import { h } from '@reatom/jsx'

import { HandIcon } from '../../lanternfold/src/ui/Hand.tsx'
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
  return (k) => {
    // To the view, and not longer than a thumb can go.
    const to = game.scene().views[move.view]?.look ?? game.look()
    const [dx, dy] = stage.swipeTo(
      turnBy(game.look().yaw, to.yaw),
      to.pitch - game.look().pitch,
    )
    const short = Math.min(1, 170 / (Math.hypot(dx, dy) || 1))
    const { clientWidth: w, clientHeight: hh } = document.documentElement
    return [w / 2 + dx * short * (k - 0.5), hh * 0.66 + dy * short * (k - 0.5)]
  }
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
      const draw = wrap(() => {
        const way = wayOf(game)
        if (!way) return
        const t = ((performance.now() - start) / 1900) % 1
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
  return (
    <div
      ref={run}
      aria-hidden="true"
      css={`
        position: absolute;
        left: 0;
        top: 0;
        opacity: 0;
        pointer-events: none;
        transform-origin: 0 0;
        filter: drop-shadow(0 4px 8px rgba(40, 20, 70, 0.45));
        &::before {
          content: '';
          position: absolute;
          left: -24px;
          top: -24px;
          width: 48px;
          height: 48px;
          border-radius: 50%;
          background: rgba(255, 246, 216, 0.35);
          border: 3px solid #fff6d8;
          box-sizing: border-box;
        }
        svg {
          position: absolute;
          left: -13px;
          top: -5px;
        }
      `}
    >
      <HandIcon />
    </div>
  )
}
