import { computed, effect } from '@reatom/core'

import type { AudioEngine } from './audio'
import type { Level } from './logic/board'
import { palettes } from './palettes'
import { Backdrop, drops } from './ui/Backdrop'
import { Button } from './ui/Button'
import { Hud } from './ui/Hud'
import type { AppModel } from './ui/layout'
import { Levels } from './ui/Levels'
import { scatter } from './ui/random'
import { SoundButton } from './ui/SoundButton'
import { Stage, type View } from './ui/Stage'
import { Wordmark } from './ui/Wordmark'

export const App = ({
  app,
  audio,
  levels,
  onView,
}: {
  app: AppModel
  audio: AudioEngine
  levels: readonly Level[]
  onView?: (view: View | undefined) => void
}) => {
  // The level select shows how green the garden is now.
  const scene = computed(
    () =>
      app.screen() === 'levels'
        ? Math.min(app.completed(), levels.length - 1)
        : app.index(),
    'app.scene',
  )
  const click = () => audio.cue({ type: 'button' })

  function connect(root: HTMLElement) {
    const theme = document.querySelector('meta[name="theme-color"]')
    let opened: string | undefined
    const effects = [
      effect(() => audio.setMuted(!app.sound()), 'app.muted'),
      effect(() => {
        const level = scene() + 1
        if (app.screen() === 'finale') audio.cue({ type: 'finale' })
        else audio.setLevel(level)
      }, 'app.ambience'),
      effect(
        () => theme?.setAttribute('content', palettes[scene()]!.sky[0]),
        'app.theme',
      ),
      effect(() => {
        const screen = app.screen()
        const first = opened === undefined
        opened = screen
        if (first) return
        requestAnimationFrame(() =>
          root
            .querySelector<HTMLElement>('.screen [data-primary]')
            ?.focus({ preventScroll: true }),
        )
      }, 'app.focus'),
    ]
    const unlock = () => audio.unlock()
    const visibility = () => {
      audio.setActive(!document.hidden)
      root.toggleAttribute('data-paused', document.hidden)
    }
    // Touch input counts as a user gesture on release, not on press.
    const gestures = ['pointerup', 'click', 'keydown'] as const
    for (const name of gestures) root.addEventListener(name, unlock, true)
    document.addEventListener('visibilitychange', visibility)
    visibility()
    return () => {
      for (const { unsubscribe } of effects) unsubscribe()
      for (const name of gestures) root.removeEventListener(name, unlock, true)
      document.removeEventListener('visibilitychange', visibility)
    }
  }

  const press = (act: () => void) => () => {
    click()
    act()
  }

  const Title = () => (
    <div class="screen title">
      <Wordmark />
      <Button
        icon="play"
        label="Play"
        kind="big"
        press={press(() => app.play())}
        primary
      />
    </div>
  )

  const Select = () => (
    <div class="screen select">
      <div class="corners">
        <Button icon="home" label="Home" press={press(app.home)} />
        <SoundButton sound={app.sound} click={click} />
      </div>
      <Levels
        levels={levels}
        completed={app.completed}
        scene={scene}
        open={(index) => press(() => app.play(index))()}
      />
    </div>
  )

  const Finale = () => (
    <div class="screen">
      <div class="shower shower-front" aria-hidden="true">
        {drops(scatter(10), 0, 7)}
      </div>
      <div class="arrivals arrivals-finale">
        <Button
          icon="home"
          label="Levels"
          press={press(app.openLevels)}
          primary
        />
      </div>
    </div>
  )

  return (
    <main ref={connect}>
      <Backdrop scene={scene} finale={() => app.screen() === 'finale'} />
      <Stage app={app} onCue={audio.cue} onView={onView} />
      {() => {
        const screen = app.screen()
        if (screen === 'title') return <Title />
        if (screen === 'levels') return <Select />
        if (screen === 'finale') return <Finale />
        return <Hud app={app} click={click} />
      }}
    </main>
  )
}
