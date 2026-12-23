// @jsxRuntime classic
// @jsx h
import { effect, peek, wrap } from '@reatom/core'
import { h } from '@reatom/jsx'

import { levels } from '../levels/index.ts'
import {
  finish,
  fireflies,
  game,
  levelIndex,
  moonPhase,
  peeking,
  play,
  progress,
  restart,
  reveal,
  revealing,
  screen,
  sound,
} from '../model.ts'
import { play as sounds, setKey, setSound, wakeSound } from '../sound.ts'
import { Stage } from '../view/stage.ts'
import { GlobalStyles } from './GlobalStyles.tsx'
import { Hand } from './Hand.tsx'
import { Caption, Hud } from './Hud.tsx'
import { Icon } from './icons.tsx'
import { Lanterns } from './Lanterns.tsx'
import { RoundButton } from './RoundButton.tsx'
import { Title } from './Title.tsx'
import { language, words } from './words.ts'

const run = (canvas: HTMLCanvasElement) => {
  const stage = new Stage(canvas, {
    onNotch: (_, value) => sounds.notch(value),
    onSnap: (_, joined) => (joined ? sounds.joined() : sounds.snap()),
    onNo: () => sounds.no(),
    onPet: () => sounds.hello(),
  })
  // For the hand, the tests and the curious.
  Object.assign(window, { lanternfold: { stage, game, levels, open: play } })

  let height = 0
  const load = effect(() => {
    const current = game()
    setKey(current.level.key)
    // The stage reads the poses. They must not load the level again.
    peek(() => stage.load(current))
  }, 'stage.load')
  const listen = effect(() => {
    const step = game().step()
    if (!step) return
    const { center } = game().graph().spots[step.edge.to]!
    height = center[1]
    sounds.step(height)
  }, 'stage.step')
  const events = effect(() => {
    const { won, found, pressed } = game()
    if (won()) {
      stage.robot.joy()
      sounds.win()
      const done = game()
      peek(() => {
        finish(done)
        void reveal(done)
      })
    } else if (found().length) sounds.spark()
    else if (pressed().length) sounds.plate()
  }, 'stage.events')
  const view = effect(() => {
    stage.peekTo = peeking() || revealing() ? 1 : 0
    stage.moon = moonPhase()
    setSound(sound())
  }, 'stage.view')

  let last = performance.now()
  let id = 0
  const frame = wrap((now: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
    last = now
    stage.update(dt)
    stage.render()
    id = requestAnimationFrame(frame)
  })
  id = requestAnimationFrame(frame)
  const resize = new ResizeObserver(wrap(() => stage.resize()))
  resize.observe(canvas)

  return () => {
    cancelAnimationFrame(id)
    resize.disconnect()
    for (const e of [load, listen, events, view]) e.unsubscribe()
    stage.dispose()
  }
}

const Play = () => {
  const current = game()
  const last = levelIndex() === levels.length - 1
  return (
    <div>
      <Hud
        text={current.level.text[language]}
        progress={progress}
        won={current.won}
        helps={() => !peeking()}
        end={last ? words.end : undefined}
        onRestart={restart}
        onHelp={() => current.help()}
        onNext={() => (last ? screen.setMap() : play(levelIndex() + 1))}
      >
        <RoundButton
          label={words.peek}
          aria-pressed={() => String(peeking()) as 'true'}
          on:click={() => {
            sounds.tap()
            peeking.toggle()
          }}
        >
          <Icon name="eye" />
        </RoundButton>
      </Hud>
      {() =>
        peeking() || revealing() ? <Caption>{words.peekOn}</Caption> : null
      }
      <Hand game={current} />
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
          name="fold"
          story={words.story}
          onPlay={() => (progress.lit().length ? screen.setMap() : play(0))}
        />
      )
    }
    {() =>
      screen() === 'map' && (
        <Lanterns
          levels={levels}
          progress={progress}
          onPlay={play}
          found={(id) => fireflies()[id]}
        />
      )
    }
  </main>
)
