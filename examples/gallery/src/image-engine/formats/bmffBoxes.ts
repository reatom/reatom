export type Box = { type: string; start: number; end: number }

export function fourCC(view: DataView, offset: number) {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3),
  )
}

export function* boxes(
  view: DataView,
  offset: number,
  limit: number,
): Generator<Box> {
  while (offset + 8 <= limit) {
    const size = view.getUint32(offset)
    const type = fourCC(view, offset + 4)
    const start = offset + (size === 1 ? 16 : 8)
    if (start > limit) return
    let end = size === 0 ? limit : offset + size
    if (size === 1) {
      if (view.getUint32(offset + 8) !== 0) return
      end = offset + view.getUint32(offset + 12)
    }
    if (end < start || end > limit) return
    yield { type, start, end }
    offset = end
  }
}

export function primaryId(view: DataView, pitm: Box) {
  if (pitm.start + 6 > pitm.end) return null
  const version = view.getUint8(pitm.start)
  if (version > 1 || (version === 1 && pitm.start + 8 > pitm.end)) return null
  return version === 1
    ? view.getUint32(pitm.start + 4)
    : view.getUint16(pitm.start + 4)
}
