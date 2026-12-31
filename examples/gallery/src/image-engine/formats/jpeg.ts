import { resolveExifReadBytes } from '../types'
import { findApp1ExifTiffBase } from './exif'
import { readJpegMarker } from './jpegMarker'

type JpegMeta = {
  hasGainMap?: boolean
  width: number
  height: number
  isProgressive: boolean
}

const SOF_BASELINE = 0xc0
const SOF_PROGRESSIVE = 0xc2
const SOF_EXTENDED_SEQUENTIAL = 0xc1
const SOF_DIFFERENTIAL_SEQUENTIAL = 0xc5
const SOF_DIFFERENTIAL_PROGRESSIVE = 0xc6
const SOF_LOSSLESS = 0xc3
const SOF_DIFFERENTIAL_LOSSLESS = 0xc7
const SOF_ARITHMETIC_SEQUENTIAL = 0xc9
const SOF_ARITHMETIC_PROGRESSIVE = 0xca
const SOF_ARITHMETIC_LOSSLESS = 0xcb
const SOF_ARITHMETIC_DIFFERENTIAL_SEQUENTIAL = 0xcd
const SOF_ARITHMETIC_DIFFERENTIAL_PROGRESSIVE = 0xce
const SOF_ARITHMETIC_DIFFERENTIAL_LOSSLESS = 0xcf

const PROGRESSIVE_SOF_MARKERS = new Set([
  SOF_PROGRESSIVE,
  SOF_DIFFERENTIAL_PROGRESSIVE,
  SOF_ARITHMETIC_PROGRESSIVE,
  SOF_ARITHMETIC_DIFFERENTIAL_PROGRESSIVE,
])

const ALL_SOF_MARKERS = new Set([
  SOF_BASELINE,
  SOF_EXTENDED_SEQUENTIAL,
  SOF_PROGRESSIVE,
  SOF_LOSSLESS,
  SOF_DIFFERENTIAL_SEQUENTIAL,
  SOF_DIFFERENTIAL_PROGRESSIVE,
  SOF_DIFFERENTIAL_LOSSLESS,
  SOF_ARITHMETIC_SEQUENTIAL,
  SOF_ARITHMETIC_PROGRESSIVE,
  SOF_ARITHMETIC_LOSSLESS,
  SOF_ARITHMETIC_DIFFERENTIAL_SEQUENTIAL,
  SOF_ARITHMETIC_DIFFERENTIAL_PROGRESSIVE,
  SOF_ARITHMETIC_DIFFERENTIAL_LOSSLESS,
])

const BROWSER_DECODABLE_SOF_MARKERS = new Set([
  SOF_BASELINE,
  SOF_EXTENDED_SEQUENTIAL,
  SOF_PROGRESSIVE,
])

export type JpegFrame = {
  width: number
  height: number
  marker: number
}

function readFrame(
  view: DataView,
  offset: number,
  marker: number,
  size: number,
): JpegFrame | null {
  if (size < 10 || offset + 9 > view.byteLength) return null
  const height = view.getUint16(offset + 5)
  const width = view.getUint16(offset + 7)
  return width && height ? { height, width, marker } : null
}

export function parseJpegFrame(view: DataView): JpegFrame | null {
  if (view.byteLength < 2 || view.getUint16(0) !== 0xffd8) return null
  let offset = 2
  while (true) {
    const segment = readJpegMarker(view, offset)
    if (!segment) return null
    const { marker, size } = segment
    if (ALL_SOF_MARKERS.has(marker))
      return readFrame(view, offset, marker, size)
    offset += size
  }
}

export function isBrowserDecodableJpegFrame(frame: JpegFrame): boolean {
  return BROWSER_DECODABLE_SOF_MARKERS.has(frame.marker)
}

// Bound both CPU work and asynchronous reads, even for pathological JPEGs.
// A 64 KiB APP segment (e.g. Extended XMP) costs only a small marker probe.
const MAX_MARKERS = 4096
const MAX_PROBES = 512
const PROBE_SIZE = 256
const MAX_EXIF_CANDIDATES = 4

const XMP_SIGNATURE = new TextEncoder().encode('http://ns.adobe.com/xap/1.0/\0')
const XMP_PROBE_BYTES = 4 + XMP_SIGNATURE.length
const MAX_XMP_PACKETS = 2

// Android Ultra HDR identifies itself in the primary XMP packet. MPF alone
// also occurs in panoramas, stereo pictures and other ordinary SDR photos.
function declaresGainMap(packet: Uint8Array): boolean {
  const xmp = new TextDecoder().decode(packet)
  const namespace =
    /\sxmlns:([\w.-]+)\s*=\s*["']http:\/\/ns\.adobe\.com\/hdr-gain-map\/1\.0\/["']/.exec(
      xmp,
    )
  if (!namespace) return false
  for (const match of xmp.matchAll(/\s([\w.-]+):Version\s*=\s*["']1\.0["']/g)) {
    if (match[1] === namespace[1]) return true
  }
  return false
}

export async function readJpegHeader(
  source: Blob,
  header: DataView,
  signal?: AbortSignal,
) {
  signal?.throwIfAborted()
  let meta: JpegMeta | null = null
  let exifView: DataView | undefined
  let candidates = 0
  let packets = 0
  let hasGainMap = false
  let view = header
  let start = 0
  let offset = 2
  let probes = 0
  for (let count = 0; count < MAX_MARKERS && offset < source.size; count++) {
    if (
      offset + XMP_PROBE_BYTES > start + view.byteLength &&
      start + view.byteLength < source.size
    ) {
      if (++probes > MAX_PROBES) break
      start = offset
      view = new DataView(
        await source.slice(start, start + PROBE_SIZE).arrayBuffer(),
      )
      signal?.throwIfAborted()
    }
    const local = offset - start
    const segment = readJpegMarker(view, local)
    if (!segment || offset + segment.size > source.size) break
    const { marker, size } = segment
    if (!meta && ALL_SOF_MARKERS.has(marker)) {
      const frame = readFrame(view, local, marker, size)
      if (!frame) break
      meta = {
        width: frame.width,
        height: frame.height,
        isProgressive: PROGRESSIVE_SOF_MARKERS.has(marker),
      }
    }
    if (
      marker === 0xe1 &&
      !hasGainMap &&
      packets < MAX_XMP_PACKETS &&
      size >= XMP_PROBE_BYTES &&
      XMP_SIGNATURE.every((byte, i) => byte === view.getUint8(local + 4 + i))
    ) {
      packets++
      const packet =
        local + size <= view.byteLength
          ? new Uint8Array(
              view.buffer,
              view.byteOffset + local + XMP_PROBE_BYTES,
              size - XMP_PROBE_BYTES,
            )
          : new Uint8Array(
              await source
                .slice(offset + XMP_PROBE_BYTES, offset + size)
                .arrayBuffer(),
            )
      signal?.throwIfAborted()
      hasGainMap = declaresGainMap(packet)
    }
    if (segment.isExif && !exifView && candidates < MAX_EXIF_CANDIDATES) {
      candidates++
      // Isolate each candidate: TIFF offsets must stay within its APP1.
      // Keep the first structurally valid primary directory in marker order.
      const bytes =
        local + size <= view.byteLength
          ? new Uint8Array(view.buffer, view.byteOffset + local, size)
          : new Uint8Array(
              await source.slice(offset, offset + size).arrayBuffer(),
            )
      signal?.throwIfAborted()
      const jpeg = new Uint8Array(2 + size)
      jpeg.set([0xff, 0xd8])
      jpeg.set(bytes, 2)
      const candidate = new DataView(jpeg.buffer)
      if (findApp1ExifTiffBase(candidate) !== null) exifView = candidate
    }
    offset += size
  }
  if (meta && hasGainMap) meta.hasGainMap = true
  return { meta, exifView: exifView ?? new DataView(new ArrayBuffer(0)) }
}

export function checkExifThumbnailPresence(view: DataView): boolean {
  return extractExifThumbnailFromView(view) !== null
}

function readTiffUint16(
  view: DataView,
  offset: number,
  littleEndian: boolean,
): number {
  return view.getUint16(offset, littleEndian)
}

function readTiffUint32(
  view: DataView,
  offset: number,
  littleEndian: boolean,
): number {
  return view.getUint32(offset, littleEndian)
}

const THUMBNAIL_OFFSET_TAG = 0x0201
const THUMBNAIL_LENGTH_TAG = 0x0202

function getExifThumbnailRange(
  view: DataView,
): { start: number; length: number; orientation?: number } | null {
  const tiffBase = findApp1ExifTiffBase(view)
  if (tiffBase === null) return null

  if (tiffBase + 8 > view.byteLength) return null

  const byteOrderMark = view.getUint16(tiffBase)
  const littleEndian = byteOrderMark === 0x4949
  if (byteOrderMark !== 0x4949 && byteOrderMark !== 0x4d4d) return null

  const magic = readTiffUint16(view, tiffBase + 2, littleEndian)
  if (magic !== 42) return null

  const ifd0Offset = readTiffUint32(view, tiffBase + 4, littleEndian)
  const ifd0AbsOffset = tiffBase + ifd0Offset

  if (ifd0AbsOffset + 2 > view.byteLength) return null

  const ifd0EntryCount = readTiffUint16(view, ifd0AbsOffset, littleEndian)
  const nextIfdPointerOffset = ifd0AbsOffset + 2 + ifd0EntryCount * 12

  if (nextIfdPointerOffset + 4 > view.byteLength) return null

  const ifd1RelOffset = readTiffUint32(view, nextIfdPointerOffset, littleEndian)
  if (ifd1RelOffset === 0) return null

  const ifd1AbsOffset = tiffBase + ifd1RelOffset
  if (ifd1AbsOffset + 2 > view.byteLength) return null

  const ifd1EntryCount = readTiffUint16(view, ifd1AbsOffset, littleEndian)

  let orientation: number | undefined
  let thumbnailOffset: number | null = null
  let thumbnailLength: number | null = null

  for (let i = 0; i < ifd1EntryCount; i++) {
    const entryOffset = ifd1AbsOffset + 2 + i * 12
    if (entryOffset + 12 > view.byteLength) break

    const tag = readTiffUint16(view, entryOffset, littleEndian)
    const value = readTiffUint32(view, entryOffset + 8, littleEndian)

    if (
      tag === 0x0112 &&
      readTiffUint16(view, entryOffset + 2, littleEndian) === 3 &&
      readTiffUint32(view, entryOffset + 4, littleEndian) === 1
    ) {
      const code = readTiffUint16(view, entryOffset + 8, littleEndian)
      if (code >= 1 && code <= 8) orientation = code
    }
    if (tag === THUMBNAIL_OFFSET_TAG) thumbnailOffset = value
    if (tag === THUMBNAIL_LENGTH_TAG) thumbnailLength = value
  }

  if (thumbnailOffset === null || thumbnailLength === null) return null

  return {
    start: tiffBase + thumbnailOffset,
    length: thumbnailLength,
    orientation,
  }
}

export function extractExifPreviewFromView(view: DataView) {
  const range = getExifThumbnailRange(view)
  if (range === null) return null

  const { start: absThumbStart, length: thumbnailLength } = range
  const absThumbEnd = absThumbStart + thumbnailLength

  if (absThumbEnd > view.byteLength) return null

  if (thumbnailLength < 2) return null
  if (
    view.getUint8(absThumbStart) !== 0xff ||
    view.getUint8(absThumbStart + 1) !== 0xd8
  ) {
    return null
  }

  const thumbBytes = new Uint8Array(thumbnailLength)
  thumbBytes.set(
    new Uint8Array(
      view.buffer,
      view.byteOffset + absThumbStart,
      thumbnailLength,
    ),
  )
  return {
    blob: new Blob([thumbBytes], { type: 'image/jpeg' }),
    orientation: range.orientation,
  }
}

export function extractExifThumbnailFromView(view: DataView): Blob | null {
  return extractExifPreviewFromView(view)?.blob ?? null
}

export async function extractExifPreview(blob: Blob) {
  const slice = blob.slice(0, resolveExifReadBytes(blob.size))
  const buffer = await slice.arrayBuffer()
  const view = new DataView(buffer)

  return extractExifPreviewFromView(view)
}

export async function extractExifThumbnail(blob: Blob): Promise<Blob | null> {
  return (await extractExifPreview(blob))?.blob ?? null
}
