// @jsxRuntime classic
// @jsx h
import { effect, peek, wrap } from '@reatom/core'
import { h } from '@reatom/jsx'

import { levels } from './levels/index.ts'
import { finish, game, levelIndex, open, screen } from './model.ts'
import { Guide } from './ui/Guide.tsx'
import { RoundButton } from './ui/RoundButton.tsx'
import { Stage } from './view/stage.ts'

let stage: Stage
const run = (canvas: HTMLCanvasElement) => {
  stage = new Stage(canvas)
  // For the tests and the curious.
  Object.assign(window, { winkwater: { stage, game, levels, open } })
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
      if (game().won()) peek(() => finish(game().level.id))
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
        i {
          display: inline-block;
          width: 10px;
          height: 10px;
          margin: 21px 4px;
          border-radius: 50%;
          background: rgba(52, 58, 92, 0.35);
        }
        i[data-now='true'] {
          background: #f0452f;
        }
      `}
    >
      <nav>
        <RoundButton icon="again" label="Restart" onPress={() => open(index)} />
        <span>
          {levels.map((_, i) => (
            <i data-now={String(i === index)} />
          ))}
        </span>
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
              onPress={() => open((index + 1) % levels.length)}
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
    css={`
      position: fixed;
      inset: 0;
      overflow: hidden;
      background: #7fb8dc;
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
            padding: 12vh 20px 10vh;
            h1 {
              margin: 0;
              font-size: min(15vw, 84px);
              color: #fff;
              text-shadow: 0 4px 0 rgba(52, 58, 92, 0.35);
            }
          `}
        >
          <h1>Winkwater</h1>
          <RoundButton icon="play" label="Play" big onPress={() => open(0)} />
        </div>
      )
    }
  </main>
)
