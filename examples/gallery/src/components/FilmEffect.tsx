import { abortVar, atom, bind, onEvent } from '@reatom/core'

import { IconButton } from '../design-system'
import { prepareDownload } from '../download'
import { lightboxSession, lightboxZoom } from '../model'
import { lightboxFilm } from '../models/lightboxState'
import { FilmFrameIcon } from './Icons'

export const FilmEffect = () => {
  const film = lightboxFilm()!
  const error = atom('', 'film.error')
  return (
    <div
      aria-busy={film.busy}
      css="display:flex;position:relative;"
      on:mousedown={(e: MouseEvent) => e.stopPropagation()}
    >
      <IconButton
        surface="viewer"
        label="Film Effect"
        title={() =>
          film.busy() ? 'Cancel Film Effect' : error() || 'Film Effect'
        }
        selected={film.active}
        stopPropagation
        onClick={() => {
          error.set('')
          if (!film.active()) lightboxSession()?.playing.setFalse()
          film.active.set(!film.active())
        }}
      >
        {() =>
          film.busy() ? (
            <span
              role="status"
              aria-label="Processing film"
              css={`
                width: 1em;
                height: 1em;
                border: 2px solid currentColor;
                border-right-color: transparent;
                border-radius: 50%;
                animation: film-spin 0.8s linear infinite;
                @keyframes film-spin {
                  to {
                    transform: rotate(360deg);
                  }
                }
              `}
              ref={abortVar.untilUnsubscribe(() => {
                const { signal } = abortVar.require()
                const worker = new Worker(
                  new URL('../film.worker.ts', import.meta.url),
                  { type: 'module' },
                )
                abortVar.subscribe(() => worker.terminate())
                const fail = bind(() => {
                  if (signal.aborted) return
                  error.set('Unable to render film. Click to retry.')
                  film.active.set(false)
                })
                onEvent(worker, 'error', fail)
                onEvent(
                  worker,
                  'message',
                  ({ data }: MessageEvent<{ blob?: Blob }>) => {
                    if (data.blob) film.cached.set(data.blob)
                    else fail()
                  },
                )
                void prepareDownload(film.image, { filmSignal: signal })
                  .then(({ blob }) => {
                    if (!signal.aborted)
                      worker.postMessage({ blob, preset: film.preset })
                  })
                  .catch(fail)
              })}
            />
          ) : (
            <FilmFrameIcon />
          )
        }
      </IconButton>
      {() =>
        error() ? (
          <span
            role="alert"
            css="position:absolute;right:0;top:100%;width:180px;padding:8px;background:var(--bg-elevated);color:var(--text-primary);"
          >
            {error()}
          </span>
        ) : null
      }
    </div>
  )
}

export const FilmComparison = ({
  blob,
  active,
}: {
  blob: Blob
  active: () => boolean
}) => {
  const split = atom<number | null>(null, 'film.split')
  const follow = (event: PointerEvent & { currentTarget: HTMLDivElement }) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width
    split.set(
      x < 0 || x > 1 || event.clientY < rect.top || event.clientY > rect.bottom
        ? null
        : x * 100,
    )
  }
  return (
    <div
      role="slider"
      style:visibility={() => (active() ? 'visible' : 'hidden')}
      aria-label="Compare before and after"
      tabindex={0}
      attr:aria-valuenow={() => Math.round(split() ?? 0)}
      attr:aria-valuetext={() => Math.round(split() ?? 0) + '% original'}
      css="position:absolute;inset:0;cursor:ew-resize;touch-action:none;overflow:hidden;"
      on:pointerenter={follow}
      on:pointermove={follow}
      on:pointerdown={follow}
      on:pointerleave={() => split.set(null)}
      on:pointercancel={() => split.set(null)}
      on:mousedown={(e: MouseEvent) => e.stopPropagation()}
      on:blur={() => split.set(null)}
      on:keydown={(e: KeyboardEvent) => {
        const x = split() ?? 50
        const next = (
          { ArrowLeft: x - 5, ArrowRight: x + 5, Home: 0, End: 100 } as Record<
            string,
            number
          >
        )[e.key]
        if (typeof next !== 'number') return
        e.preventDefault()
        e.stopPropagation()
        split.set(Math.max(0, Math.min(100, next)))
      }}
    >
      <img
        alt="Film preview"
        draggable={false}
        ref={(el) => {
          const url = URL.createObjectURL(blob)
          el.src = url
          return () => URL.revokeObjectURL(url)
        }}
        style:clip-path={() => `inset(0 0 0 ${split() ?? 0}%)`}
        css="display:block;width:100%;height:100%;object-fit:contain;pointer-events:none;"
      />
      <div
        aria-hidden="true"
        style:left={() => split() + '%'}
        style:display={() => (split() === null ? 'none' : 'block')}
        style:transform={() => `scaleX(${1 / lightboxZoom()})`}
        css="position:absolute;inset-block:0;width:2px;margin-left:-1px;background:white;box-shadow:0 0 4px #0009;pointer-events:none;"
      />
    </div>
  )
}
