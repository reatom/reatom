import {
  atom,
  computed,
  reatomBoolean,
  withAsyncData,
  wrap,
  withCache,
  withLocalStorage,
} from '@reatom/core'

import type { GalleryImageModel } from './contracts'

export const lightboxImage = atom<GalleryImageModel | null>(
  null,
  'lightboxImage',
)
export const lightboxOpen = computed(
  () => lightboxImage() !== null,
  'lightbox.open',
)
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
  if (!image) return null
  const preset = filmPreset()
  const enabled = atom(false, 'film.enabled')
  const intensity = atom(100, 'film.intensity')
  const active = computed(() => enabled() && intensity() > 0, 'film.active')
  // Each intensity owns its worker result. Zero is the unmodified photo.
  const modified = computed(
    () => ({
      intensity: intensity(),
      blob: atom<Blob | null>(null, 'film.blob'),
    }),
    'film.modified',
  ).extend(withCache({ length: 11, swr: false }))
  const result = computed(
    () => (active() ? modified().blob() : null),
    'film.result',
  )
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
  return {
    image,
    preset,
    enabled,
    intensity,
    active,
    modified,
    preview,
    result,
    busy,
  }
}, 'lightbox.film')
