import { wrap } from '@reatom/core'

import { parseImagePreviewMeta } from './image-engine'
import type {
  EditExportRequest,
  EditExportResponse,
} from './image-engine/editExport.types'
import EditExportWorker from './image-engine/editExport.worker?worker'
import { canEditFile } from './image-engine/still'
import { type ImageMeta, isRawImageFormat } from './image-engine/types'
import type { GalleryImageModel } from './models/contracts'
import { ignoreExifOrientation } from './models/preferences'
import { resolveRawExportBlob } from './rawExport'

/** The picture that edits start from, the same for the screen and for a file. */
export async function readEditSource(
  image: GalleryImageModel,
  options?: { allowPreviewFallback?: boolean },
): Promise<{ blob: Blob; meta: ImageMeta | null }> {
  const [blob, meta] = await wrap(
    Promise.all([image.media.file(), image.media.meta()]),
  )
  if (!meta || !isRawImageFormat(meta.format)) return { blob, meta }

  const raw = await wrap(
    resolveRawExportBlob(
      image,
      blob,
      { ...meta, format: meta.format },
      options,
    ),
  )
  if (!raw) throw new Error('No picture found in this RAW file')
  return { blob: raw, meta: await wrap(parseImagePreviewMeta(raw)) }
}

function exportType(meta: ImageMeta | null): EditExportRequest['type'] {
  if (meta?.format === 'png') return 'image/png'
  if (meta?.format === 'webp' || meta?.format === 'avif') return 'image/webp'
  return 'image/jpeg'
}

/**
 * Renders the original file with its edits, or gives null if there is nothing
 * to apply. Aborting stops the worker.
 */
export async function exportEditedImage(
  image: GalleryImageModel,
  options: { type?: EditExportRequest['type']; maxLongEdge?: number } = {},
): Promise<Blob | null> {
  // A change during the export belongs to the next one.
  const edits = image.edits()
  if (!edits) return null
  const ignoreOrientation = ignoreExifOrientation()
  const [file, meta] = await wrap(
    Promise.all([image.media.file(), image.media.meta()]),
  )
  if (!(await wrap(canEditFile(file, meta)))) return null

  const source = await wrap(
    readEditSource(image, { allowPreviewFallback: false }),
  )
  const request: EditExportRequest = {
    ...source,
    edits,
    ignoreExifOrientation: ignoreOrientation,
    type: options.type ?? exportType(source.meta),
    maxLongEdge: options.maxLongEdge,
  }
  const worker = new EditExportWorker()
  try {
    const response = await wrap(
      new Promise<EditExportResponse>((resolve, reject) => {
        worker.onmessage = ({ data }) => resolve(data)
        worker.onerror = ({ message }) => reject(new Error(message))
        worker.postMessage(request)
      }),
    )
    if ('error' in response) throw new Error(response.error)
    return response.blob
  } finally {
    worker.terminate()
  }
}
