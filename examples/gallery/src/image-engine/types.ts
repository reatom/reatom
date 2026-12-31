import type { Edits } from './edits'

export const RAW_IMAGE_FORMATS = [
  '3fr',
  'ari',
  'arw',
  'bay',
  'cap',
  'cr2',
  'cr3',
  'crw',
  'dcr',
  'dcs',
  'dng',
  'drf',
  'eip',
  'erf',
  'fff',
  'gpr',
  'iiq',
  'k25',
  'kdc',
  'mdc',
  'mef',
  'mos',
  'mrw',
  'nef',
  'nrw',
  'orf',
  'ori',
  'pef',
  'ptx',
  'pxn',
  'raf',
  'raw',
  'rw2',
  'rwl',
  'rwz',
  'sr2',
  'srf',
  'srw',
  'x3f',
] as const

export type RawImageFormat = (typeof RAW_IMAGE_FORMATS)[number]

export type ImageFormat =
  | 'jpeg'
  | 'png'
  | 'gif'
  | 'webp'
  | 'bmp'
  | 'svg'
  | 'avif'
  | 'heic'
  | 'heif'
  | RawImageFormat
  | 'unknown'

const rawFormats = new Set<string>(RAW_IMAGE_FORMATS)

export function isRawImageFormat(
  format: string | null | undefined,
): format is RawImageFormat {
  return !!format && rawFormats.has(format)
}

export type ExifData = Record<string, string>

export type EmbeddedPreview = {
  /** JPEG thumbnail orientation stored outside the thumbnail in IFD1. */
  orientation?: number
  blob: Blob
  width?: number
  height?: number
}

export type ImageMeta = {
  width: number
  height: number
  format: ImageFormat
  isProgressive: boolean
  hasExifThumbnail: boolean
  /** Declared by the primary JPEG XMP packet. */
  hasGainMap?: boolean
  exif?: ExifData
  embeddedPreview?: EmbeddedPreview
}

export type ThumbnailOptions = {
  maxSize?: number
  quality?: number
  signal?: AbortSignal
  edits?: Edits | null
  /**
   * Receives an undersized embedded preview before the full decode finishes.
   * The receiver owns the preview URL and must revoke it when no longer used.
   */
  onPreview?: (preview: ThumbnailResult) => void
}

export type ThumbnailSource = 'exif' | 'generated'

export type ThumbnailResult = {
  url: string
  width: number
  height: number
  source: ThumbnailSource
  orientationBaked?: boolean
}

export const HEADER_READ_BYTES = 32768
export const EXIF_READ_BYTES = 512_000

export function resolveExifReadBytes(fileSize: number): number {
  return Math.min(fileSize, EXIF_READ_BYTES)
}
export const DEFAULT_MAX_SIZE = 300
export const DEFAULT_QUALITY = 0.75
