import { atom, computed, effect } from '@reatom/core'

import {
  clearQueue,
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
import { isFileSystemAccessSupported } from '../scanFolder'
import { inPicture, togglePicture } from '../windowControls'

export const menu = atom<'add' | 'search' | 'misc' | null>(null, 'menu')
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
    queueMicrotask(() =>
      list
        .querySelector('[aria-current="true"]')
        ?.scrollIntoView({ block: 'nearest' }),
    )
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
                <span>
                  {slot + 1}. {trackTitle(track)}
                </span>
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
        {(['add', 'search', 'misc'] as const).map((id, i) => {
          const label = [
            'Add music',
            'Search playlist (/)',
            'Playlist options',
          ][i]
          return (
            <button
              title={label}
              aria-label={label}
              aria-expanded={() => menu() === id}
              on:click={() => {
                const active = menu() === id
                dismissMenu()
                if (!active) menu.set(id)
              }}
            />
          )
        })}
      </div>
      {() =>
        menu() === 'search' && (
          <div class="popup search">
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
              Open files…
            </button>
            <button on:click={pickFolder}>Open folder…</button>
          </div>
        )
      }
      {() =>
        menu() === 'misc' && (
          <div class="popup">
            <button on:click={() => toggleShuffle()}>
              Shuffle · {() => (queue().shuffle ? 'On' : 'Off')}
            </button>
            <button on:click={() => cycleRepeat()}>
              Repeat · {repeatMode}
            </button>
            {window.documentPictureInPicture && (
              <button
                on:click={(event) => {
                  const player = event.currentTarget.closest('main')
                  dismissMenu()
                  if (player) void togglePicture(player)
                }}
              >
                {() => (inPicture() ? 'Return to tab' : 'Picture in picture')}
              </button>
            )}
            <button
              on:click={() => {
                dismissMenu()
                restoreDemos()
              }}
            >
              Load demo tracks
            </button>
            <button
              on:click={() => {
                dismissMenu()
                clearQueue()
              }}
            >
              Clear playlist
            </button>
          </div>
        )
      }
    </section>
  )
}
