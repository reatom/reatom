import { readBmffMeta } from './formats/bmff'
import { parseExifTags } from './formats/exif'
import { readJpegHeader } from './formats/jpeg'
import { HEADER_READ_BYTES, resolveExifReadBytes, type ExifData } from './types'

// Keep unknown-zone wall times stable across viewers. Only shift a timestamp
// when the camera actually recorded a UTC offset.
export function captureTime(exif: ExifData | null): number | null {
  const match = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(
    exif?.['Date Time Original']?.trim() ?? '',
  )
  if (!match) return null
  const [, year, month, day, hour, minute, second] = match.map(Number)
  const time = Date.UTC(year, month - 1, day, hour, minute, second)
  const date = new Date(time)
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  )
    return null

  const zone = /^([+-])(\d{2}):(\d{2})$/.exec(
    exif?.['Offset Time Original']?.trim() ?? '',
  )
  let offset = 0
  if (zone && Number(zone[2]) < 24 && Number(zone[3]) < 60) {
    offset =
      (zone[1] === '-' ? -1 : 1) * (Number(zone[2]) * 60 + Number(zone[3]))
  }
  const fraction = exif?.['Sub Sec Time Original']?.trim() ?? ''
  return (
    time -
    offset * 60000 +
    (/^\d+$/.test(fraction) ? Number('0.' + fraction) * 1000 : 0)
  )
}

// Sorting needs scalar keys only. Avoid extracting thumbnails or developing RAW.
export async function readCaptureTime(file: File, signal: AbortSignal) {
  const header = new DataView(
    await file.slice(0, HEADER_READ_BYTES).arrayBuffer(),
  )
  signal.throwIfAborted()
  let view: DataView = header
  if (header.byteLength >= 2 && header.getUint16(0) === 0xffd8) {
    view = (await readJpegHeader(file, header, signal)).exifView
  } else if (header.byteLength >= 8 && header.getUint32(4) === 0x66747970) {
    const meta = await readBmffMeta(file, header, true, signal)
    return captureTime(meta?.exif ?? null) ?? file.lastModified
  } else if (file.size > header.byteLength) {
    view = new DataView(
      await file.slice(0, resolveExifReadBytes(file.size)).arrayBuffer(),
    )
    signal.throwIfAborted()
  }
  return captureTime(parseExifTags(view)) ?? file.lastModified
}
