import {
  action,
  atom,
  computed,
  effect,
  isAbort,
  onEvent,
  reatomEnum,
  withAbort,
  withAsync,
  withIndexedDb,
  withLocalStorage,
  wrap,
} from '@reatom/core'

import { createAudioGraph } from './audioGraph'
import { demoTracks, renderDemo } from './demo'
import type { ControlSound } from './metal/sounds'
import {
  type FolderTrack,
  isAudioFileName,
  pickMusicFolder,
} from './scanFolder'

type Track =
  FolderTrack | (typeof demoTracks)[number] | { fileName: string; file: File }

function makeQueue(tracks: Track[], shuffle = false) {
  const order = tracks.map((_, index) => index)
  if (shuffle) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      const previous = order[i]
      order[i] = order[j]
      order[j] = previous
    }
  }
  return { tracks, order, shuffle, slot: tracks.length ? 0 : -1 }
}

type Queue = ReturnType<typeof makeQueue>

const savedQueue = atom(makeQueue(demoTracks), 'savedQueue').extend(
  withIndexedDb({
    key: 'winamp.queue',
    // Keep the saved play order, but use the titles and durations of the current demos.
    fromSnapshot: (saved: Queue) => ({
      ...saved,
      tracks: saved.tracks.map((track) =>
        'demo' in track ? demoTracks[track.demo] : track,
      ),
    }),
  }),
)
const fileQueue = atom<Queue | null>(null, 'fileQueue')
export const queue = computed(() => fileQueue() ?? savedQueue(), 'queue')
export const currentTrack = computed<Track | null>(() => {
  const { tracks, order, slot } = queue()
  return tracks[order[slot]] ?? null
}, 'currentTrack')

export const repeatMode = reatomEnum(
  ['none', 'all', 'one'],
  'repeatMode',
).extend(withLocalStorage('winamp.repeat'))
export const volume = atom(0.75, 'volume').extend(
  withLocalStorage('winamp.volume'),
)
export const controlSounds = atom(true, 'controlSounds').extend(
  withLocalStorage('winamp.controlSounds'),
)
const lastVolume = atom(0.75, 'lastVolume')
export const isPlaying = atom(false, 'isPlaying')
export const position = atom(0, 'position')
export const message = atom('', 'message')
const durations = atom(new Map<Track, number>(), 'durations')

export function trackDuration(track: Track | null) {
  if (!track) return 0
  return 'demo' in track ? track.duration : (durations().get(track) ?? 0)
}

export const duration = computed(
  () => trackDuration(currentTrack()),
  'duration',
)

export function trackTitle(track: Track) {
  return track.fileName.replace(/\.[a-z0-9]{2,5}$/i, '')
}

export function formatClock(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  return [minutes, Math.floor(seconds % 60)]
    .map((value) => String(value).padStart(2, '0'))
    .join(':')
}

let audio: HTMLAudioElement
let graph: ReturnType<typeof createAudioGraph>
let loaded: Track | null = null

export function pressControl(sound: ControlSound) {
  return graph.sounds.press(sound)
}

function releaseTrack() {
  audio.pause()
  if (audio.src) {
    URL.revokeObjectURL(audio.src)
    audio.removeAttribute('src')
    audio.load()
  }
  loaded = null
  position.set(0)
  isPlaying.set(false)
}

async function readTrack(track: Track) {
  if ('file' in track) return track.file
  if ('demo' in track) return renderDemo(track.demo)
  const { handle } = track
  if (
    (await handle.queryPermission()) !== 'granted' &&
    (await handle.requestPermission()) !== 'granted'
  ) {
    throw new Error('Allow read access to play this track.')
  }
  return handle.getFile()
}

export const play = action(async () => {
  const track = currentTrack()
  if (!track) {
    message.set('Use ADD to open files or a music folder')
    return
  }
  message.set('')
  try {
    const resume = graph.resume()
    if (loaded !== track) {
      const [blob] = await wrap(Promise.all([readTrack(track), resume]))
      if (currentTrack() !== track) return
      audio.src = URL.createObjectURL(blob)
      loaded = track
      audio.currentTime = position()
    } else {
      await wrap(resume)
    }
    await wrap(audio.play())
  } catch (error) {
    if (isAbort(error)) return
    releaseTrack()
    message.set('Unable to play this track. Check file access and format.')
  }
}, 'play').extend(withAsync(), withAbort())

export const pause = action(() => {
  play.abort()
  audio.pause()
  isPlaying.set(false)
}, 'pause')

export const stop = action(() => {
  pause()
  if (loaded) audio.currentTime = 0
  position.set(0)
}, 'stop')

export const seek = action((seconds: number) => {
  position.set(Math.max(0, Math.min(duration(), seconds)))
  if (loaded) audio.currentTime = position()
}, 'seek')

function updateQueue(next: Queue) {
  if (fileQueue()) fileQueue.set(next)
  else savedQueue.set(next)
}

export const selectTrack = action((slot: number) => {
  const state = queue()
  if (slot < 0 || slot >= state.order.length) return
  stop()
  updateQueue({ ...state, slot })
  void play()
}, 'selectTrack')

export const skip = action((direction: 1 | -1) => {
  const { order, slot } = queue()
  if (!order.length) return
  if (direction === -1 && position() > 3) seek(0)
  else selectTrack((slot + direction + order.length) % order.length)
}, 'skip')

export const toggleShuffle = action(() => {
  const { tracks, order, shuffle, slot } = queue()
  const next = makeQueue(tracks, !shuffle)
  next.slot = next.order.indexOf(order[slot])
  updateQueue(next)
}, 'toggleShuffle')

export const cycleRepeat = action(() => {
  const modes = Object.values(repeatMode.enum)
  repeatMode.set(modes[(modes.indexOf(repeatMode()) + 1) % modes.length])
}, 'cycleRepeat')

export const toggleMute = action(() => {
  if (volume()) {
    lastVolume.set(volume())
    volume.set(0)
  } else volume.set(lastVolume())
}, 'toggleMute')

function replaceQueue(tracks: Track[], temporary = false) {
  stop()
  message.set('')
  durations.set(new Map())
  const next = makeQueue(tracks, queue().shuffle)
  fileQueue.set(temporary ? next : null)
  if (!temporary) savedQueue.set(next)
}

export const restoreDemos = action(() => {
  openFolder.abort()
  replaceQueue(demoTracks)
}, 'restoreDemos')
export const clearQueue = action(() => {
  openFolder.abort()
  replaceQueue([])
}, 'clearQueue')

export const openFiles = action((files: FileList) => {
  const tracks = Array.from(files)
    .filter(
      (file) => file.type.startsWith('audio/') || isAudioFileName(file.name),
    )
    .map((file) => ({ file, fileName: file.name }))
  if (!tracks.length) {
    message.set('No supported audio files found')
    return
  }
  openFolder.abort()
  replaceQueue(tracks, true)
  void play()
}, 'openFiles')

export const openFolder = action(async () => {
  try {
    const tracks = await wrap(pickMusicFolder())
    if (!tracks) return
    if (!tracks.length) {
      message.set('No audio files found in this folder')
      return
    }
    replaceQueue(tracks)
    void play()
  } catch (error) {
    if (!isAbort(error)) message.set('Could not open this folder')
  }
}, 'openFolder').extend(withAsync(), withAbort())

function bindMediaSession(element: HTMLAudioElement) {
  const session = navigator.mediaSession
  if (!session) return () => {}

  const seekOrigin = () =>
    loaded && loaded === currentTrack() ? element.currentTime : position()

  const handlers: Partial<
    Record<MediaSessionAction, MediaSessionActionHandler>
  > = {
    play: () => void play(),
    pause: () => pause(),
    stop: () => stop(),
    previoustrack: () => skip(-1),
    nexttrack: () => skip(1),
    seekbackward: ({ seekOffset = 10 }) => seek(seekOrigin() - seekOffset),
    seekforward: ({ seekOffset = 10 }) => seek(seekOrigin() + seekOffset),
    seekto: ({ seekTime }) => {
      if (seekTime !== undefined) seek(seekTime)
    },
  }
  const registered: MediaSessionAction[] = []
  for (const name of Object.keys(handlers) as MediaSessionAction[]) {
    try {
      session.setActionHandler(name, wrap(handlers[name]!))
      registered.push(name)
    } catch {
      // Browsers support different subsets of media actions.
    }
  }

  const metadata = effect(() => {
    const track = currentTrack()
    if (typeof MediaMetadata !== 'undefined') {
      session.metadata = track
        ? new MediaMetadata({ title: trackTitle(track) })
        : null
    }
  }, 'mediaMetadata')
  const playback = effect(() => {
    session.playbackState = isPlaying()
      ? 'playing'
      : currentTrack()
        ? 'paused'
        : 'none'
  }, 'mediaPlayback')
  const progress = effect(() => {
    const length = duration()
    session.setPositionState?.(
      length > 0
        ? { duration: length, position: Math.min(position(), length) }
        : undefined,
    )
  }, 'mediaPosition')

  return () => {
    metadata.unsubscribe()
    playback.unsubscribe()
    progress.unsubscribe()
    for (const name of registered) session.setActionHandler(name, null)
    session.metadata = null
    session.playbackState = 'none'
    session.setPositionState?.()
  }
}

export function bindAudioElement(element: HTMLAudioElement) {
  audio = element
  graph = createAudioGraph(element)
  const sync = effect(() => {
    element.volume = volume()
    graph.sounds.sync(volume(), controlSounds())
    const track = currentTrack()
    if (loaded && loaded !== track) releaseTrack()
  }, 'syncMedia')

  const cleanup = [
    bindMediaSession(element),
    onEvent(element, 'timeupdate', () => {
      if (loaded) position.set(element.currentTime)
    }),
    onEvent(element, 'loadedmetadata', () => {
      if (loaded && Number.isFinite(element.duration)) {
        durations.set(new Map(durations()).set(loaded, element.duration))
      }
    }),
    onEvent(element, 'play', () => isPlaying.set(true)),
    onEvent(element, 'pause', () => isPlaying.set(false)),
    onEvent(element, 'ended', () => {
      const { slot, order } = queue()
      if (repeatMode() === 'one') selectTrack(slot)
      else if (slot < order.length - 1 || repeatMode() === 'all') skip(1)
      else stop()
    }),
  ]
  return () => {
    play.abort()
    openFolder.abort()
    sync.unsubscribe()
    cleanup.forEach((dispose) => dispose())
    releaseTrack()
    graph.dispose()
  }
}
