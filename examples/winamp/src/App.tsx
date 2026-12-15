import { atom, onEvent } from '@reatom/core'

import { Equalizer } from './components/Equalizer'
import { dismissMenu, menu, Playlist } from './components/Playlist'
import { Transport } from './components/Transport'
import { Visualizer } from './components/Visualizer'
import {
  bindAudioElement,
  isPlaying,
  openFiles,
  openFolder,
  pause,
  play,
  skip,
  stop,
  toggleMute,
} from './model'
import { closePicture, inPicture, toggleFullscreen } from './windowControls'
import './player.css'

const minimized = atom(false, 'minimized')
const closed = atom(false, 'closed')

function bindPlayer(frame: HTMLElement) {
  const resize = new ResizeObserver(([entry]) => {
    frame.style.setProperty('--scale', String(entry.contentRect.width / 1280))
  })
  resize.observe(frame)

  const keys = onEvent<KeyboardEvent>(document, 'keydown', (event) => {
    if (!inPicture()) handleKeys(event)
  })
  return () => {
    keys()
    resize.disconnect()
    closePicture()
  }
}

function handleKeys(event: KeyboardEvent) {
  if (event.repeat || event.defaultPrevented || closed()) return
  if (event.key === 'Escape') {
    dismissMenu()
    return
  }
  const target = event.target
  if (
    target instanceof HTMLElement &&
    target.matches('input, select, textarea')
  )
    return
  if (event.ctrlKey || event.metaKey) {
    if (event.key.toLowerCase() !== 'o') return
    minimized.set(false)
    menu.set('add')
  } else if (event.key === '/') {
    minimized.set(false)
    menu.set('search')
  } else if (event.key.toLowerCase() === 'm') toggleMute()
  else if (event.key === 'ArrowLeft') skip(-1)
  else if (event.key === 'ArrowRight') skip(1)
  else if (event.key === ' ' && !(target instanceof HTMLButtonElement)) {
    if (isPlaying()) pause()
    else void play()
  } else return
  event.preventDefault()
}

export const App = () => (
  <>
    <audio hidden ref={bindAudioElement} />
    <main
      aria-label="Winamp music player"
      ref={bindPlayer}
      class:minimized={minimized}
      class:closed={closed}
      on:keydown={(event) => {
        if (inPicture()) handleKeys(event)
      }}
      on:pointerdown={(event) => {
        if (
          event.target instanceof Element &&
          !event.target.closest('.popup, .playlist-actions, .track')
        )
          dismissMenu()
      }}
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
            on:click={() => {
              if (minimized() || closed()) {
                closed.set(false)
                minimized.set(false)
              } else menu.set('misc')
            }}
          />
          <button
            title="Minimize or restore"
            aria-label="Minimize or restore"
            on:click={() => minimized.set(!minimized())}
          />
          <button
            title="Toggle fullscreen"
            aria-label="Toggle fullscreen"
            on:click={() => void toggleFullscreen()}
          />
          <button
            title="Close player"
            aria-label="Close player"
            on:click={() => {
              openFolder.abort()
              stop()
              closePicture()
              closed.set(true)
            }}
          />
        </header>
        <div class="deck">
          <Visualizer />
          <Transport />
          <Equalizer />
          <Playlist />
        </div>
      </div>
    </main>
    {() =>
      inPicture() && (
        <button class="return" on:click={closePicture}>
          Return Winamp to tab
        </button>
      )
    }
  </>
)
