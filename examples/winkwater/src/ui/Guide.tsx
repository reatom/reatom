// @jsxRuntime classic
// @jsx h
import { effect, wrap } from '@reatom/core'
import { h } from '@reatom/jsx'

import type { Garden } from '../model.ts'
import type { Stage } from '../view/stage.ts'
import { Pointer } from './Pointer.tsx'

/**
 * A hand that shows the next move. It comes when somebody asks, when nothing
 * happens for a while, and after some tries that changed nothing.
 */
export const Guide = ({
  game,
  stage,
  first,
}: {
  game: Garden
  stage: () => Stage
  first: boolean
}) => {
  const run = (el: HTMLElement) => {
    let frame = 0
    let idle: ReturnType<typeof setTimeout>
    const watch = effect(() => {
      const deeds = game.deeds()
      const tired = game.misses() >= 3 || game.lost() >= 4
      const isOpen = game.isOpen()
      clearTimeout(idle)
      if (game.held() || game.won() || game.hint()) return
      idle = setTimeout(
        wrap(() => void game.help()),
        isOpen ? 3000 : tired ? 900 : first && !deeds ? 5000 : 20_000,
      )
    }, 'guide.watch')
    const show = effect(() => {
      const move = game.hint()
      cancelAnimationFrame(frame)
      if (!move || game.held() || game.won()) {
        el.style.opacity = '0'
        return
      }
      const start = performance.now()
      let round = -1
      let way = stage().pathOf(move)
      const draw = wrap(() => {
        const time = (performance.now() - start) / 1900
        // The garden may have turned since the last round.
        if (Math.floor(time) !== round) {
          round = Math.floor(time)
          way = stage().pathOf(move)
        }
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
