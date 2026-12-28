import {
  abortVar,
  action,
  atom,
  computed,
  effect,
  sleep,
  withAbort,
  withAsync,
  wrap,
} from '@reatom/core'

import { isNativeActivationTarget } from '../a11y'
import { copyImageAsJpegToClipboard } from '../copyImage'
import { downloadPreparedGalleryImage } from '../download'
import { visibleImages } from './collection'
import type { GalleryImageModel } from './contracts'
import { navigateLightbox } from './lightboxNavigation'
import { lightboxResultSize } from './lightboxPicture'
import {
  lightboxSession,
  lightboxShowControlsFromPointer,
  lightboxZoom,
} from './lightboxSession'
import {
  editorOpen,
  lightboxImage,
  lightboxNavigationDirection,
} from './lightboxState'
import { imageInfoPanelOpen } from './panels'

export {
  bindLightboxPreload,
  lightboxScrubberMax,
  lightboxScrubberValue,
  navigateLightbox,
  openLightboxAtVisibleIndex,
  selectLightboxImage,
} from './lightboxNavigation'
export { lightboxZoom } from './lightboxSession'
export {
  keepLightboxView,
  lightboxImage,
  lightboxNavigationDirection,
  lightboxOpen,
  showLightboxScrubber,
  wrapFolderNavigation,
} from './lightboxState'

const zoomEpsilon = 1e-9

const applyLightboxZoom = (nextZoom: number) => {
  const zoom = Math.abs(nextZoom - 1) < zoomEpsilon ? 1 : nextZoom
  const session = lightboxSession()
  if (!session) return
  if (zoom <= 1) session.panStart.set(null)
  session.view.set((view) =>
    zoom <= 1 ? { zoom, x: 0, y: 0 } : { ...view, zoom },
  )
}

export const lightboxZoomIn = action(
  () => applyLightboxZoom(Math.min(lightboxZoom() * 1.5, 10)),
  'lightbox.zoomIn',
)

export const lightboxZoomOut = action(
  () => applyLightboxZoom(Math.max(lightboxZoom() / 1.5, 0.1)),
  'lightbox.zoomOut',
)

export const lightboxZoomReset = action(() => {
  applyLightboxZoom(1)
}, 'lightbox.zoomReset')

export const lightboxCounter = computed(() => {
  const image = lightboxImage()
  if (!image) return ''
  const position = visibleImages.position(image)
  return position === undefined
    ? ''
    : `${position + 1} / ${visibleImages().length}`
}, 'lightboxCounter')

export const thumbnailWindow = computed(() => {
  const current = lightboxImage()
  if (!current) return []

  const images = visibleImages()
  const currentIndex = visibleImages.position(current)
  if (currentIndex === undefined) return []

  return images.slice(
    Math.max(currentIndex - 5, 0),
    Math.min(currentIndex + 6, images.length),
  )
}, 'thumbnailWindow')

export const openLightbox = action((model: GalleryImageModel) => {
  lightboxImage.set(model)
  lightboxNavigationDirection.set(1)
}, 'openLightbox')

export const closeLightbox = action(() => {
  lightboxImage.set(null)
  // End the session even when the same image reopens before the next render.
  lightboxSession()
  imageInfoPanelOpen.setFalse()
  editorOpen.setFalse()
}, 'closeLightbox')

/** Escape leaves the editor first and the preview second. */
export const leaveLightboxLayer = action(() => {
  if (editorOpen()) editorOpen.setFalse()
  else closeLightbox()
}, 'lightbox.leaveLayer')

export const downloadLightboxImage = action(async () => {
  const image = lightboxImage()
  if (!image) return

  await wrap(downloadPreparedGalleryImage(image))
}, 'lightbox.downloadImage').extend(withAsync(), withAbort())

const fullHD = { label: 'FullHD', longEdge: 1920 }
const copySizes = {
  none: [],
  fullHD: [fullHD],
  both: [{ label: '4K', longEdge: 3840 }, fullHD],
} as const

export const lightboxCopySizes = computed(() => {
  const image = lightboxImage()
  if (!image) return copySizes.none
  const { width, height } = lightboxResultSize()
  const sum = width + height
  if (sum > 8000) return copySizes.both
  if (sum > 5000) return copySizes.fullHD
  return copySizes.none
}, 'lightbox.copySizes')

export const lightboxCopy = computed(() => {
  if (!lightboxSession()) return null
  const image = lightboxImage()!
  const name = `lightbox#${image.source.relativePath}.copy`
  const expanded = atom(false, `${name}.expanded`)
  const copy = action(async (maxLongEdge?: number) => {
    try {
      await wrap(copyImageAsJpegToClipboard(image, maxLongEdge))
    } finally {
      if (!abortVar.require().signal.aborted) lightboxShowControlsFromPointer()
    }
  }, name).extend(withAsync({ status: true }), withAbort('first-in-win'))

  abortVar.subscribe(() => copy.abort())
  effect(async () => {
    if (!copy.status().isFulfilled) return
    await wrap(sleep(3000))
    copy.status.reset()
  }, `${name}.resetSuccess`)

  return { copy, expanded }
}, 'lightbox.copy').extend(withAbort())

export const lightboxCopyState = computed(() => {
  const status = lightboxCopy()?.copy.status()
  if (status?.isPending) return 'pending'
  if (status?.isRejected) return 'error'
  if (status?.isFulfilled) return 'success'
  return 'idle'
}, 'lightbox.copyState')

export const toggleLightboxImageFavorite = action(() => {
  lightboxImage()?.favorite.toggle()
}, 'lightbox.toggleFavorite')

export const handleLightboxKeyDown = action((event: KeyboardEvent) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return

  switch (event.key) {
    case 'Escape':
      event.stopPropagation()
      leaveLightboxLayer()
      break
    case 'ArrowLeft':
    case 'ArrowUp':
      event.preventDefault()
      event.stopPropagation()
      navigateLightbox(-1)
      break
    case 'ArrowRight':
    case 'ArrowDown':
      event.preventDefault()
      event.stopPropagation()
      navigateLightbox(1)
      break
    case '-':
    case '_':
      event.preventDefault()
      event.stopPropagation()
      lightboxZoomOut()
      break
    case '=':
    case '+':
      event.preventDefault()
      event.stopPropagation()
      lightboxZoomIn()
      break
    case 'Backspace':
      event.preventDefault()
      event.stopPropagation()
      lightboxZoomReset()
      break
    case ' ':
      // The editor hides the controls of the slideshow.
      if (event.defaultPrevented || editorOpen()) return
      if (isNativeActivationTarget(event.target)) return
      event.preventDefault()
      event.stopPropagation()
      lightboxSession()?.playing.toggle()
      break
    case 'f':
    case 'F':
      event.preventDefault()
      event.stopPropagation()
      toggleLightboxImageFavorite()
      break
  }
}, 'lightbox.handleKeyDown')
