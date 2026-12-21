import { computed } from '@reatom/core'

import { visibleImages, visibleIndexMap } from './collection'
import { lightboxImage, lightboxOpen } from './lightboxState'

const SIZED_IMAGE_WINDOW_RADIUS = 2

export const lightboxSizedImageWindow = computed(() => {
  const current = lightboxImage()
  if (!current || !lightboxOpen()) return new Set<NonNullable<typeof current>>()

  const images = visibleImages()
  const currentIndex = visibleIndexMap().get(current)
  if (currentIndex === undefined) return new Set([current])

  const start = Math.max(0, currentIndex - SIZED_IMAGE_WINDOW_RADIUS)
  const end = Math.min(
    images.length,
    currentIndex + SIZED_IMAGE_WINDOW_RADIUS + 1,
  )

  return new Set(images.slice(start, end))
}, 'lightbox.sizedImageWindow')

export const lightboxSizedImageWindowIds = computed(
  () => new Set([...lightboxSizedImageWindow()].map((image) => image.id)),
  'lightbox.sizedImageWindowIds',
)

export const lightboxDisplayPreloadCount = computed(
  () => Math.max(0, lightboxSizedImageWindow().size - 1),
  'lightbox.displayPreloadCount',
)
