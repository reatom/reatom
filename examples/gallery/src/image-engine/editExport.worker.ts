/// <reference lib="webworker" />

import { longEdge } from './decodePolicy'
import type { EditExportRequest, EditExportResponse } from './editExport.types'
import { createEditRenderer } from './editRenderer'
import { resolveDisplayDimensions } from './orientation'
import { decodeOrientedBitmap } from './resizeBitmap'

async function exportEdited(request: EditExportRequest) {
  const { blob, meta, ignoreExifOrientation, edits, type, maxLongEdge } =
    request
  let target
  if (meta && maxLongEdge) {
    const size = resolveDisplayDimensions(
      meta.width,
      meta.height,
      meta.exif,
      ignoreExifOrientation,
    )
    const scale = maxLongEdge / longEdge(size)
    if (scale < 1)
      target = {
        width: Math.max(1, Math.round(size.width * scale)),
        height: Math.max(1, Math.round(size.height * scale)),
      }
  }
  const { bitmap } = await decodeOrientedBitmap(blob, meta, {
    ignoreExifOrientation,
    target,
  })
  const renderer = createEditRenderer()
  renderer.load(bitmap)
  const canvas = renderer.draw(edits, { opaque: type === 'image/jpeg' })
  return canvas.convertToBlob({ type, quality: 0.95 })
}

globalThis.addEventListener(
  'message',
  async (event: MessageEvent<EditExportRequest>) => {
    let response: EditExportResponse
    try {
      response = { blob: await exportEdited(event.data) }
    } catch (error) {
      response = { error: error instanceof Error ? error.message : `${error}` }
    }
    globalThis.postMessage(response)
  },
)
