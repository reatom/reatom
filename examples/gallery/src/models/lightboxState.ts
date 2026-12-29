import { atom, computed, reatomBoolean, withLocalStorage } from '@reatom/core'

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
  const active = atom(false, 'film.active')
  const cached = atom<Blob | null>(null, 'film.cached')
  const result = computed(() => (active() ? cached() : null), 'film.result')
  const busy = computed(() => active() && !result(), 'film.busy')
  return { image, preset, active, cached, result, busy }
}, 'lightbox.film')
