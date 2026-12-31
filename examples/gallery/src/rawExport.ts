import { throwAbort, wrap } from '@reatom/core'

import { extractRawPreviewData } from './image-engine/formats/raw'
import type { ImageMeta, RawImageFormat } from './image-engine/types'
import type { GalleryImageModel } from './models/contracts'
import { developRawFullSize } from './models/preferences'

async function largestRawPreviewBlob(
  fileBlob: Blob,
  meta: Pick<ImageMeta, 'embeddedPreview'> & { format: RawImageFormat },
): Promise<Blob | null> {
  const cachedPreview = meta.embeddedPreview
  const extractedPreview = await wrap(
    extractRawPreviewData(fileBlob, meta.format),
  )

  if (cachedPreview?.blob && extractedPreview) {
    const cachedArea =
      cachedPreview.width !== undefined && cachedPreview.height !== undefined
        ? cachedPreview.width * cachedPreview.height
        : 0
    const extractedArea = extractedPreview.width * extractedPreview.height

    if (extractedArea > cachedArea) return extractedPreview.blob
    return cachedPreview.blob
  }

  if (cachedPreview?.blob) return cachedPreview.blob
  return extractedPreview?.blob ?? null
}

export async function resolveRawExportBlob(
  image: GalleryImageModel,
  fileBlob: Blob,
  meta: Pick<ImageMeta, 'embeddedPreview'> & { format: RawImageFormat },
  { allowPreviewFallback = true } = {},
): Promise<Blob | null> {
  if (developRawFullSize()) {
    const viewer = image.media.viewer()
    if (!viewer) throwAbort('inactive image')
    const developed = await wrap(viewer.rawDevelopedFullSize())
    if (developed) return developed.blob
    if (!allowPreviewFallback) {
      throw new Error('Full-resolution RAW development is unavailable')
    }
  }

  return await wrap(largestRawPreviewBlob(fileBlob, meta))
}
