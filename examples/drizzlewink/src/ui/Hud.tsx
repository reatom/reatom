import { Button, Icon } from './Button'
import type { AppModel } from './layout'
import { SoundButton } from './SoundButton'

/** The next button arrives late. Keyboard players continue from it. */
function focusOnArrival(event: AnimationEvent) {
  const { activeElement } = document
  if (activeElement && activeElement !== document.body) return
  ;(event.currentTarget as HTMLElement)
    .querySelector<HTMLElement>('[data-primary]')
    ?.focus({ preventScroll: true })
}

export const Hud = ({ app, click }: { app: AppModel; click: () => void }) => {
  const press = (act: () => void) => () => {
    click()
    act()
  }
  return (
    <div class="screen">
      <div class="corners">
        <Button icon="levels" label="Levels" press={press(app.openLevels)} />
        <SoundButton sound={app.sound} click={click} />
      </div>
      <div class="tools" data-complete={() => app.game().complete()}>
        <Button
          icon="undo"
          label="Undo"
          press={press(() => app.game().undo())}
        />
        <Button
          icon="restart"
          label="Restart"
          press={press(() => app.game().reset())}
        />
        <button
          type="button"
          class="button button-plain"
          aria-label="Hint"
          on:click={press(() => app.game().showHint())}
        >
          {() => {
            // A new icon restarts the idle animation after each command.
            app.game().state()
            return (
              <span class="hint-bob">
                <Icon name="hint" />
              </span>
            )
          }}
        </button>
      </div>
      {() =>
        app.game().complete() && (
          <div class="arrivals" on:animationend={focusOnArrival}>
            <Button
              icon="restart"
              label="Play again"
              press={press(() => app.game().reset())}
            />
            <Button
              icon="next"
              label="Next"
              kind="next"
              press={press(app.next)}
              primary
            />
          </div>
        )
      }
    </div>
  )
}
