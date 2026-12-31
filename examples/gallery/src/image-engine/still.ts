import { longEdge, MAX_CANVAS_AXIS } from './decodePolicy'
import type { ImageMeta } from './types'

const readView = async (blob: Blob, start: number, size: number) =>
  new DataView(await blob.slice(start, start + size).arrayBuffer())

// An animated PNG has an "acTL" chunk before its first "IDAT".
async function isStillPng(blob: Blob) {
  for (let offset = 8; offset + 8 <= blob.size;) {
    const chunk = await readView(blob, offset, 8)
    if (chunk.getUint32(4) === 0x6163544c) return false
    if (chunk.getUint32(4) === 0x49444154) return true
    offset += chunk.getUint32(0) + 12
  }
  return false
}

// The animation flag of a "VP8X" header.
async function isStillWebp(blob: Blob) {
  const header = await readView(blob, 12, 9)
  return header.getUint32(0) !== 0x56503858 || !(header.getUint8(8) & 2)
}

// The brand "avis" stands for an image sequence.
async function isStillAvif(blob: Blob) {
  const size = (await readView(blob, 0, 4)).getUint32(0)
  const brands = await readView(blob, 8, Math.min(size, 256) - 8)
  for (let offset = 0; offset + 4 <= brands.byteLength; offset += 4)
    if (brands.getUint32(offset) === 0x61766973) return false
  return true
}

/** Animated and vector files have no single picture to edit. */
export async function canEditFile(blob: Blob, meta: ImageMeta | null) {
  if (!meta || longEdge(meta) > MAX_CANVAS_AXIS) return false
  switch (meta.format) {
    case 'svg':
    case 'gif':
    case 'unknown':
      return false
    case 'png':
      return isStillPng(blob)
    case 'webp':
      return isStillWebp(blob)
    case 'avif':
      return isStillAvif(blob)
    default:
      return true
  }
}
