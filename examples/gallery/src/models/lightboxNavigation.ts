import { action, computed, effect } from '@reatom/core'

import { lightboxPreloadTarget, visibleImages } from './collection'
import type { GalleryImageModel } from './contracts'
import { lightboxImage, lightboxNavigationDirection } from './lightboxState'

// Warm the same display queries the next frame will consume. The filmstrip
// already displays the thumbnail and sizedImage chooses canvas or original.
export function bindLightboxPreload() {
  const preload = effect(() => {
    const current = lightboxImage()
    if (!current || current.media.viewer()?.sizedImage.pending()) return
    const next = lightboxPreloadTarget()
    // An edited photo is drawn from its own decode.
    if (!next || next.edits()) return
    const { media } = next
    const viewer = media.viewer()
    if (!viewer) return
    viewer.sizedImage.data()
    if (media.display.isRawPipeline()) viewer.rawEmbeddedPreviewImage.data()
  }, 'lightbox.preload')
  return () => preload.unsubscribe()
}

export const selectLightboxImage = action((image: GalleryImageModel) => {
  if (visibleImages.position(image) === undefined) return false
  lightboxImage.set(image)
  return true
}, 'lightbox.select')

export const navigateLightbox = action((direction: 1 | -1) => {
  if (!lightboxImage()) return false
  lightboxNavigationDirection.set(direction)
  const neighbor = lightboxPreloadTarget()
  return neighbor ? selectLightboxImage(neighbor) : false
}, 'navigateLightbox')

export const openLightboxAtVisibleIndex = action((index: number) => {
  const image = visibleImages()[index]
  if (image) selectLightboxImage(image)
}, 'openLightboxAtVisibleIndex')

export const lightboxScrubberValue = computed(() => {
  const image = lightboxImage()
  if (!image) return 0
  return visibleImages.position(image) ?? 0
}, 'lightbox.scrubberValue')

export const lightboxScrubberMax = computed(
  () => Math.max(visibleImages().length - 1, 0),
  'lightbox.scrubberMax',
)
