import {
  atom,
  computed,
  effect,
  peek,
  sleep,
  withAbort,
  withConnectHook,
  wrap,
} from '@reatom/core'

import {
  longEdge,
  resolveDecodeTarget,
  shouldUpgradeDecodeTarget,
} from '../image-engine/decodePolicy'
import { resolveDisplayDimensions } from '../image-engine/orientation'
import type { ExifData } from '../image-engine/types'
import { lightboxPictureSize } from './lightboxPicture'
import { lightboxSession, lightboxZoom } from './lightboxSession'
import { lightboxImage } from './lightboxState'
import { devicePixelRatio, panelLongEdge, viewportSize } from './viewport'

const LIGHTBOX_HORIZONTAL_CHROME = 160
const LIGHTBOX_VERTICAL_CHROME = 180
const DISPLAY_TARGET_DEBOUNCE_MS = 200

function computeLightboxFrameSize(
  imageWidth: number,
  imageHeight: number,
  viewportWidth: number,
  viewportHeight: number,
): { width: number; height: number } {
  const ratio = imageWidth / imageHeight
  let frameWidth = viewportWidth
  let frameHeight = frameWidth / ratio

  if (frameHeight > viewportHeight) {
    frameHeight = viewportHeight
    frameWidth = frameHeight * ratio
  }

  return {
    width: Math.max(1, frameWidth),
    height: Math.max(1, frameHeight),
  }
}

export function computeDisplayTarget(
  imageWidth: number,
  imageHeight: number,
  zoom: number,
): { width: number; height: number; zoom: number } | null {
  if (imageWidth <= 0 || imageHeight <= 0) return null

  const { width: viewportWidth, height: viewportHeight } = viewportSize()
  const availableWidth = Math.max(1, viewportWidth - LIGHTBOX_HORIZONTAL_CHROME)
  const availableHeight = Math.max(1, viewportHeight - LIGHTBOX_VERTICAL_CHROME)
  const frame = computeLightboxFrameSize(
    imageWidth,
    imageHeight,
    availableWidth,
    availableHeight,
  )
  const pixelRatio = devicePixelRatio()
  const normalizedZoom = Math.max(1, zoom)

  return {
    width: Math.ceil(frame.width * pixelRatio * normalizedZoom),
    height: Math.ceil(frame.height * pixelRatio * normalizedZoom),
    zoom: normalizedZoom,
  }
}

export function resolveOrientedMetaDimensions(
  width: number,
  height: number,
  exif: ExifData | undefined,
  ignoreExifOrientation = false,
): { width: number; height: number } {
  return resolveDisplayDimensions(width, height, exif, ignoreExifOrientation)
}

export function resolveSizedDecodeTarget(
  originalWidth: number,
  originalHeight: number,
  slot: { width: number; height: number },
  zoom: number,
  preloadCount: number,
) {
  const original = { width: originalWidth, height: originalHeight }
  return resolveDecodeTarget(original, slot, {
    slotKind: 'lightbox',
    objectFit: 'contain',
    panelLongEdge: panelLongEdge(),
    preloadCount,
    zoom,
  })
}

export function shouldUpgradeSizedImage(
  currentLongEdge: number,
  nextTarget: ReturnType<typeof resolveDecodeTarget>,
): boolean {
  if (nextTarget === 'original') return true
  return shouldUpgradeDecodeTarget(currentLongEdge, longEdge(nextTarget))
}

// Each image starts at its own fit size. Debounce only subsequent changes
// while a decoder is actually subscribed to this target.
const imageTarget = computed(() => {
  if (!lightboxSession()) return null
  const image = lightboxImage()!
  const name = `lightbox#${image.source.relativePath}.displayTarget`
  const immediate = computed(
    () =>
      computeDisplayTarget(
        lightboxPictureSize().width,
        lightboxPictureSize().height,
        lightboxZoom(),
      ),
    `${name}._immediate`,
  )
  const settled = atom<ReturnType<typeof computeDisplayTarget>>(
    null,
    name,
  ).extend(
    withConnectHook((target) => {
      effect(async () => {
        const next = immediate()
        if (peek(target) && next) await wrap(sleep(DISPLAY_TARGET_DEBOUNCE_MS))
        target.set(next)
      }, `${name}._debounce`)
      return () => target.set(null)
    }),
  )
  return { immediate, settled }
}, 'lightbox.imageTarget').extend(withAbort())

export const lightboxDisplayTarget = computed(() => {
  const target = imageTarget()
  return target ? (target.settled() ?? target.immediate()) : null
}, 'lightbox.displayTarget')
