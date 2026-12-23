// @jsxRuntime classic
// @jsx h
import { effect } from '@reatom/core'
import { h } from '@reatom/jsx'

import { type Game, peeking } from '../model.ts'
import type { Stage } from '../view/stage.ts'

const stage = () =>
  (window as unknown as { lanternfold: { stage: Stage } }).lanternfold.stage

/**
 * A hand that shows the next move. It comes by itself when nothing happens for
 * a while, and the solver of the tests tells it where to go.
 */
export const Hand = ({ game }: { game: Game }) => {
  let from: [number, number] = [0, 0]
  let to: [number, number] | null = null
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
        idle = setTimeout(() => game.help(), game.moves() ? 25_000 : 5_500)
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
      const draw = () => {
        if (move.kind === 'walk') {
          from = stage().spotOnScreen(move.to)
          to = null
        } else {
          ;({ from, to } = stage().handleOnScreen(move.group, move.by))
        }
        const t = ((performance.now() - start) / 1700) % 1
        const press = Math.min(1, t * 5) * Math.min(1, (1 - t) * 5)
        const k = to ? Math.min(1, Math.max(0, (t - 0.2) / 0.55)) : 0
        const ease = k * k * (3 - 2 * k)
        const x = from[0] + ((to?.[0] ?? from[0]) - from[0]) * ease
        const y = from[1] + ((to?.[1] ?? from[1]) - from[1]) * ease
        el.style.opacity = String(press)
        el.style.transform = `translate(${x}px, ${y}px) scale(${1.25 - 0.25 * press})`
        frame = requestAnimationFrame(draw)
      }
      draw()
    }, 'hand.show')
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(idle)
      watch.unsubscribe()
      show.unsubscribe()
    }
  }
  return (
    <div
      ref={wait}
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
      <svg:svg viewBox="0 0 32 40" width="44" height="55">
        <svg:path
          d="M9 20V6.500a3 3 0 0 1 6 0V16l9.500 2.200A4.500 4.500 0 0 1 28 22.600V28c0 6-4 10-9.500 10-4.500 0-7-2-9-5.200L4.300 25c-1.500-2.500 1.600-5 3.700-3z"
          fill="#fffaf0"
          stroke="#54336b"
          stroke-width="2.200"
          stroke-linejoin="round"
        />
      </svg:svg>
    </div>
  )
}
