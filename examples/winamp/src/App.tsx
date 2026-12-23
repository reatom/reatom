import { effect, onEvent } from '@reatom/core'

import { Equalizer } from './components/Equalizer'
import { dismissMenu, menu, Playlist } from './components/Playlist'
import { Transport } from './components/Transport'
import { Visualizer } from './components/Visualizer'
import { bindMetal } from './metal'
import { bindAudioElement, isPlaying, openFiles } from './model'
import {
  closePage,
  closePicture,
  inPicture,
  playerWindow,
  toggleFullscreen,
  togglePicture,
} from './windowControls'
import './player.css'

function bindPlayer(frame: HTMLElement) {
  let release: (() => void) | undefined
  const bindings = effect(() => {
    release?.()
    const doc = playerWindow().document
    const view = doc.defaultView!
    const fit = () => {
      frame.style.setProperty(
        '--scale',
        String(frame.getBoundingClientRect().width / 1280),
      )
    }
    const resize = new view.ResizeObserver(fit)
    resize.observe(frame)
    fit()
    const removeKeys = onEvent<KeyboardEvent>(doc, 'keydown', handleKeys)
    const removeOutside = onEvent<PointerEvent>(doc, 'pointerdown', (event) => {
      if (
        event.target instanceof Element &&
        !event.target.closest('.popup, .playlist-actions, .track')
      ) {
        dismissMenu()
      }
    })
    release = () => {
      removeOutside()
      removeKeys()
      resize.disconnect()
    }
  }, 'playerBindings')
  return () => {
    bindings.unsubscribe()
    release?.()
    closePicture()
  }
}

function handleKeys(event: KeyboardEvent) {
  if (event.repeat || event.defaultPrevented) return
  if (event.key === 'Escape' && menu()) {
    playerWindow()
      .document.querySelector<HTMLButtonElement>(
        '.playlist-actions [aria-expanded="true"]',
      )
      ?.focus({ preventScroll: true })
    dismissMenu()
    return
  }
  const target = event.target
  if (
    target instanceof HTMLElement &&
    target.matches('input, select, textarea')
  )
    return
  // Use the physical button's activation path for sound and travel, too.
  function press(selector: string) {
    playerWindow().document.querySelector<HTMLButtonElement>(selector)?.click()
  }
  if (event.ctrlKey || event.metaKey) {
    if (event.key.toLowerCase() !== 'o') return
    if (menu() !== 'add') press('[data-menu="add"]')
  } else if (event.key === '/') {
    if (menu() !== 'search') press('[data-menu="search"]')
  } else if (event.key.toLowerCase() === 'm') press('.transport .mute')
  else if (event.key === 'ArrowLeft') press('.transport .previous')
  else if (event.key === 'ArrowRight') press('.transport .next')
  else if (event.key === ' ' && !(target instanceof HTMLButtonElement)) {
    press(isPlaying() ? '.keys .pause' : '.keys .play')
  } else return
  event.preventDefault()
}

export const App = () => (
  <div style:display="contents">
    <audio hidden ref={bindAudioElement} />
    <main
      aria-label="Winamp music player"
      ref={bindPlayer}
      on:dragover={(event) => event.preventDefault()}
      on:drop={(event) => {
        event.preventDefault()
        if (event.dataTransfer?.files.length)
          openFiles(event.dataTransfer.files)
      }}
    >
      <div class="player">
        <header>
          <button
            title="Winamp menu"
            aria-label="Winamp menu"
            on:click={() => menu.set('misc')}
          />
          <button
            title={() =>
              inPicture() ? 'Return to tab' : 'Open player in separate window'
            }
            aria-label={() =>
              inPicture() ? 'Return to tab' : 'Open player in separate window'
            }
            on:click={(event) => {
              const player = event.currentTarget.closest('main')
              if (player) void togglePicture(player)
            }}
          />
          <button
            title="Toggle fullscreen"
            aria-label="Toggle fullscreen"
            on:click={() => void toggleFullscreen()}
          />
          <button
            title="Close window"
            aria-label="Close window"
            on:click={closePage}
          />
        </header>
        <div class="deck">
          <Visualizer />
          <Transport />
          <Equalizer />
          <Playlist />
        </div>
        <canvas aria-hidden="true" class="metal" ref={bindMetal} />
      </div>
    </main>
    {() =>
      inPicture() && (
        <button class="return" on:click={closePicture}>
          Return Winamp to tab
        </button>
      )
    }
  </div>
)
