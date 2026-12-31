import {
  createEditRenderer,
  type EditRenderer,
  supportsEditing,
} from './editRenderer'
import type { Edits } from './edits'
import { extractExifPreview } from './formats/jpeg'
import { extractRawPreview } from './formats/raw'
import { parseImageMeta, parseImagePreviewMeta } from './header'
import {
  applyOrientationToImageBitmap,
  getOrientationFromExif,
  orientationNeedsTransform,
  orientationSwapsAxes,
  parseOrientationTagValue,
  resolveDisplayDimensions,
} from './orientation'
import type { OrientedBitmap } from './resizeBitmap'
import { decodeOrientedBitmap } from './resizeBitmap'
import { createTaskLimit } from './taskLimit'
import type {
  EmbeddedPreview,
  ImageFormat,
  ImageMeta,
  ThumbnailOptions,
  ThumbnailResult,
} from './types'
import { DEFAULT_MAX_SIZE, DEFAULT_QUALITY } from './types'
import { isRawImageFormat } from './types'

export type ThumbnailOrientationOptions = {
  ignoreExifOrientation?: boolean
}

function createThumbnailAbortError(signal: AbortSignal): Error {
  if (signal.reason instanceof Error) return signal.reason

  const error = new Error(String(signal.reason ?? 'thumbnail request aborted'))
  error.name = 'AbortError'
  return error
}

function throwIfThumbnailAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw createThumbnailAbortError(signal)
}

function isThumbnailAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}

/**
 * Full decodes are CPU-bound, so running more of them than there are cores only
 * delays every result without finishing the batch sooner. Cheap thumbnail paths
 * (embedded previews) stay limited by the caller's queue only.
 */
const limitFullImageDecodes = createTaskLimit(
  globalThis.navigator?.hardwareConcurrency ?? 4,
)

const ALPHA_CAPABLE_FORMATS: ReadonlySet<ImageFormat> = new Set([
  'png',
  'gif',
  'webp',
  'bmp',
  'svg',
  'avif',
])

// Thumbnails share one GPU context, because browsers allow only a few.
let editRenderer: EditRenderer | undefined

function applyEdits(bitmap: ImageBitmap, edits: Edits): ImageBitmap {
  if (!supportsEditing()) return bitmap
  if (!editRenderer || editRenderer.isLost())
    editRenderer = createEditRenderer()
  editRenderer.load(bitmap)
  return editRenderer.draw(edits).transferToImageBitmap()
}

async function bitmapToThumbnailResult(
  bitmap: ImageBitmap,
  maxSize: number,
  quality: number,
  source: ThumbnailResult['source'],
  orientationBaked = false,
  signal?: AbortSignal,
  preserveAlpha = false,
  edits?: Edits | null,
): Promise<ThumbnailResult> {
  if (signal?.aborted) {
    bitmap.close()
    throw createThumbnailAbortError(signal)
  }
  if (edits) bitmap = applyEdits(bitmap, edits)

  const { width: origWidth, height: origHeight } = bitmap

  const scale = Math.min(maxSize / origWidth, maxSize / origHeight, 1)
  const width = Math.max(1, Math.round(origWidth * scale))
  const height = Math.max(1, Math.round(origHeight * scale))

  const canvas = new OffscreenCanvas(width, height)
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    bitmap.close()
    throw new Error('Failed to get 2D canvas context')
  }
  try {
    if (!preserveAlpha) {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, width, height)
    }
    ctx.drawImage(bitmap, 0, 0, width, height)
  } finally {
    bitmap.close()
  }

  throwIfThumbnailAborted(signal)

  const blobType = preserveAlpha ? 'image/webp' : 'image/jpeg'
  const blob = await canvas.convertToBlob({ type: blobType, quality })
  throwIfThumbnailAborted(signal)
  const url = URL.createObjectURL(blob)

  return { url, width, height, source, orientationBaked }
}

async function generateThumbnailFromBlob(
  source: Blob,
  maxSize: number,
  quality: number,
  meta: ImageMeta | null,
  ignoreExifOrientation: boolean,
  signal?: AbortSignal,
  edits?: Edits | null,
): Promise<ThumbnailResult> {
  throwIfThumbnailAborted(signal)

  let target: { width: number; height: number } | undefined
  if (meta) {
    const outputSize = resolveDisplayDimensions(
      meta.width,
      meta.height,
      meta.exif,
      ignoreExifOrientation,
    )
    if (outputSize.width > maxSize || outputSize.height > maxSize) {
      const scale = Math.min(
        maxSize / outputSize.width,
        maxSize / outputSize.height,
      )
      target = {
        width: Math.max(1, Math.round(outputSize.width * scale)),
        height: Math.max(1, Math.round(outputSize.height * scale)),
      }
    }
  }

  let decoded: OrientedBitmap
  try {
    decoded = await limitFullImageDecodes(
      () =>
        decodeOrientedBitmap(source, meta, {
          ignoreExifOrientation,
          target,
          signal,
        }),
      signal,
    )
  } catch (err) {
    if (isThumbnailAbortError(err)) throw err
    if (signal?.aborted) throw createThumbnailAbortError(signal)
    throw new Error(
      `Failed to decode image: ${err instanceof Error ? err.message : String(err)}`,
    )
  }
  const { bitmap, orientationBaked } = decoded
  if (signal?.aborted) {
    bitmap.close()
    throw createThumbnailAbortError(signal)
  }

  const preserveAlpha = meta !== null && ALPHA_CAPABLE_FORMATS.has(meta.format)

  return bitmapToThumbnailResult(
    bitmap,
    maxSize,
    quality,
    'generated',
    orientationBaked,
    signal,
    preserveAlpha,
    edits,
  )
}

async function tryEmbeddedJpegPreviewPath(
  preview: EmbeddedPreview | null,
  maxSize: number,
  quality: number,
  meta: ImageMeta | null,
  ignoreExifOrientation: boolean,
  signal?: AbortSignal,
  onPreview?: ThumbnailOptions['onPreview'],
  edits?: Edits | null,
): Promise<ThumbnailResult | null> {
  if (!preview || !meta) return null

  let result: ThumbnailResult
  let enoughSize: boolean
  try {
    throwIfThumbnailAborted(signal)
    // Only the inner JPEG's own EXIF can have been applied by the browser.
    const inner = await parseImagePreviewMeta(preview.blob, { signal })
    throwIfThumbnailAborted(signal)
    const decoded = await decodeOrientedBitmap(preview.blob, inner, {
      ignoreExifOrientation,
      signal,
    })
    let { bitmap, orientationBaked } = decoded
    if (signal?.aborted) {
      bitmap.close()
      throw createThumbnailAbortError(signal)
    }
    const { width, height } = bitmap

    enoughSize = width >= maxSize || height >= maxSize

    if (!enoughSize && !onPreview) {
      bitmap.close()
      return null
    }

    const parent = getOrientationFromExif(meta.exif)
    const own = getOrientationFromExif(inner?.exif)
    const ifd1 = parseOrientationTagValue(preview.orientation?.toString())
    // An untagged thumbnail may already have the parent's display aspect.
    // Avoid guessing for square images or a differently cropped preview.
    const upright =
      orientationSwapsAxes(parent) &&
      (width - height) * (meta.width - meta.height) < 0 &&
      Math.abs(width - (height * meta.height) / meta.width) <= 1
    let orientation = parent
    if (own.state === 'valid') orientation = own
    else if (ifd1.state === 'valid') orientation = ifd1
    else if (upright) orientation = parseOrientationTagValue('1')

    if (ignoreExifOrientation && orientation.value !== parent.value) {
      // A differently oriented preview cannot stand in for the stored pixels.
      bitmap.close()
      return null
    }
    if (
      !ignoreExifOrientation &&
      own.state !== 'valid' &&
      orientationNeedsTransform(orientation)
    ) {
      bitmap = await applyOrientationToImageBitmap(bitmap, orientation)
      if (signal?.aborted) {
        bitmap.close()
        throw createThumbnailAbortError(signal)
      }
      orientationBaked = true
    }

    result = await bitmapToThumbnailResult(
      bitmap,
      maxSize,
      quality,
      'exif',
      orientationBaked,
      signal,
      false,
      edits,
    )
  } catch (error) {
    if (isThumbnailAbortError(error)) throw error
    return null
  }
  if (enoughSize) return result

  // The callback owns the cheap preview while the larger decode continues.
  try {
    onPreview!(result)
  } catch (error) {
    revokeThumbnail(result)
    throw error
  }
  return null
}

async function tryExifPath(
  source: Blob,
  maxSize: number,
  quality: number,
  meta: ImageMeta | null,
  ignoreExifOrientation: boolean,
  signal?: AbortSignal,
  onPreview?: ThumbnailOptions['onPreview'],
  edits?: Edits | null,
): Promise<ThumbnailResult | null> {
  throwIfThumbnailAborted(signal)
  const preview =
    meta?.embeddedPreview ??
    (meta?.hasExifThumbnail ? await extractExifPreview(source) : null)
  throwIfThumbnailAborted(signal)
  return tryEmbeddedJpegPreviewPath(
    preview,
    maxSize,
    quality,
    meta,
    ignoreExifOrientation,
    signal,
    onPreview,
    edits,
  )
}

async function tryRawPreviewPath(
  source: Blob,
  maxSize: number,
  quality: number,
  meta: ImageMeta | null,
  ignoreExifOrientation: boolean,
  signal?: AbortSignal,
  edits?: Edits | null,
): Promise<ThumbnailResult | null> {
  const rawFormat = isRawImageFormat(meta?.format) ? meta.format : undefined
  throwIfThumbnailAborted(signal)
  const rawPreviewBlob =
    meta?.embeddedPreview?.blob ??
    (await extractRawPreview(source, rawFormat, {
      minLongEdge: maxSize,
      signal,
    }))
  throwIfThumbnailAborted(signal)
  if (!rawPreviewBlob) return null
  const previewMeta = await parseImagePreviewMeta(rawPreviewBlob)
  throwIfThumbnailAborted(signal)
  const { bitmap, orientationBaked } = await decodeOrientedBitmap(
    rawPreviewBlob,
    previewMeta,
    {
      ignoreExifOrientation,
      signal,
    },
  )
  return bitmapToThumbnailResult(
    bitmap,
    maxSize,
    quality,
    'exif',
    orientationBaked,
    signal,
    false,
    edits,
  )
}

function isRawFormat(meta: ImageMeta | null): boolean {
  return isRawImageFormat(meta?.format)
}

export async function loadThumbnail(
  source: Blob,
  options?: ThumbnailOptions,
): Promise<ThumbnailResult> {
  throwIfThumbnailAborted(options?.signal)
  const meta = await parseImageMeta(source, { signal: options?.signal })
  throwIfThumbnailAborted(options?.signal)
  return loadThumbnailWithMeta(source, meta, options)
}

export async function loadThumbnailWithMeta(
  source: Blob,
  meta: ImageMeta | null,
  options?: ThumbnailOptions & ThumbnailOrientationOptions,
): Promise<ThumbnailResult> {
  const maxSize = options?.maxSize ?? DEFAULT_MAX_SIZE
  const quality = options?.quality ?? DEFAULT_QUALITY
  const ignoreExifOrientation = options?.ignoreExifOrientation ?? false
  const { signal, edits } = options ?? {}

  throwIfThumbnailAborted(signal)

  if (meta?.format === 'jpeg') {
    const exifResult = await tryExifPath(
      source,
      maxSize,
      quality,
      meta,
      ignoreExifOrientation,
      signal,
      options?.onPreview,
      edits,
    )
    if (exifResult) return exifResult
  }

  if (isRawFormat(meta)) {
    const rawPreviewResult = await tryRawPreviewPath(
      source,
      maxSize,
      quality,
      meta,
      ignoreExifOrientation,
      signal,
      edits,
    )
    if (rawPreviewResult) return rawPreviewResult
    throw new Error('No embedded preview found in RAW file')
  }

  return generateThumbnailFromBlob(
    source,
    maxSize,
    quality,
    meta,
    ignoreExifOrientation,
    signal,
    edits,
  )
}

export function revokeThumbnail(result: ThumbnailResult): void {
  URL.revokeObjectURL(result.url)
}
