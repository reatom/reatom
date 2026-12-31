// A marker needs at most ten bytes to identify EXIF or read frame dimensions.
// Stop at the first scan or end marker, before entropy data or appended media.
export function readJpegMarker(view: DataView, offset: number) {
  if (offset + 2 > view.byteLength || view.getUint8(offset) !== 0xff)
    return null
  const marker = view.getUint8(offset + 1)
  if (marker === 0xff) return { marker, size: 1 } // fill byte
  if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
    return { marker, size: 2 }
  }
  if (marker === 0 || marker === 0xd8 || marker === 0xd9 || marker === 0xda)
    return null
  if (offset + 4 > view.byteLength) return null
  const length = view.getUint16(offset + 2)
  if (length < 2) return null
  const isExif =
    marker === 0xe1 &&
    length >= 8 &&
    offset + 10 <= view.byteLength &&
    view.getUint32(offset + 4) === 0x45786966 &&
    view.getUint16(offset + 8) === 0
  return { marker, size: length + 2, isExif }
}
