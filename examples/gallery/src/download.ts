import { isAbort, wrap } from '@reatom/core'

import { exportEditedImage } from './editExport'
import { isRawImageFormat } from './image-engine/types'
import type { GalleryImageModel } from './models/contracts'
import { resolveRawExportBlob } from './rawExport'

const OBJECT_URL_REVOKE_DELAY_MS = 10_000

function triggerBlobDownload(url: string, filename: string) {
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
}

function fileStem(filename: string): string {
  const dotIndex = filename.lastIndexOf('.')
  return dotIndex > 0 ? filename.slice(0, dotIndex) : filename
}

async function prepareDownload(
  image: GalleryImageModel,
): Promise<{ blob: Blob; filename: string }> {
  const edits = image.edits()
  if (edits) {
    const blob = await wrap(exportEditedImage(image, edits))
    // A browser without a WebP encoder answers with a PNG.
    const extension = blob.type.replace('image/', '').replace('jpeg', 'jpg')
    return {
      blob,
      filename: `${fileStem(image.source.name)}-edited.${extension}`,
    }
  }

  const [fileBlob, meta] = await wrap(
    Promise.all([image.media.file(), image.media.meta()]),
  )

  if (meta && isRawImageFormat(meta.format)) {
    const rawExportBlob = await wrap(
      resolveRawExportBlob(image, fileBlob, { ...meta, format: meta.format }),
    )
    if (rawExportBlob) {
      return {
        blob: rawExportBlob,
        filename: `${fileStem(image.source.name)}.jpg`,
      }
    }
  }

  return { blob: fileBlob, filename: image.source.name }
}

export async function downloadPreparedGalleryImage(image: GalleryImageModel) {
  try {
    const { blob, filename } = await wrap(prepareDownload(image))
    const url = URL.createObjectURL(blob)
    triggerBlobDownload(url, filename)
    setTimeout(() => URL.revokeObjectURL(url), OBJECT_URL_REVOKE_DELAY_MS)
  } catch (error: unknown) {
    if (isAbort(error)) return
    throw error
  }
}
