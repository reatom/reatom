// @jsxRuntime classic
// @jsx h
import { effect, peek, wrap } from '@reatom/core'
import { h } from '@reatom/jsx'

import {
  play as sounds,
  setKey,
  setSound,
  stopSound,
  wakeSound,
} from '../../lanternfold/src/sound.ts'
import { GlobalStyles } from '../../lanternfold/src/ui/GlobalStyles.tsx'
import { Caption, Hud } from '../../lanternfold/src/ui/Hud.tsx'
import { Lanterns } from '../../lanternfold/src/ui/Lanterns.tsx'
import { Title } from '../../lanternfold/src/ui/Title.tsx'
import { Guide } from './Guide.tsx'
import { levels } from './levels/index.ts'
import { close, game, levelIndex, open, progress } from './model.ts'
import { TurnStage } from './stage.ts'
import { language, words } from './words.ts'

const { screen } = progress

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
  // For the hand, the tests and the curious.
  Object.assign(window, { lanternturn: { stage, game, levels, open } })

  const effects = [
    effect(() => {
      const current = game()
      setKey(current.level.key)
      // The stage reads the poses. They must not load the level again.
      peek(() => stage.load(current))
    }, 'stage.load'),
    effect(() => {
      const step = game().step()
      if (!step) return
      // The way may change during a step, but it is still one step.
      const { spots } = peek(() => game().graph())
      sounds.step(spots[step.edge.to]!.center[1])
    }, 'stage.step'),
    effect(() => {
      if (!game().won()) return
      stage.robot.joy()
      sounds.win()
      peek(() => progress.light(game().level.id))
    }, 'stage.won'),
    effect(() => {
      stage.moon = progress.moonPhase()
      setSound(progress.sound())
    }, 'stage.view'),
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
    close()
    stopSound()
    stage.dispose()
    Reflect.deleteProperty(window, 'lanternturn')
  }
}

const Play = () => {
  const current = game()
  const index = levelIndex()
  const last = index === levels.length - 1
  return (
    <div>
      <Hud
        text={current.level.text[language]}
        progress={progress}
        won={current.won}
        end={last ? words.end : undefined}
        onRestart={() => open(index)}
        onHelp={() => void current.help()}
        onNext={() => (last ? screen.setMap() : open(index + 1))}
      />
      {() =>
        current.won() ? (
          // The full moon is as bright as the letters.
          <div css="p { text-shadow: 0 0 5px #2c2b5e, 0 0 12px #2c2b5e, 0 2px 20px #2c2b5e; }">
            <Caption>{words.apart}</Caption>
          </div>
        ) : null
      }
      <Guide game={current} first={index === 0} />
    </div>
  )
}

export const App = () => (
  <main
    on:pointerdown={() => wakeSound()}
    on:contextmenu={(event: Event) => event.preventDefault()}
    data-screen={screen}
    css={`
      position: fixed;
      inset: 0;
      overflow: hidden;
      color: #fff8e6;
      background: #2c2b5e;
      font-family:
        ui-rounded, 'SF Pro Rounded', 'Nunito', 'Varela Round', system-ui,
        sans-serif;
      font-weight: 600;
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
        outline: 3px solid #ffe07a;
        outline-offset: 3px;
      }
    `}
  >
    <GlobalStyles />
    <canvas ref={run} />
    {() => screen() === 'play' && <Play />}
    {() =>
      screen() === 'title' && (
        <Title
          name="turn"
          story={words.story}
          onPlay={() => (progress.lit().length ? screen.setMap() : open(0))}
        />
      )
    }
    {() =>
      screen() === 'map' && (
        <Lanterns levels={levels} progress={progress} onPlay={open} />
      )
    }
  </main>
)
