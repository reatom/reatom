import {
  atom,
  computed,
  reatomBoolean,
  reatomEnum,
  withAsyncData,
  wrap,
  withCache,
  withLocalStorage,
} from '@reatom/core'

import type { GalleryImageModel } from './contracts'
import { developRawFullSize, ignoreExifOrientation } from './preferences'

export const lightboxImage = atom<GalleryImageModel | null>(
  null,
  'lightboxImage',
)
export const lightboxOpen = computed(
  () => lightboxImage() !== null,
  'lightbox.open',
)
export const editorOpen = reatomBoolean(false, 'editor.open')
export const editorTab = reatomEnum(['light', 'crop'], 'editor.tab')
export const comparing = reatomBoolean(false, 'editor.comparing')
export const lightboxNavigationDirection = atom<1 | -1>(
  1,
  'lightbox.navigationDirection',
)
export const wrapFolderNavigation = reatomBoolean(
  true,
  'lightbox.wrapFolderNavigation',
).extend(withLocalStorage('gallery.wrapFolderNavigation'))
export const keepLightboxView = reatomBoolean(
  false,
  'lightbox.keepView',
).extend(withLocalStorage('gallery.keepLightboxView'))
export const showLightboxScrubber = reatomBoolean(
  true,
  'lightbox.showScrubber',
).extend(withLocalStorage('gallery.showLightboxScrubber'))

export const filmPreset = atom<'amber' | 'classic'>(
  'amber',
  'film.preset',
).extend(withLocalStorage('gallery.filmPreset'))

// A render belongs to one photo. Leaving the photo also drops its export.
export const lightboxFilm = computed(() => {
  const image = lightboxImage()
  if (!image || editorOpen()) return null
  // Film is a temporary comparison with the current edited picture.
  // Never reuse a render after its source changes, even from another tab.
  image.edits()
  developRawFullSize()
  ignoreExifOrientation()
  const selected = atom<'street' | 'portra' | null>(null, 'film.selected')
  const createFilter = (
    id: 'street' | 'portra',
    preset: 'amber' | 'classic' | 'portra',
  ) => {
    const intensity = atom(100, `film.${id}.intensity`)
    const active = computed(
      () => selected() === id && intensity() > 0,
      `film.${id}.active`,
    )
    const modified = computed(
      () => ({
        intensity: intensity(),
        blob: atom<Blob | null>(null, `film.${id}.blob`),
      }),
      `film.${id}.modified`,
    ).extend(withCache({ length: 11, swr: false }))
    const busy = computed(
      () => active() && !modified().blob(),
      `film.${id}.busy`,
    )
    return { image, preset, intensity, active, modified, busy }
  }
  const street = createFilter('street', filmPreset())
  const portra = createFilter('portra', 'portra')
  const active = computed(
    () => street.active() || portra.active(),
    'film.active',
  )
  const result = computed(() => {
    if (street.active()) return street.modified().blob()
    if (portra.active()) return portra.modified().blob()
    return null
  }, 'film.result')
  // Keep the last preview visible while a new intensity renders.
  const previewBlob = computed(
    (previous: Blob | null = null) => result() ?? previous,
    'film.previewBlob',
  )
  // Publish only decoded nodes. A ready Blob can still take a frame or more
  // to decode, even when the intensity was already cached.
  const preview = computed(async () => {
    const blob = previewBlob()
    if (!blob) return null
    const image = new Image()
    image.alt = 'Film preview'
    image.draggable = false
    const url = URL.createObjectURL(blob)
    try {
      image.src = url
      await wrap(image.decode())
      return image
    } finally {
      URL.revokeObjectURL(url)
    }
  }, 'film.preview').extend(withAsyncData())
  const busy = computed(() => active() && !result(), 'film.busy')
  return { selected, street, portra, active, preview, result, busy }
}, 'lightbox.film')
