import {
  atom,
  computed,
  reatomBoolean,
  reatomEnum,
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
