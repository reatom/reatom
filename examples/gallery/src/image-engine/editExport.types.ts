import type { Edits } from './edits'
import type { ImageMeta } from './types'

export type EditExportRequest = {
  blob: Blob
  meta: ImageMeta | null
  ignoreExifOrientation: boolean
  edits: Edits
  type: 'image/jpeg' | 'image/png' | 'image/webp'
  maxLongEdge?: number
}

export type EditExportResponse = { blob: Blob } | { error: string }
