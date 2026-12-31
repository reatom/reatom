import { isAbort, wrap } from '@reatom/core'

import { exportEditedImage } from './editExport'
import { isRawImageFormat } from './image-engine/types'
import type { GalleryImageModel } from './models/contracts'
import { resolveRawExportBlob } from './rawExport'
import { imageExtension, imageMimeType } from './types'

const JPEG_MIME = 'image/jpeg'
const PNG_MIME = 'image/png'
const JPEG_QUALITY = 0.95

async function rasterizeBlob(
  blob: Blob,
  type: typeof JPEG_MIME | typeof PNG_MIME,
  maxLongEdge?: number,
): Promise<Blob> {
  const bitmap = await wrap(createImageBitmap(blob))
  try {
    const scale = maxLongEdge
      ? Math.min(1, maxLongEdge / Math.max(bitmap.width, bitmap.height))
      : 1
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = new OffscreenCanvas(width, height)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Failed to get 2D canvas context')
    if (type === JPEG_MIME) {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, width, height)
    }
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, width, height)
    return await wrap(
      canvas.convertToBlob(
        type === JPEG_MIME ? { type, quality: JPEG_QUALITY } : { type },
      ),
    )
  } finally {
    bitmap.close()
  }
}

async function convertedImage(
  image: GalleryImageModel,
  file: Promise<Blob>,
  type: typeof JPEG_MIME | typeof PNG_MIME,
  maxLongEdge?: number,
) {
  let source = await wrap(file)
  const extension = imageExtension(image.source.name)
  const details = image.media.details()
  const meta = isRawImageFormat(extension)
    ? await wrap(details.meta())
    : details.meta.data()
  const format = meta?.format ?? extension
  if (isRawImageFormat(format)) {
    const jpeg = await wrap(
      resolveRawExportBlob(
        image,
        source,
        { ...meta, format },
        {
          allowPreviewFallback: maxLongEdge !== undefined,
        },
      ),
    )
    if (!jpeg) throw new Error('No RAW image available for copy')
    if (!maxLongEdge && type === JPEG_MIME) return jpeg
    source = jpeg
  }
  return wrap(rasterizeBlob(source, type, maxLongEdge))
}

function originalMime(image: GalleryImageModel) {
  const extension = imageExtension(image.source.name)
  const reported = image.media.fileInfo()?.type
  return reported?.startsWith('image/') && reported !== 'image/jpg'
    ? reported
    : imageMimeType(extension)
}

function convertedMime(mime: string) {
  const canUseJpeg = globalThis.ClipboardItem?.supports?.(JPEG_MIME)
  const preserveAlpha =
    mime === PNG_MIME &&
    globalThis.ClipboardItem?.supports?.(PNG_MIME) !== false
  return canUseJpeg && !preserveAlpha ? JPEG_MIME : PNG_MIME
}

export function estimateCopyBytes(
  image: GalleryImageModel,
  maxLongEdge?: number,
  size?: { width: number; height: number },
) {
  const mime = originalMime(image)
  if (
    !maxLongEdge &&
    !image.edits() &&
    (mime === JPEG_MIME ||
      mime === PNG_MIME ||
      globalThis.ClipboardItem?.supports?.(mime))
  ) {
    return image.media.fileInfo()?.size
  }
  const width = size?.width ?? image.media.width()
  const height = size?.height ?? image.media.height()
  if (!width || !height) return undefined
  const scale = maxLongEdge
    ? Math.min(1, maxLongEdge / Math.max(width, height))
    : 1
  // Rough photo compression ratios. Avoid decoding and encoding every option on hover.
  const bytesPerPixel = convertedMime(mime) === PNG_MIME ? 1.5 : 0.55
  return Math.round(
    Math.round(width * scale) * Math.round(height * scale) * bytesPerPixel,
  )
}

export function jpegCopyUnavailable(image: GalleryImageModel) {
  return (
    !image.edits() &&
    originalMime(image) === JPEG_MIME &&
    (typeof ClipboardItem === 'undefined' ||
      !navigator.clipboard?.write ||
      ClipboardItem.supports?.(JPEG_MIME) !== true)
  )
}

export async function copyImageToClipboard(
  image: GalleryImageModel,
  maxLongEdge?: number,
  film?: Blob,
) {
  const clipboard = navigator.clipboard
  if (!clipboard?.write || typeof ClipboardItem === 'undefined') {
    throw new Error('Clipboard API is not available')
  }

  // Pass promises so the first write starts within the click's user activation.
  // Some browsers reject the type before consuming its data promise.
  function write(type: string, data: Promise<Blob>) {
    void data.catch(() => {})
    return clipboard.write([new ClipboardItem({ [type]: data })])
  }

  if (film) {
    const type = convertedMime(film.type)
    const data =
      !maxLongEdge && type === film.type
        ? Promise.resolve(film)
        : rasterizeBlob(film, type, maxLongEdge)
    await wrap(write(type, data))
    return type === JPEG_MIME ? 'JPEG' : 'PNG'
  }
  const mime = originalMime(image)
  if (image.edits()) {
    const type = convertedMime(mime)
    const data = exportEditedImage(image, { type, maxLongEdge }).then(
      wrap((edited) => {
        if (edited) return edited
        // An animated replacement can still have an old recipe.
        if (!maxLongEdge && mime === JPEG_MIME && type !== JPEG_MIME)
          throw new Error(
            'This browser cannot copy JPEG. Download the original instead.',
          )
        const file = image.media.file()
        return !maxLongEdge && mime === type
          ? file
          : convertedImage(image, file, type, maxLongEdge)
      }),
    )
    await wrap(write(type, data))
    return type === JPEG_MIME ? 'JPEG' : 'PNG'
  }
  if (!maxLongEdge && jpegCopyUnavailable(image)) {
    throw new Error(
      'This browser cannot copy JPEG. Download the original instead.',
    )
  }
  const file = image.media.file()
  if (!maxLongEdge) {
    try {
      const original = file.then((blob) =>
        blob.type === mime ? blob : blob.slice(0, blob.size, mime),
      )
      await wrap(write(mime, original))
      return
    } catch (error) {
      if (mime === JPEG_MIME || isAbort(error)) throw error
      // A permission denial won't be fixed by rendering another format.
      if (
        error instanceof DOMException &&
        error.name === 'NotAllowedError' &&
        (mime === PNG_MIME || ClipboardItem.supports?.(mime) === true)
      )
        throw error
    }
  }

  const target = convertedMime(mime)
  if (ClipboardItem.supports?.(target) === false) {
    throw new Error('This browser cannot copy images to the clipboard')
  }
  await wrap(write(target, convertedImage(image, file, target, maxLongEdge)))
  return target === JPEG_MIME ? 'JPEG' : 'PNG'
}
