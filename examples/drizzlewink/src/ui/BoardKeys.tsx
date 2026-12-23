import { computed, effect } from '@reatom/core'

import type { AppModel } from './layout'
import type { View } from './Stage'

const steps: Record<string, -1 | 1> = {
  ArrowLeft: -1,
  ArrowDown: -1,
  ArrowRight: 1,
  ArrowUp: 1,
}

/**
 * Transparent buttons over the parts and tiles, for the keyboard and assistive
 * technology. Touch and mouse go through them to the canvas.
 */
export const BoardKeys = ({
  game,
  view,
  layout,
}: {
  game: ReturnType<AppModel['game']>
  view: View
  /** Changes when the view places the board again. */
  layout: () => unknown
}) => {
  const { goal, mechanisms } = game.level
  const reachable = computed(
    () =>
      new Set(
        game.moves().map(({ command: c }) => ('walk' in c ? c.walk : null)),
      ),
    'boardKeys.reachable',
  )
  const place = (target: number | string) => () => {
    layout()
    game.state()
    const point = view.targetCss(target)
    return point && `translate(${point[0]}px, ${point[1]}px)`
  }

  // A new board follows a removed button, and a walk hides its own button.
  let adopt = true

  function connect(root: HTMLElement) {
    const { unsubscribe } = effect(() => {
      game.state()
      if (!adopt) return
      adopt = false
      // Wait for the attributes, but not for a frame: a key can come first.
      queueMicrotask(() => {
        const active = document.activeElement as HTMLElement | null
        if (active && active !== document.body && !active.hidden) return
        root
          .querySelector<HTMLElement>(
            'button:not([hidden], [aria-disabled="true"])',
          )
          ?.focus({ preventScroll: true })
      })
    }, 'boardKeys.focus')
    return unsubscribe
  }

  // The index is the id of the node, in the order of the board.
  const nodes = [game.level, ...mechanisms].flatMap(
    ({ tiles, stairs = [] }) => [
      ...tiles.map(() => 'tile'),
      ...stairs.map(() => 'stairs'),
    ],
  )
  const label = (tile: number) => {
    if (tile === goal) return 'Walk to the flower pot'
    const part = mechanisms.find((m) => m.pad === tile)
    if (part) return `Walk to the ${part.id} pad`
    return `Walk to ${nodes[tile]} ${tile + 1}`
  }
  const moveLabel = (id: string) => `Move ${id}`
  /** A new element for each hint, so that a repeated hint is read again. */
  const hintText = () => {
    const command = game.hint()?.command
    if (!command) return null
    const text =
      'walk' in command ? label(command.walk) : moveLabel(command.move)
    return <span>{`Hint: ${text[0].toLowerCase()}${text.slice(1)}`}</span>
  }

  return (
    <div class="board-keys" role="group" aria-label="Garden" ref={connect}>
      <p class="visually-hidden" role="status">
        {hintText}
      </p>
      {mechanisms.map(({ id }) => (
        <button
          type="button"
          aria-label={moveLabel(id)}
          aria-disabled={() => (game.enabled().has(id) ? 'false' : 'true')}
          style:transform={place(id)}
          on:click={() => game.move(id)}
          on:keydown={(event) => {
            const delta = steps[event.key]
            if (!delta) return
            event.preventDefault()
            game.move(id, delta)
          }}
        />
      ))}
      {[goal, ...nodes.map((_, id) => id).filter((id) => id !== goal)].map(
        (tile) => (
          <button
            type="button"
            aria-label={label(tile)}
            hidden={() => !reachable().has(tile)}
            style:transform={place(tile)}
            on:click={() => {
              adopt = true
              game.walk(tile)
            }}
          />
        ),
      )}
    </div>
  )
}
