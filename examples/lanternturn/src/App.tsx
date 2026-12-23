// @jsxRuntime classic
// @jsx h
import { effect, peek, wrap } from '@reatom/core'
import { h } from '@reatom/jsx'

import {
  play as sounds,
  setKey,
  wakeSound,
} from '../../lanternfold/src/sound.ts'
import { GlobalStyles } from '../../lanternfold/src/ui/GlobalStyles.tsx'
import { HandIcon } from '../../lanternfold/src/ui/Hand.tsx'
import { Icon } from '../../lanternfold/src/ui/icons.tsx'
import { RoundButton } from '../../lanternfold/src/ui/RoundButton.tsx'
import { language, words } from '../../lanternfold/src/ui/words.ts'
import { levels } from './levels/index.ts'
import { game, levelIndex, open } from './model.ts'
import { TurnStage } from './stage.ts'

const SWIPE = `
  @keyframes tap { 0%, 100% { transform: scale(1.15); } 45% { transform: scale(0.92); } }
  @keyframes ring { 0%, 40% { opacity: 0; transform: scale(0.4); } 50% { opacity: 1; } 100% { opacity: 0; transform: scale(1.5); } }
  @keyframes swipe {
    0% { opacity: 0; transform: translateX(-120px); }
    15% { opacity: 1; transform: translateX(-120px); }
    75% { opacity: 1; transform: translateX(70px); }
    90%, 100% { opacity: 0; transform: translateX(70px); }
  }
`

const run = (canvas: HTMLCanvasElement) => {
  const stage = new TurnStage(canvas, {
    onJoin: () => {
      sounds.joined()
      navigator.vibrate?.(12)
    },
    onPart: () => sounds.snap(),
    onNo: () => sounds.no(),
    onPet: () => sounds.hello(),
    onNotch: (value) => sounds.notch(value),
    onLand: () => sounds.snap(),
  })
  // For the tests and the curious.
  Object.assign(window, { lanternturn: { stage, game, levels, open } })

  const effects = [
    effect(() => {
      const current = game()
      setKey(current.level.key)
      peek(() => stage.load(current))
    }, 'stage.load'),
    effect(() => {
      const step = game().step()
      if (step) sounds.step(game().graph().spots[step.edge.to]!.center[1])
    }, 'stage.step'),
    effect(() => {
      if (!game().won()) return
      stage.robot.joy()
      sounds.win()
    }, 'stage.won'),
  ]

  let last = performance.now()
  let id = 0
  const frame = wrap((now: number) => {
    stage.update(Math.min(0.05, Math.max(0.001, (now - last) / 1000)))
    last = now
    stage.render()
    id = requestAnimationFrame(frame)
  })
  id = requestAnimationFrame(frame)
  const resize = new ResizeObserver(wrap(() => stage.resize()))
  resize.observe(canvas)
  return () => {
    cancelAnimationFrame(id)
    resize.disconnect()
    for (const e of effects) e.unsubscribe()
    stage.dispose()
  }
}

/** Shows the first swipe, until the player turns the scene. */
const Swipe = () => (
  <div
    aria-hidden="true"
    css={`
      position: absolute;
      left: 50%;
      top: 62%;
      pointer-events: none;
      filter: drop-shadow(0 4px 8px rgba(40, 20, 70, 0.45));
      animation: swipe 2.6s 1.2s ease-in-out infinite both;
    `}
  >
    <HandIcon />
  </div>
)

/** Taps the place where the first joined way goes. */
const Tap = ({ spot }: { spot: number }) => {
  const follow = (el: HTMLElement) => {
    let id = 0
    const place = wrap(() => {
      const [x, y] = theStage().spotOnScreen(spot)
      el.style.transform = `translate(${x - 13}px, ${y - 4}px)`
      id = requestAnimationFrame(place)
    })
    place()
    return () => cancelAnimationFrame(id)
  }
  return (
    <div
      ref={follow}
      aria-hidden="true"
      css={`
        position: absolute;
        left: 0;
        top: 0;
        pointer-events: none;
        filter: drop-shadow(0 4px 8px rgba(40, 20, 70, 0.45));
        i {
          position: absolute;
          left: -11px;
          top: -20px;
          width: 48px;
          height: 48px;
          border: 3px solid #fff6d8;
          border-radius: 50%;
          animation: ring 1.1s ease-out infinite;
        }
        svg {
          transform-origin: 13px 4px;
          animation: tap 1.1s ease-in-out infinite;
        }
      `}
    >
      <i />
      <HandIcon />
    </div>
  )
}
const theStage = () =>
  (window as unknown as { lanternturn: { stage: TurnStage } }).lanternturn.stage

export const App = () => (
  <main
    on:pointerdown={() => wakeSound()}
    on:contextmenu={(event: Event) => event.preventDefault()}
    css={`
      position: fixed;
      inset: 0;
      overflow: hidden;
      color: #fff8e6;
      background: #3c4260;
      font-family:
        ui-rounded, 'SF Pro Rounded', 'Nunito', system-ui, sans-serif;
      font-weight: 600;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
      -webkit-tap-highlight-color: transparent;
      canvas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        touch-action: none;
      }
      nav {
        position: absolute;
        top: calc(env(safe-area-inset-top) + 14px);
        right: 14px;
      }
      section {
        position: absolute;
        inset-inline: 24px;
        bottom: calc(env(safe-area-inset-bottom) + 28px);
        text-align: center;
        pointer-events: none;
        text-wrap: balance;
      }
      h1 {
        margin: 0 0 6px;
        font-size: 26px;
        font-weight: 800;
      }
      p {
        margin: 0;
        font-size: 17px;
      }
    `}
  >
    <GlobalStyles />
    <style>{SWIPE}</style>
    <canvas ref={run} />
    {() => {
      const spot = game().cue()
      return spot === null || game().won() ? null : <Tap spot={spot} />
    }}
    {() =>
      game().turned() < 25 && game().view() === null && !game().parts.length ? (
        <Swipe />
      ) : null
    }
    <nav css="right: auto; left: 14px; display: flex; gap: 10px;">
      {levels.map((level, i) => (
        <RoundButton
          label={level.text[language].title}
          aria-pressed={() => String(levelIndex() === i) as 'true'}
          on:click={() => open(i)}
        >
          <b css="font-size: 21px">{i + 1}</b>
        </RoundButton>
      ))}
    </nav>
    <nav>
      <RoundButton label={words.restart} on:click={() => open(levelIndex())}>
        <Icon name="again" />
      </RoundButton>
    </nav>
    <section>
      {() => {
        const { level, won, turned } = game()
        if (won() || turned() > 90) return null
        const { title, line } = level.text[language]
        return (
          <div>
            <h1>{title}</h1>
            <p>{line}</p>
          </div>
        )
      }}
    </section>
  </main>
)
