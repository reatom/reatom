// @jsxRuntime classic
// @jsx h
// @jsxFrag hf
import { effect, wrap } from '@reatom/core'
import { h, hf } from '@reatom/jsx'
import { type Round, startPlot } from '../chapter.ts'
import { screen } from '../model.ts'
import { sounds } from '../sound.ts'
import { HUB, plots, type TurnMove } from '../turns.ts'
import type { Stage } from '../view/stage.ts'
import { Orchid, Star } from './Orchard.tsx'
import { RoundButton } from './RoundButton.tsx'
import { SoundButton } from './SoundButton.tsx'

export const Turns = ({ game: g, stage }: { game: Round; stage: Stage }) => {
  const plot = g.plot
  const wallAt = (i: number) =>
    i !== HUB &&
    (plot.branches[i].gravity ?? 0) !== g.state().gravity &&
    g.moves().includes('gravity')
  const target = (move: TurnMove) =>
    g.hint() === move ? 'hint' : g.moves().includes(move) ? 'ready' : 'off'
  const play = (move: TurnMove) => {
    if (!g.pending() && !g.won() && !g.play(move)) sounds.no()
  }
  let press: {
    x: number
    y: number
    id: number
    part: TurnMove | null
  } | null = null
  let dragged = false
  const stop = () => {
    press = null
    stage.turning?.preview(null)
  }
  const ref = () => {
    let timer: ReturnType<typeof setTimeout>
    const watch = effect(() => {
      clearTimeout(timer)
      if (!g.won() && !g.pending() && g.hint() === null) {
        const first = !g.state().water && !g.state().order.length
        timer = setTimeout(
          wrap(() => {
            if (!press) g.help()
          }),
          first ? 2700 : 8500,
        )
      }
    }, 'turns.idle')
    return () => {
      clearTimeout(timer)
      watch.unsubscribe()
      stop()
    }
  }
  const control = (move: 'view' | 'stairs' | 'gravity', label: string) => (
    <span data-move={move} data-mode={() => target(move)}>
      <RoundButton icon={move} label={label} onPress={() => play(move)} />
    </span>
  )
  return (
    <div
      data-turns={plot.id}
      ref={ref}
      css={`
        position: absolute;
        inset: 0;
        touch-action: none;
        header,
        footer,
        aside {
          display: flex;
          position: absolute;
          align-items: center;
          gap: 12px;
        }
        header {
          top: max(14px, env(safe-area-inset-top));
          left: 14px;
          right: 14px;
          justify-content: space-between;
          pointer-events: none;
        }
        header > div {
          display: flex;
          gap: 9px;
          pointer-events: auto;
        }
        section {
          position: absolute;
          inset: 0;
        }
        footer,
        aside {
          left: 50%;
          transform: translateX(-50%);
        }
        footer {
          bottom: max(24px, env(safe-area-inset-bottom));
        }
        aside {
          top: max(83px, calc(70px + env(safe-area-inset-top)));
          gap: 7px;
          pointer-events: none;
        }
        aside > div,
        aside > button {
          display: flex;
          gap: 3px;
          align-items: center;
          border-radius: 30px;
          background: #57334ad9;
          border: none;
          box-shadow: 0 3px 8px #69375422;
          padding: 5px 9px;
          min-height: 40px;
        }
        aside > button {
          pointer-events: auto;
          cursor: pointer;
        }
        aside span,
        footer span {
          display: flex;
          border-radius: 50%;
        }
        aside span[data-lit='yes'] {
          box-shadow: 0 0 0 2px #fff3a7;
        }
        aside button[data-lost='yes'] {
          opacity: 0.64;
        }
        section button {
          position: absolute;
          top: 0;
          left: 0;
          padding: 0;
          width: clamp(52px, 14vmin, 92px);
          aspect-ratio: 1;
          border: none;
          border-radius: 50%;
          background: none;
          cursor: pointer;
        }
        section button[data-mode='ready'] {
          border: 2px dashed #fff7c0;
          filter: drop-shadow(0 1px 3px #ac6724);
        }
        footer span[data-mode='off'] {
          opacity: 0.46;
        }
        footer span[data-mode='off'] button {
          cursor: default;
        }
        [data-mode='hint'] {
          box-shadow:
            0 0 0 4px #fff7db,
            0 0 0 8px #ffac1e,
            0 0 28px 12px #fff4a8;
          animation: signal 1.15s ease-in-out infinite alternate;
        }
        @keyframes signal {
          to {
            box-shadow:
              0 0 0 3px #fff7db,
              0 0 0 5px #ffac1e,
              0 0 12px 3px #fff4a8;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          [data-mode='hint'] {
            animation: none;
          }
        }
        @media (min-width: 570px) {
          aside {
            top: max(18px, env(safe-area-inset-top));
          }
        }
        @media (min-aspect-ratio: 6/5) and (max-height: 560px) {
          aside {
            top: 14px;
          }
          footer {
            left: auto;
            right: 16px;
            bottom: 16px;
            transform: none;
            flex-direction: column;
          }
          footer button[data-big='true'] {
            width: 60px;
            height: 60px;
          }
          header button,
          footer button {
            width: 44px;
            height: 44px;
          }
          section button {
            width: 44px;
          }
        }
      `}
    >
      <section
        on:pointerdown={(e: PointerEvent) => {
          if (press || g.pending() || g.won()) return
          dragged = false
          const target = e.target as Element
          const part =
            target === e.currentTarget
              ? (stage.turning?.pick(e.clientX, e.clientY) ?? null)
              : null
          press = { x: e.clientX, y: e.clientY, id: e.pointerId, part }
          target.setPointerCapture(e.pointerId)
        }}
        on:pointermove={(e: PointerEvent) => {
          if (!press || e.pointerId !== press.id) return
          const dx = e.clientX - press.x
          if (Math.abs(dx) > 9) dragged = true
          if (dragged && Math.abs(e.clientY - press.y) <= Math.abs(dx))
            stage.turning?.preview(
              Math.abs(
                g.state().view -
                  Math.min(1, Math.abs(dx) / (innerWidth * 0.32)),
              ),
            )
        }}
        on:pointercancel={stop}
        on:pointerup={(e: PointerEvent) => {
          if (!press || e.pointerId !== press.id) return
          const dx = Math.abs(e.clientX - press.x)
          const dy = Math.abs(e.clientY - press.y)
          const part = press.part
          stop()
          if (
            dy >= 18 &&
            dy > dx &&
            (part === 'stairs' || part === 'gravity')
          ) {
            dragged = true
            play(part)
          } else if (dx >= 24) {
            dragged = true
            play('view')
          } else if (part !== null && Math.max(dx, dy) < 10) play(part)
        }}
      >
        {[HUB, ...plot.branches.map((_, i) => i)].map((i) => (
          <button
            type="button"
            data-move={i}
            data-mode={() => target(i)}
            aria-label={() =>
              i === HUB
                ? 'Return to spring'
                : wallAt(i)
                  ? `Turn wall for flower ${i + 1}`
                  : `Water flower ${i + 1}`
            }
            ref={(el: HTMLButtonElement) => {
              const targets = stage.flowerTargets
              targets.set(i, el)
              return () => {
                if (targets.get(i) === el) targets.delete(i)
              }
            }}
            on:click={(e: MouseEvent) => {
              if (!dragged || !e.detail) {
                play(wallAt(i) ? 'gravity' : i)
              }
            }}
          />
        ))}
      </section>
      <header>
        <div>
          <RoundButton
            icon="orchard"
            label="Turning gardens"
            onPress={() => screen.setOrchard()}
          />
          <RoundButton
            icon="again"
            label="Restart"
            onPress={() => startPlot(g.index)}
          />
        </div>
        <div>
          <SoundButton />
          <RoundButton icon="hand" label="Help" onPress={() => g.help()} />
        </div>
      </header>
      <aside>
        {() => (
          <div
            data-water={g.state().water}
            aria-label={`${g.state().water} drops`}
          >
            {[0, 1].map((i) => (
              <svg:svg viewBox="0 0 24 30" width="23" height="30">
                <svg:path
                  d="M12 2C8 8 2 14 2 19a10 10 0 0 0 20 0C22 14 16 8 12 2Z"
                  fill={g.state().water > i ? '#62dffa' : 'none'}
                  stroke="#fff3d4"
                  stroke-width="2"
                />
                <svg:path
                  d="M6 20q0 3 3 4"
                  stroke="#fff"
                  stroke-width="2"
                  fill="none"
                />
              </svg:svg>
            ))}
          </div>
        )}
        {() =>
          plot.sequence.length > 0 && (
            <button
              type="button"
              aria-label={`Star order ${plot.sequence.map((i) => i + 1).join(', ')}. Show next step`}
              data-lost={
                g.state().order.some((i, j) => plot.sequence[j] !== i)
                  ? 'yes'
                  : 'no'
              }
              on:click={() => g.help(true)}
            >
              {plot.sequence.map((i, j) => (
                <span data-lit={g.state().order[j] === i ? 'yes' : 'no'}>
                  <Orchid i={i} size={26} />
                </span>
              ))}
              <Star on={g.state().star} />
            </button>
          )
        }
      </aside>
      <footer>
        {() =>
          g.won() ? (
            <>
              {g.state().star && plot.shortcut !== undefined && (
                <RoundButton
                  icon="skip"
                  label="Star shortcut"
                  onPress={() => startPlot(plot.shortcut!)}
                />
              )}
              <RoundButton
                big
                icon="next"
                label="Next"
                onPress={() =>
                  g.index + 1 < plots.length
                    ? startPlot(g.index + 1)
                    : screen.setOrchard()
                }
              />
            </>
          ) : (
            <>
              {plot.branches.some((b) => b.stairs !== undefined) &&
                control('stairs', 'Move linked stairs')}
              {control('view', 'Turn garden')}
              {plot.branches.some((b) => b.gravity !== undefined) &&
                control('gravity', 'Turn gravity')}
            </>
          )
        }
      </footer>
    </div>
  )
}
