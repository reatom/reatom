// @jsxRuntime classic
// @jsx h
import { effect, peek, wrap } from '@reatom/core'
import { h } from '@reatom/jsx'

import { round, startPlot } from './chapter.ts'
import { levels } from './levels/index.ts'
import {
  done,
  finish,
  game,
  levelIndex,
  open,
  screen,
  soundOn,
} from './model.ts'
import { setGarden, setSound, sounds, stopSound, wakeSound } from './sound.ts'
import { Ending } from './ui/Ending.tsx'
import { Guide } from './ui/Guide.tsx'
import { Orchard } from './ui/Orchard.tsx'
import { Turns } from './ui/Turns.tsx'
import { Menu } from './ui/Menu.tsx'
import { RoundButton } from './ui/RoundButton.tsx'
import { SoundButton } from './ui/SoundButton.tsx'
import { Wordmark } from './ui/Wordmark.tsx'
import { Stage } from './view/stage.ts'

let stage: Stage
const run = (canvas: HTMLCanvasElement) => {
  stage = new Stage(canvas, sounds)
  // For the tests and the curious.
  Object.assign(window, { winkwater: { stage, game, levels, open, round } })
  const effects = [
    effect(() => {
      const current = game()
      // The stage reads the state. It must not load the level again.
      peek(() => stage.load(current))
    }, 'stage.load'),
    effect(() => {
      stage.isTitle = screen() === 'title'
    }, 'stage.title'),
    effect(() => {
      const show = screen() === 'finale'
      peek(() => stage.showFinale(show))
    }, 'stage.finale'),
    effect(() => {
      const current = screen() === 'turns' ? round() : null
      peek(() => stage.showRound(current))
    }, 'stage.turns'),
    effect(() => {
      if (game().won()) peek(() => finish(game().level.id))
    }, 'stage.won'),
    effect(() => setSound(soundOn()), 'sound.on'),
    effect(() => {
      if (screen() === 'turns') {
        const current = round()!
        setGarden(current.index, current.won())
        return
      }
      setGarden(
        levels.indexOf(game().level),
        screen() === 'title' || screen() === 'finale' || game().won(),
        screen() === 'finale',
      )
    }, 'sound.garden'),
  ]
  let last = performance.now()
  let id = 0
  const frame = wrap((now: number) => {
    stage.quality.update(now - last)
    stage.update(Math.min(0.05, Math.max(0.001, (now - last) / 1000)))
    last = now
    const sunrise = stage.sunrise
    if (sunrise >= 4) screen.setFinale()
    else if (sunrise > 3.45) canvas.style.opacity = String((4 - sunrise) / 0.55)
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
    stopSound()
  }
}

const Play = () => {
  const current = game()
  const index = levelIndex()
  return (
    <div
      css={`
        nav {
          position: absolute;
          left: 14px;
          right: 14px;
          display: flex;
          justify-content: space-between;
          pointer-events: none;
        }
        nav > span {
          display: flex;
          gap: 10px;
        }
        nav > * {
          pointer-events: auto;
        }
        nav:first-child {
          top: max(14px, env(safe-area-inset-top));
        }
        nav:nth-child(2) {
          bottom: max(18px, env(safe-area-inset-bottom));
          align-items: end;
        }
      `}
    >
      <nav>
        <span>
          {levels.length > 1 && (
            <RoundButton
              icon="menu"
              label="Gardens"
              onPress={() => screen.setMenu()}
            />
          )}
          <RoundButton
            icon="again"
            label="Restart"
            onPress={() => open(index)}
          />
        </span>
        <SoundButton />
        <RoundButton
          icon="hand"
          label="Help"
          onPress={() => void current.help()}
        />
      </nav>
      <nav>
        <span />
        {() =>
          current.won() && (
            <RoundButton
              icon="next"
              label="Next"
              big
              onPress={() =>
                current.level.id === 'mega'
                  ? screen.setFinale()
                  : index + 1 < levels.length
                    ? open(index + 1)
                    : levels.length > 1
                      ? screen.setMenu()
                      : screen.setTitle()
              }
            />
          )
        }
      </nav>
      <Guide game={current} stage={() => stage} first={index === 0} />
    </div>
  )
}

export const App = () => (
  <main
    on:contextmenu={(event: Event) => event.preventDefault()}
    on:pointerup={wakeSound}
    on:click={(event: Event) => {
      wakeSound()
      if ((event.target as Element).closest('button:not([data-petal])'))
        sounds.button()
    }}
    css={`
      position: fixed;
      inset: 0;
      overflow: hidden;
      background: #fff5d8;
      font-family:
        ui-rounded, 'SF Pro Rounded', 'Nunito', system-ui, sans-serif;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
      -webkit-tap-highlight-color: transparent;
      overscroll-behavior: none;
      canvas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        touch-action: none;
        display: block;
      }
      button:focus-visible {
        outline: 3px solid #ffffff;
        outline-offset: 3px;
      }
    `}
  >
    <canvas ref={run} />
    {() => screen() === 'play' && <Play />}
    {() => screen() === 'orchard' && <Orchard />}
    {() => screen() === 'turns' && <Turns game={round()!} stage={stage} />}
    {() => screen() === 'menu' && <Menu />}
    {() => screen() === 'finale' && <Ending stage={stage} />}
    {() =>
      screen() === 'title' && (
        <div
          css={`
            position: absolute;
            inset: 0;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: space-between;
            padding: 9vh 20px 6vh;
          `}
        >
          <div
            css={`
              position: absolute;
              top: max(14px, env(safe-area-inset-top));
              right: 14px;
            `}
          >
            <SoundButton />
          </div>
          <div
            css={`
              position: absolute;
              left: 14px;
              top: max(14px, env(safe-area-inset-top));
            `}
          >
            <RoundButton
              icon="orchard"
              label="Turning gardens"
              onPress={() => screen.setOrchard()}
            />
          </div>
          <Wordmark />
          <RoundButton
            icon="play"
            label="Play"
            big
            onPress={() =>
              location.hash === '#turns'
                ? startPlot(0)
                : location.hash === '#finale'
                  ? screen.setFinale()
                  : done().length && levels.length > 1
                    ? screen.setMenu()
                    : open(0)
            }
          />
        </div>
      )
    }
  </main>
)
