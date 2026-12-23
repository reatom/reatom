import { action, atom, computed, cssTransition, reatomBoolean, withAbort, withCssTransition, wrap } from '@reatom/core'
import { h, hf, mount } from '@reatom/jsx'

import { photos, type Photo } from './photos.js'

/** The commit of the packages, set by build.mjs. */
declare const COMMIT: string

const animated = reatomBoolean(true, 'animated')
/** The photo that keeps the transition name after the viewer closes. */
const active = atom<null | Photo>(null, 'active')
const opened = atom<null | Photo>(null, 'opened')

/** The browser takes the old view in the next frame, so the change waits for it. */
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve)))

const decode = (src: string) => Object.assign(new Image(), { src }).decode()

const show = action(async (photo: null | Photo) => {
  if (photo) active.set(photo)
  await wrap(Promise.all([photo && decode(photo.src), nextFrame()]))
  opened.set(photo)
}, 'show').extend(withAbort())

// The whole feature is this extension and the styles below.
const showAnimated = action((photo: null | Photo) => show(photo), 'showAnimated').extend(withCssTransition())

const go = (photo: null | Photo) => (animated() ? showAnimated : show)(photo)

const styles = [
  cssTransition('root', { group: 'animation-duration: 320ms;' }),
  cssTransition('photo', {
    group: 'animation-duration: 420ms; animation-timing-function: cubic-bezier(.2, .8, .2, 1);',
  }),
].join('\n')

const Thumb = ({ photo }: { photo: Photo }) => (
  <button class="thumb" type="button" attr:aria-label={`Open ${photo.title}`} attr:data-id={photo.id} on:click={() => go(photo)}>
    <img
      src={photo.src}
      alt=""
      style={() => ({ 'view-transition-name': active() === photo && !opened() ? 'photo' : 'none' })}
    />
    <span>{photo.title}</span>
  </button>
)

const Viewer = ({ photo }: { photo: Photo }) => (
  <section
    class="viewer"
    attr:role="dialog"
    attr:aria-modal="true"
    attr:aria-label={photo.title}
    on:click={() => go(null)}
    on:keydown={(event: KeyboardEvent) => event.key === 'Escape' && go(null)}
  >
    <img src={photo.src} alt={photo.title} style={{ 'view-transition-name': 'photo' }} />
    <div class="caption">
      <div>
        <h2>{photo.title}</h2>
        <p>{photo.text}</p>
      </div>
      <button
        type="button"
        ref={(element: HTMLElement) => {
          element.focus({ preventScroll: true })
          return () => document.querySelector<HTMLElement>(`[data-id="${photo.id}"]`)?.focus({ preventScroll: true })
        }}
      >
        Close
      </button>
    </div>
  </section>
)

const viewer = computed(() => {
  const photo = opened()
  return photo && <Viewer photo={photo} />
}, 'viewer')

const App = () => (
  <>
    <style>{styles}</style>
    <header>
      <div>
        <h1>Open a picture</h1>
        <p>
          <code>withCssTransition()</code> connects the click to the browser's View Transitions.
        </p>
      </div>
      <label class="switch">
        <span>Animation</span>
        <input type="checkbox" attr:role="switch" model:checked={animated} />
      </label>
    </header>
    <p class="note" hidden={'startViewTransition' in document}>
      This browser has no View Transitions. The pictures open without an animation, and nothing else changes.
    </p>
    <main attr:inert={() => (opened() ? '' : undefined)}>
      {photos.map((photo) => (
        <Thumb photo={photo} />
      ))}
    </main>
    <footer>
      Packages built from commit{' '}
      <a href={`https://github.com/reatom/reatom/commit/${COMMIT}`}>{COMMIT.slice(0, 8)}</a> of pull request{' '}
      <a href="https://github.com/reatom/reatom/pull/1461">#1461</a>
    </footer>
    {viewer}
  </>
)

mount(document.getElementById('app')!, <App />)
document.documentElement.dataset.ready = COMMIT
