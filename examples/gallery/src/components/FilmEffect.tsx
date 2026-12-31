import { abortVar, atom, bind, onEvent } from '@reatom/core'

import { IconButton } from '../design-system'
import { prepareDownload } from '../download'
import { lightboxSession, lightboxZoom } from '../model'
import { lightboxFilm } from '../models/lightboxState'
import { StreetIcon, PortraitIcon } from './Icons'

export const FilmEffect = ({ filter }: { filter: 'street' | 'portra' }) => {
  const filters = lightboxFilm()!
  const film = filters[filter]
  const label = filter === 'street' ? 'Street' : 'Portra 160'
  const Icon = filter === 'street' ? StreetIcon : PortraitIcon
  const open = atom(false, 'film.open')
  let trigger: HTMLButtonElement
  const error = atom('', 'film.error')
  const setIntensity = (value: number) => {
    error.set('')
    if (value) lightboxSession()?.playing.setFalse()
    film.intensity.set(value)
    filters.selected.set(value > 0 ? filter : null)
  }
  return (
    <div
      aria-busy={film.busy}
      attr:data-film-open={open}
      on:mouseenter={() => open.set(true)}
      on:mouseleave={(event: MouseEvent) => {
        if (!event.buttons) open.set(false)
      }}
      on:focusin={(event: FocusEvent) => {
        if (event.target === trigger && trigger.matches(':focus-visible'))
          open.set(true)
      }}
      on:focusout={(event: FocusEvent & { currentTarget: HTMLDivElement }) => {
        if (
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget as Node)
        )
          open.set(false)
      }}
      on:keydown={(event: KeyboardEvent) => {
        if (open() && event.key === 'Escape') {
          event.stopPropagation()
          trigger.focus({ preventScroll: true })
          open.set(false)
        }
        if (event.target instanceof HTMLInputElement) event.stopPropagation()
      }}
      css="display:flex;position:relative;"
      on:mousedown={(e: MouseEvent) => e.stopPropagation()}
    >
      <IconButton
        surface="viewer"
        label={label}
        title={() => (film.busy() ? `Cancel ${label}` : error() || label)}
        ref={(element) => {
          trigger = element
        }}
        expanded={open}
        selected={film.active}
        appearance="choice"
        css={`
          position: relative;
          &[data-ui-selected='true']::after {
            content: '';
            position: absolute;
            bottom: 3px;
            width: 12px;
            height: 2px;
            border-radius: 2px;
            background: currentColor;
          }
        `}
        stopPropagation
        onClick={() => {
          error.set('')
          if (film.active()) filters.selected.set(null)
          else setIntensity(film.intensity() || 100)
        }}
      >
        {() => {
          if (!film.busy()) return <Icon />
          const { intensity, blob } = film.modified()
          return (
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
                // Coalesce slider movement before decoding a full-size photo.
                const timer = setTimeout(
                  bind(() => {
                    const worker = new Worker(
                      new URL('../film.worker.ts', import.meta.url),
                      { type: 'module' },
                    )
                    abortVar.subscribe(() => worker.terminate())
                    const fail = bind(() => {
                      if (signal.aborted) return
                      error.set('Unable to render film. Click to retry.')
                      filters.selected.set(null)
                      open.set(false)
                    })
                    onEvent(worker, 'error', fail)
                    onEvent(
                      worker,
                      'message',
                      ({ data }: MessageEvent<{ blob?: Blob }>) => {
                        if (data.blob) blob.set(data.blob)
                        else fail()
                      },
                    )
                    void prepareDownload(film.image, { filmSignal: signal })
                      .then(({ blob }) => {
                        if (!signal.aborted)
                          worker.postMessage({
                            blob,
                            preset: film.preset,
                            intensity,
                          })
                      })
                      .catch(fail)
                  }),
                  120,
                )
                abortVar.subscribe(() => clearTimeout(timer))
              })}
            />
          )
        }}
      </IconButton>
      {() =>
        open() ? (
          <div
            css={`
              position: absolute;
              z-index: 1;
              top: 100%;
              left: 50%;
              transform: translateX(-50%);
              width: min(220px, 85cqw);
              box-sizing: border-box;
              display: flex;
              padding: 8px 12px;
              border-radius: 12px;
              background: var(--bg-elevated);
              box-shadow: 0 4px 20px #0004;
            `}
            ref={(panel) => {
              const { left, right } = panel.getBoundingClientRect()
              const shift =
                Math.max(0, 8 - left) +
                Math.min(0, window.innerWidth - 8 - right)
              panel.style.marginLeft = shift + 'px'
            }}
          >
            <input
              type="range"
              min="0"
              max="200"
              step="20"
              aria-label={`${label} intensity`}
              attr:aria-valuetext={() => film.intensity() + '%'}
              prop:value={film.intensity}
              on:input={(event: Event & { currentTarget: HTMLInputElement }) =>
                setIntensity(event.currentTarget.valueAsNumber)
              }
              on:dblclick={(event: MouseEvent) => {
                event.stopPropagation()
                setIntensity(100)
              }}
              on:pointerup={(
                event: PointerEvent & { currentTarget: HTMLInputElement },
              ) => {
                if (!event.currentTarget.parentElement?.matches(':hover'))
                  open.set(false)
              }}
              css="width:100%;margin:0;accent-color:var(--accent);"
            />
          </div>
        ) : null
      }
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
  image,
  active,
}: {
  image: HTMLImageElement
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
      <div
        style:clip-path={() => `inset(0 0 0 ${split() ?? 0}%)`}
        css={`
          position: absolute;
          inset: 0;
          pointer-events: none;
          > img {
            display: block;
            width: 100%;
            height: 100%;
            object-fit: contain;
          }
        `}
      >
        {image}
      </div>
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
