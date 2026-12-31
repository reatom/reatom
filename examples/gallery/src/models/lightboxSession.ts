import {
  action,
  atom,
  computed,
  effect,
  peek,
  reatomBoolean,
  sleep,
  withAbort,
  withComputed,
  wrap,
} from '@reatom/core'

import { resolveImageOrientationStyle } from '../image-engine/orientation'
import {
  editorOpen,
  keepLightboxView,
  lightboxImage,
  lightboxOpen,
} from './lightboxState'
import { imageInfoPanelOpen } from './panels'
import { ignoreExifOrientation } from './preferences'

const controlsFadeDelay = 2500
const fit = { zoom: 1, x: 0, y: 0 }

export const lightboxSession = computed(() => {
  if (!lightboxOpen()) return null
  const name = `lightbox#${peek(lightboxImage)!.source.relativePath}`
  const view = atom(fit, `${name}._view`).extend(
    withComputed((previous) => {
      // Only a new image can reset the view. Changing the preference should
      // never move the image the user is currently looking at.
      lightboxImage()
      return peek(keepLightboxView) ? previous : fit
    }),
  )
  const panStart = atom<{ x: number; y: number } | null>(
    null,
    `${name}.panStart`,
  )
  const playing = reatomBoolean(false, `${name}.playing`)
  const fullscreen = atom(false, `${name}.fullscreen`)
  const controlsVisible = atom(true, `${name}._controlsVisible`)
  const lastActivity = atom(Date.now(), `${name}._lastActivity`)

  // A burst of pointer events needs only one outstanding wakeup.
  effect(async () => {
    if (!controlsVisible() || panStart()) return
    while (true) {
      const remaining = peek(lastActivity) + controlsFadeDelay - Date.now()
      if (remaining <= 0) break
      await wrap(sleep(remaining))
    }
    controlsVisible.set(false)
  }, `${name}._hideControls`)

  return { view, panStart, playing, fullscreen, controlsVisible, lastActivity }
}, 'lightbox.session').extend(withAbort())

export const lightboxZoom = computed(
  () => lightboxSession()?.view().zoom ?? 1,
  'lightbox.zoom',
)

export const lightboxControlsVisible = computed(
  () => editorOpen() || (lightboxSession()?.controlsVisible() ?? true),
  'lightbox.controlsVisible',
)

export const lightboxImageFrameSize = computed(() => {
  const model = lightboxImage()
  const width = model?.media.width() ?? 0
  const height = model?.media.height() ?? 0

  if (width <= 0 || height <= 0) {
    return { width: '100cqw', height: '100cqh' }
  }

  const ratio = width / height
  return {
    width: `min(100cqw, calc(100cqh * ${ratio}))`,
    height: `min(100cqh, calc(100cqw / ${ratio}))`,
  }
}, 'lightbox.imageFrameSize')

export const lightboxImageTransform = computed(() => {
  const { zoom, x, y } = lightboxSession()?.view() ?? fit
  return zoom === 1 && x === 0 && y === 0
    ? 'none'
    : `translate(${x}px, ${y}px) scale(${zoom})`
}, 'lightbox._imageTransform')

export const lightboxImageCursor = computed(() => {
  if (lightboxSession()?.panStart()) return 'grabbing'
  if (!lightboxControlsVisible()) return 'none'
  return lightboxZoom() > 1 ? 'grab' : 'default'
}, 'lightbox.imageCursor')

export const lightboxFullscreenButtonLabel = computed(
  () =>
    lightboxSession()?.fullscreen() ? 'Exit fullscreen' : 'Enter fullscreen',
  'lightbox.fullscreenButtonLabel',
)

export const lightboxDetailsButtonLabel = computed(() => {
  const image = lightboxImage()
  const actionLabel = imageInfoPanelOpen() ? 'Hide' : 'Show'
  return image
    ? `${actionLabel} details for ${image.source.name}`
    : 'Image details'
}, 'lightbox.detailsButtonLabel')

export const lightboxDialogLabel = computed(() => {
  const image = lightboxImage()
  return image ? `Image preview: ${image.source.name}` : 'Image preview'
}, 'lightbox.dialogLabel')

export const lightboxFavoriteButtonLabel = computed(() => {
  const image = lightboxImage()
  if (!image) return 'Favorite'
  return image.favorite()
    ? `Remove ${image.source.name} from favorites`
    : `Add ${image.source.name} to favorites`
}, 'lightbox.favoriteButtonLabel')

export const lightboxDisplayOrientationStyle = computed(() => {
  const model = lightboxImage()
  if (!model) return undefined

  return resolveImageOrientationStyle(
    // Orientation is available in the preview header; full EXIF may still load.
    model.media.thumbnailMeta.data()?.exif,
    ignoreExifOrientation(),
    // This style belongs to the thumbnail, not another concurrently loaded stage.
    model.media.thumbnail.data()?.orientationBaked,
  )
}, 'lightbox.displayOrientationStyle')

export const lightboxShowControlsFromPointer = action(() => {
  const session = lightboxSession()
  if (!session) return
  session.lastActivity.set(Date.now())
  session.controlsVisible.set(true)
}, 'lightbox._showControls')

export const startLightboxPan = action((clientX: number, clientY: number) => {
  lightboxShowControlsFromPointer()
  const session = lightboxSession()
  if (!session) return
  const { x, y, zoom } = session.view()
  if (zoom > 1) session.panStart.set({ x: clientX - x, y: clientY - y })
}, 'lightbox.panStart')

export const moveLightboxPan = action((clientX: number, clientY: number) => {
  const session = lightboxSession()
  const start = session?.panStart()
  if (!session || !start) return
  session.view.set({
    zoom: session.view().zoom,
    x: clientX - start.x,
    y: clientY - start.y,
  })
}, 'lightbox._panMove')

export const endLightboxPan = action(() => {
  lightboxSession()?.panStart.set(null)
  lightboxShowControlsFromPointer()
}, 'lightbox.panEnd')
