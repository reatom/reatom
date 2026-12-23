// @jsxRuntime classic
// @jsx h
import { effect, wrap } from '@reatom/core'
import { h } from '@reatom/jsx'

import { type Game, peeking } from '../model.ts'
import type { Stage } from '../view/stage.ts'
import { Pointer } from './Pointer.tsx'

const stage = () =>
  (window as unknown as { lanternfold: { stage: Stage } }).lanternfold.stage

/**
 * A hand that shows the next move. It comes by itself when nothing happens for
 * a while, and the solver of the tests tells it where to go.
 */
export const Hand = ({ game }: { game: Game }) => {
  const wait = (el: HTMLElement) => {
    let start = 0
    let frame = 0
    let idle: ReturnType<typeof setTimeout>
    const watch = effect(() => {
      game.moves()
      game.at()
      game.still()
      const quiet = !peeking() && !game.won()
      clearTimeout(idle)
      if (quiet) {
        idle = setTimeout(
          wrap(() => game.help()),
          game.moves() ? 22_000 : 3_500,
        )
      }
    }, 'hand.watch')
    const show = effect(() => {
      const move = game.hint()
      cancelAnimationFrame(frame)
      if (!move || game.won() || peeking()) {
        el.style.opacity = '0'
        return
      }
      start = performance.now()
      const draw = wrap(() => {
        const t = ((performance.now() - start) / 1700) % 1
        const press = Math.min(1, t * 5) * Math.min(1, (1 - t) * 5)
        const k = Math.min(1, Math.max(0, (t - 0.2) / 0.55))
        const ease = k * k * (3 - 2 * k)
        // The hand goes the way of a finger, also around a wheel.
        const [x, y] =
          move.kind === 'walk'
            ? stage().spotOnScreen(move.to)
            : stage().handleOnScreen(move.group, move.by * ease)
        el.style.opacity = String(press)
        el.style.transform = `translate(${x}px, ${y}px) scale(${1.25 - 0.25 * press})`
        frame = requestAnimationFrame(draw)
      })
      draw()
    }, 'hand.show')
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(idle)
      watch.unsubscribe()
      show.unsubscribe()
    }
  }
  return <Pointer ref={wait} />
}
