import { EXIF_READ_BYTES } from '../types'
import { boxes, fourCC, primaryId, type Box } from './bmffBoxes'
import { parseExifTagsAtTiffBase } from './exif'

// The metadata item points to the image it describes, not vice versa.
function exifItemId(view: DataView, items: Box[]) {
  const pitm = items.find((box) => box.type === 'pitm')
  const info = items.find((box) => box.type === 'iinf')
  const refs = items.find((box) => box.type === 'iref')
  if (
    !pitm ||
    !info ||
    !refs ||
    info.start + 6 > info.end ||
    refs.start + 4 > refs.end
  )
    return null
  const primary = primaryId(view, pitm)
  if (primary === null) return null
  const ids = new Set<number>()
  const entries = info.start + (view.getUint8(info.start) === 0 ? 6 : 8)
  for (const { start, end, type } of boxes(view, entries, info.end)) {
    if (type !== 'infe' || start + 12 > end) continue
    const version = view.getUint8(start)
    if (version !== 2 && version !== 3) continue
    const wide = version === 3
    if (wide && start + 14 > end) continue
    if (fourCC(view, start + (wide ? 10 : 8)) === 'Exif')
      ids.add(wide ? view.getUint32(start + 4) : view.getUint16(start + 4))
  }
  if (!ids.size) return null
  const version = view.getUint8(refs.start)
  if (version > 1) return null
  const step = version ? 4 : 2
  const idAt = (offset: number) =>
    version ? view.getUint32(offset) : view.getUint16(offset)
  for (const { start, end, type } of boxes(view, refs.start + 4, refs.end)) {
    if (type !== 'cdsc' || start + step + 2 > end) continue
    const from = idAt(start)
    if (!ids.has(from)) continue
    const count = view.getUint16(start + step)
    let offset = start + step + 2
    if (offset + count * step > end) continue
    for (let i = 0; i < count; i++, offset += step)
      if (idAt(offset) === primary) return from
  }
  return null
}

// Support contiguous local items (file offsets and inline idat offsets).
// Fragmented, externally referenced and oversized items remain optional.
function itemRange(
  view: DataView,
  items: Box[],
  target: number,
  fileSize: number,
) {
  const iloc = items.find((box) => box.type === 'iloc')
  if (!iloc || iloc.start + 8 > iloc.end) return null
  const { start, end } = iloc
  const version = view.getUint8(start)
  if (version > 2) return null
  const offsetSize = view.getUint8(start + 4) >> 4
  const lengthSize = view.getUint8(start + 4) & 15
  const baseSize = view.getUint8(start + 5) >> 4
  const indexSize = version ? view.getUint8(start + 5) & 15 : 0
  if (
    ![offsetSize, lengthSize, baseSize, indexSize].every(
      (n) => n === 0 || n === 4 || n === 8,
    )
  )
    return null
  let cursor = start + 6
  function read(size: number) {
    if (cursor + size > end) return NaN
    let value = 0
    for (let i = 0; i < size; i++) value = value * 256 + view.getUint8(cursor++)
    return Number.isSafeInteger(value) ? value : NaN
  }
  const idSize = version === 2 ? 4 : 2
  const count = read(idSize)
  for (let i = 0; i < count && cursor < end; i++) {
    const id = read(idSize)
    const method = version ? read(2) : 0
    const ref = read(2)
    const base = read(baseSize)
    const extents = read(2)
    if (!Number.isFinite(extents)) return null
    if (id !== target) {
      cursor += extents * (indexSize + offsetSize + lengthSize)
      continue
    }
    if (ref !== 0 || extents !== 1 || method > 1) return null
    const data = items.find((box) => box.type === 'idat')
    if (method === 1 && !data) return null
    cursor += indexSize
    const offset = (method === 1 ? data!.start : 0) + base + read(offsetSize)
    const length = read(lengthSize)
    const limit = method === 1 ? data!.end : fileSize
    if (length >= 12 && length <= EXIF_READ_BYTES && offset + length <= limit)
      return { offset, length }
    return null
  }
  return null
}

export async function readPrimaryExif(
  source: Blob,
  view: DataView,
  signal?: AbortSignal,
) {
  for (const box of boxes(view, 0, view.byteLength)) {
    if (box.type !== 'meta') continue
    const items = [...boxes(view, box.start + 4, box.end)]
    const id = exifItemId(view, items)
    if (id === null) return null
    const range = itemRange(view, items, id, source.size)
    if (!range) return null
    const { offset, length } = range
    const payload =
      offset + length <= view.byteLength
        ? new DataView(view.buffer, view.byteOffset + offset, length)
        : new DataView(
            await source.slice(offset, offset + length).arrayBuffer(),
          )
    signal?.throwIfAborted()
    // The first four bytes give the TIFF offset relative to the remaining data.
    return parseExifTagsAtTiffBase(payload, 4 + payload.getUint32(0))
  }
  return null
}
