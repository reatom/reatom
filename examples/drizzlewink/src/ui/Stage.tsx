import { atom, effect, wrap } from '@reatom/core'

import type { Cue } from '../audio'
import { createView } from '../view'
import { BoardKeys } from './BoardKeys'
import { Fallback } from './Fallback'
import { boardInsets, type AppModel } from './layout'

export type View = ReturnType<typeof createView>

/** The one canvas of the game. It stays mounted on every screen. */
export const Stage = ({
  app,
  onCue,
  onView,
}: {
  app: AppModel
  onCue: (cue: Cue) => void
  onView?: (view: View | undefined) => void
}) => {
  const failed = atom(false, 'stage.failed')
  const attempt = atom(0, 'stage.attempt')
  const current = atom<View | undefined>(undefined, 'stage.view')
  const layout = atom(0, 'stage.layout')
  const probe = (<div class="safe-area" aria-hidden="true" />) as HTMLElement

  function start(canvas: HTMLCanvasElement) {
    let timer = 0
    let view: View | undefined
    // The browser can restore a lost context. Offer a retry if it does not.
    const lost = wrap(() => {
      clearTimeout(timer)
      timer = window.setTimeout(
        wrap(() => failed.set(true)),
        2000,
      )
    })
    const restored = wrap(() => {
      clearTimeout(timer)
      failed.set(false)
    })
    try {
      view = createView({
        canvas,
        app,
        onCue,
        onLayout: wrap(() => layout.set((n) => n + 1)),
        insets: () => boardInsets(app.screen(), probe),
      })
    } catch (error) {
      console.error(error)
      failed.set(true)
      return
    }
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', restored)
    current.set(view)
    onView?.(view)
    // Each screen has its own free space.
    const fit = effect(() => {
      app.screen()
      view.resize()
    }, 'stage.fit')
    return () => {
      clearTimeout(timer)
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restored)
      fit.unsubscribe()
      current.set(undefined)
      onView?.(undefined)
      view.dispose()
    }
  }

  return (
    <div
      class="stage"
      data-failed={failed}
      data-hidden={() => app.screen() === 'levels' || failed()}
    >
      {probe}
      {() => {
        attempt() // A failed canvas cannot get a new context.
        return (
          <canvas
            ref={start}
            role="img"
            aria-label="Garden puzzle. Tap a tile to walk. Tap a handle to move a part."
          />
        )
      }}
      {() => {
        const view = current()
        const game = app.game()
        return (
          view &&
          !failed() &&
          app.screen() === 'play' &&
          !game.complete() && (
            <BoardKeys game={game} view={view} layout={layout} />
          )
        )
      }}
      {() =>
        failed() &&
        app.screen() !== 'levels' && (
          <Fallback
            retry={() => {
              onCue({ type: 'button' })
              failed.set(false)
              attempt.set(attempt() + 1)
            }}
          />
        )
      }
    </div>
  )
}
