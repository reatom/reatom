import { atom, computed, effect } from '@reatom/core'

import {
  clearQueue,
  controlSounds,
  cycleRepeat,
  formatClock,
  openFiles,
  openFolder,
  queue,
  repeatMode,
  restoreDemos,
  selectTrack,
  toggleShuffle,
  trackDuration,
  trackTitle,
} from '../model'
import { offlineStatus } from '../offline'
import { isFileSystemAccessSupported } from '../scanFolder'
import { inPicture, togglePicture } from '../windowControls'

const actions = [
  { id: 'add', caption: 'ADD', label: 'Add music' },
  { id: 'search', caption: 'FIND', label: 'Search playlist (/)' },
  { id: 'misc', caption: 'MISC', label: 'Playlist options' },
] as const

const symbols = {
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  files:
    'M10 17V5l10-2v12M10 9l10-2M10 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M20 15a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0',
  folder: 'M2 5h8l2 3h10v12H2z',
  shuffle:
    'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2q2 0 4-3m5-7q2-2 4-2h3m-3-3 3 3-3 3',
  repeat: 'M3 11V9q0-3 3-3h14m-3-3 3 3-3 3M21 13v2q0 3-3 3H4m3-3-3 3 3 3',
  sounds: 'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  picture: 'M3 5h18v14H3zM12 12h6v4h-6z',
  restore: 'M4 10a9 9 0 1 1 2 8M4 4v6h6M12 8v5l3 2',
  clear: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
}

const MenuIcon = ({ name }: { name: keyof typeof symbols }) => (
  <svg:svg aria-hidden="true" viewBox="0 0 24 24">
    <svg:path d={symbols[name]} />
  </svg:svg>
)

export const menu = atom<(typeof actions)[number]['id'] | null>(null, 'menu')
const search = atom('', 'search')
const tracks = computed(() => queue().tracks, 'playlist.tracks')
const order = computed(() => queue().order, 'playlist.order')

const matches = computed(() => {
  const query = search().trim().toLowerCase()
  const list = tracks()
  return order().flatMap((index, slot) => {
    const track = list[index]
    const path = 'relativePath' in track ? track.relativePath : track.fileName
    return path.toLowerCase().includes(query) ? [{ track, slot, path }] : []
  })
}, 'playlist.matches')

function revealTrack(list: HTMLElement) {
  const reveal = effect(() => {
    queue().slot
    matches()
    queueMicrotask(() => {
      // Keep track changes from scrolling the entire player in landscape.
      const track = list.querySelector<HTMLElement>('[aria-current="true"]')
      if (!track) return
      const bottom = track.offsetTop + track.offsetHeight
      if (track.offsetTop < list.scrollTop) list.scrollTop = track.offsetTop
      else if (bottom > list.scrollTop + list.clientHeight)
        list.scrollTop = bottom - list.clientHeight
    })
  }, 'playlist.reveal')
  return reveal.unsubscribe
}

export function dismissMenu() {
  menu.set(null)
  search.set('')
}

export const Playlist = () => {
  let files: HTMLInputElement
  let folder: HTMLInputElement

  function pickFolder() {
    dismissMenu()
    if (isFileSystemAccessSupported() && !inPicture()) void openFolder()
    else folder.click()
  }

  function fileSelected(input: HTMLInputElement) {
    if (input.files?.length) openFiles(input.files)
    input.value = ''
  }

  return (
    <section class="playlist" aria-label="Playlist">
      <input
        hidden
        type="file"
        multiple
        accept="audio/*"
        ref={(el) => {
          files = el
        }}
        on:change={(event) => fileSelected(event.currentTarget)}
      />
      <input
        hidden
        type="file"
        multiple
        attr:webkitdirectory=""
        ref={(el) => {
          folder = el
        }}
        on:change={(event) => fileSelected(event.currentTarget)}
      />
      <div class="tracks" ref={revealTrack}>
        {() =>
          matches().length ? (
            matches().map(({ track, slot, path }) => (
              <button
                class="track"
                title={path}
                aria-current={() => queue().slot === slot}
                on:click={() => {
                  dismissMenu()
                  selectTrack(slot)
                }}
              >
                <small>{String(slot + 1).padStart(2, '0')}</small>
                <span>{trackTitle(track)}</span>
                <i />
                <time>
                  {() =>
                    trackDuration(track)
                      ? formatClock(trackDuration(track))
                      : '--:--'
                  }
                </time>
              </button>
            ))
          ) : (
            <span>
              {() => (search() ? 'No matching tracks' : 'Playlist empty')}
            </span>
          )
        }
      </div>
      <div class="playlist-actions">
        {actions.map(({ id, caption, label }) => (
          <button
            data-menu={id}
            title={label}
            aria-label={label}
            aria-expanded={() => menu() === id}
            on:click={() => {
              const active = menu() === id
              dismissMenu()
              if (!active) menu.set(id)
            }}
          >
            {caption}
          </button>
        ))}
      </div>
      {() =>
        menu() === 'search' && (
          <div class="popup search">
            <MenuIcon name="search" />
            <input
              type="search"
              aria-label="Search playlist"
              placeholder="Search playlist"
              model:value={search}
              ref={(el) => {
                el.focus()
              }}
              on:keydown={(event) => {
                const first = matches()[0]
                if (first && event.key === 'Enter') {
                  dismissMenu()
                  selectTrack(first.slot)
                }
              }}
            />
            <output>
              {() => matches().length} / {() => tracks().length}
            </output>
            <button aria-label="Close search" on:click={dismissMenu}>
              ×
            </button>
          </div>
        )
      }
      {() =>
        menu() === 'add' && (
          <div class="popup">
            <button
              on:click={() => {
                dismissMenu()
                files.click()
              }}
            >
              <MenuIcon name="files" />
              Open files…
            </button>
            <button on:click={pickFolder}>
              <MenuIcon name="folder" />
              Open folder…
            </button>
          </div>
        )
      }
      {() =>
        menu() === 'misc' && (
          <div class="popup">
            <button on:click={() => toggleShuffle()}>
              <MenuIcon name="shuffle" />
              Shuffle
              <strong class:enabled={() => queue().shuffle}>
                {() => (queue().shuffle ? 'On' : 'Off')}
              </strong>
            </button>
            <button on:click={() => cycleRepeat()}>
              <MenuIcon name="repeat" />
              Repeat
              <strong class:enabled={() => repeatMode() !== 'none'}>
                {repeatMode}
              </strong>
            </button>
            <button
              aria-label="Control sounds"
              aria-pressed={controlSounds}
              on:click={() => controlSounds.set((enabled) => !enabled)}
            >
              <MenuIcon name="sounds" />
              Control sounds
              <strong class:enabled={controlSounds}>
                {() => (controlSounds() ? 'On' : 'Off')}
              </strong>
            </button>
            <hr />
            {window.documentPictureInPicture && (
              <button
                on:click={(event) => {
                  const player = event.currentTarget.closest('main')
                  dismissMenu()
                  if (player) void togglePicture(player)
                }}
              >
                <MenuIcon name="picture" />
                {() => (inPicture() ? 'Return to tab' : 'Picture in picture')}
              </button>
            )}
            <button
              on:click={() => {
                dismissMenu()
                restoreDemos()
              }}
            >
              <MenuIcon name="restore" />
              Load demo tracks
            </button>
            <button
              class="clear"
              on:click={() => {
                dismissMenu()
                clearQueue()
              }}
            >
              <MenuIcon name="clear" />
              Clear playlist
            </button>
            {offlineStatus && <output class="offline">{offlineStatus}</output>}
          </div>
        )
      }
    </section>
  )
}
