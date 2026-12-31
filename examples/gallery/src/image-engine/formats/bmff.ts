import { composeOrientation } from '../orientation'
import { resolveExifReadBytes, type ExifData } from '../types'
import { boxes, fourCC, primaryId, type Box } from './bmffBoxes'
import { readPrimaryExif } from './bmffExif'

type BmffMeta = {
  width: number
  height: number
  format: 'avif' | 'heic' | 'heif'
  exif?: ExifData
}

function imageFormat(view: DataView): BmffMeta['format'] | null {
  const ftyp = boxes(view, 0, view.byteLength).next().value
  if (ftyp?.type !== 'ftyp' || ftyp.end - ftyp.start < 8) return null
  let format: BmffMeta['format'] | null = null
  for (let i = ftyp.start; i + 4 <= ftyp.end; i += 4) {
    if (i === ftyp.start + 4) continue // minor version
    const brand = fourCC(view, i)
    if (brand === 'avif' || brand === 'avis') return 'avif'
    if (/^hei[cxsm]$/.test(brand)) format = 'heic'
    if (brand === 'mif1' || brand === 'msf1') format ??= 'heif'
  }
  return format
}

// ipma indexes are one-based and include unknown properties. Their high bit
// indicates whether a property is essential, not part of the index.
function propertyIndexes(view: DataView, box: Box, primary: number) {
  const { start, end } = box
  if (start + 8 > end || view.getUint8(start) > 1) return null
  const wideId = view.getUint8(start) === 1
  const wideIndex = (view.getUint8(start + 3) & 1) !== 0
  const count = view.getUint32(start + 4)
  let offset = start + 8
  for (let i = 0; i < count; i++) {
    if (offset + (wideId ? 5 : 3) > end) return null
    const id = wideId ? view.getUint32(offset) : view.getUint16(offset)
    offset += wideId ? 4 : 2
    const length = view.getUint8(offset++)
    const next = offset + length * (wideIndex ? 2 : 1)
    if (next > end) return null
    if (id === primary) {
      const indexes: number[] = []
      while (offset < next) {
        const index = wideIndex
          ? view.getUint16(offset) & 0x7fff
          : view.getUint8(offset) & 0x7f
        if (index) indexes.push(index - 1)
        offset += wideIndex ? 2 : 1
      }
      return indexes
    }
    offset = next
  }
  return null
}

function primaryProperties(view: DataView, meta: Box) {
  const items = [...boxes(view, meta.start + 4, meta.end)]
  const pitm = items.find((box) => box.type === 'pitm')
  const iprp = items.find((box) => box.type === 'iprp')
  if (!iprp) return null
  const children = [...boxes(view, iprp.start, iprp.end)]
  const ipco = children.find((box) => box.type === 'ipco')
  if (!ipco) return null
  const properties = [...boxes(view, ipco.start, ipco.end)]
  const associations = children.filter((box) => box.type === 'ipma')
  // Accept a lone size in minimal files. Never guess which tile, thumbnail
  // or auxiliary item belongs to the primary image.
  if (!pitm) {
    return !associations.length && properties.length === 1 ? properties : null
  }
  const id = primaryId(view, pitm)
  if (id === null) return null
  for (const box of associations) {
    const indexes = propertyIndexes(view, box, id)
    if (indexes) return indexes.map((index) => properties[index])
  }
  return null
}

export function parseBmffMeta(view: DataView): BmffMeta | null {
  const format = imageFormat(view)
  if (!format) return null
  for (const meta of boxes(view, 0, view.byteLength)) {
    if (meta.type !== 'meta') continue
    const properties = primaryProperties(view, meta)
    if (!properties || properties.some((prop) => !prop)) return null
    const size = properties.find((box) => box.type === 'ispe')
    if (!size || size.start + 12 > size.end) return null
    let width = view.getUint32(size.start + 4)
    let height = view.getUint32(size.start + 8)
    if (!width || !height) return null

    // Normalize container transforms in association order to the same
    // orientation used for JPEG layout. Keep the pre-rotation dimensions.
    let orientation = 1
    for (const { type, start, end } of properties) {
      if (type === 'clap') {
        if (start + 32 > end) return null
        const w = view.getUint32(start) / view.getUint32(start + 4)
        const h = view.getUint32(start + 8) / view.getUint32(start + 12)
        if (!(w >= 1 && w <= width && h >= 1 && h <= height)) return null
        width = Math.round(w)
        height = Math.round(h)
      }
      if (type === 'irot' || type === 'imir') {
        if (start >= end) return null
        const value = view.getUint8(start)
        if (type === 'irot') {
          // irot counts counterclockwise quarter turns.
          orientation = composeOrientation(
            orientation,
            ([0, -90, 180, 90] as const)[value & 3],
          )
        } else {
          // imir axis 0 exchanges top/bottom, axis 1 exchanges left/right.
          const mirror =
            value & 1
              ? [0, 2, 1, 4, 3, 6, 5, 8, 7]
              : [0, 4, 3, 2, 1, 8, 7, 6, 5]
          orientation = mirror[orientation]
        }
      }
    }
    const result: BmffMeta = { format, width, height }
    if (orientation !== 1) result.exif = { Orientation: String(orientation) }
    return result
  }
  return null
}

export async function readBmffMeta(
  source: Blob,
  header: DataView,
  includeExif = false,
  signal?: AbortSignal,
) {
  if (!imageFormat(header)) return null
  let view = header
  let meta = parseBmffMeta(view)
  const limit = resolveExifReadBytes(source.size)
  // Large grids can push the end of the meta box beyond the initial probe.
  if (!meta && limit > header.byteLength) {
    view = new DataView(await source.slice(0, limit).arrayBuffer())
    signal?.throwIfAborted()
    meta = parseBmffMeta(view)
  }
  if (meta && includeExif) {
    const tags = await readPrimaryExif(source, view, signal)
    if (tags) {
      // HEIF container properties define display orientation. A redundant
      // EXIF tag (often copied by editors) must not change the preview layout.
      delete tags.Orientation
      meta.exif = { ...tags, ...meta.exif }
    }
  }
  return meta
}
