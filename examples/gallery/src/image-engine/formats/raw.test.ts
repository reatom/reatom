import { afterEach, describe, expect, test, vi } from 'vitest'

import { parseImageMeta, parseImagePreviewMeta } from '../header'
import {
  checkRawPreviewPresence,
  extractRawPreview,
  extractRawPreviewData,
  isTiffLike,
  parseRawMeta,
} from './raw'

const TIFF_TYPE_SHORT = 3
const TIFF_TYPE_LONG = 4
const TIFF_TYPE_ASCII = 2
const TIFF_TYPE_BYTE = 1

const IMAGE_WIDTH_TAG = 0x0100
const IMAGE_LENGTH_TAG = 0x0101
const MAKE_TAG = 0x010f
const JPEG_INTERCHANGE_FORMAT_TAG = 0x0201
const JPEG_INTERCHANGE_FORMAT_LENGTH_TAG = 0x0202
const DNG_VERSION_TAG = 0xc612

test.each([
  { orientation: 8, width: 1616, height: 1080, own: undefined, expected: '8' },
  {
    orientation: 6,
    width: 1080,
    height: 1616,
    own: undefined,
    expected: undefined,
  },
  { orientation: 8, width: 1616, height: 1080, own: 1, expected: '1' },
  { orientation: 8, width: 1616, height: 1080, own: 6, expected: '6' },
  { orientation: 3, width: 1616, height: 1080, own: undefined, expected: '3' },
  { orientation: 2, width: 1616, height: 1080, own: undefined, expected: '2' },
])(
  'RAW preview orientation: $orientation, $width x $height, own=$own',
  async ({ orientation, width, height, own, expected }) => {
    let jpeg = jpegWithFrame(width, height, 600)
    if (own !== undefined) {
      const tiff = new Uint8Array(
        buildTiffBuffer([
          { tag: 0x112, type: TIFF_TYPE_SHORT, count: 1, value: own },
        ]),
      )
      const app1 = new Uint8Array([
        0xff,
        0xe1,
        0,
        tiff.length + 8,
        0x45,
        0x78,
        0x69,
        0x66,
        0,
        0,
        ...tiff,
      ])
      jpeg = new Uint8Array([...jpeg.slice(0, 2), ...app1, ...jpeg.slice(2)])
    }
    const raw = buildTiffBuffer(
      [
        { tag: IMAGE_WIDTH_TAG, type: TIFF_TYPE_LONG, count: 1, value: 4912 },
        { tag: IMAGE_LENGTH_TAG, type: TIFF_TYPE_LONG, count: 1, value: 3264 },
        { tag: 0x112, type: TIFF_TYPE_SHORT, count: 1, value: orientation },
        { tag: MAKE_TAG, type: TIFF_TYPE_ASCII, count: 5, value: 'SONY' },
        {
          tag: JPEG_INTERCHANGE_FORMAT_TAG,
          type: TIFF_TYPE_LONG,
          count: 1,
          value: 8 + 2 + 6 * 12 + 4 + 5,
        },
        {
          tag: JPEG_INTERCHANGE_FORMAT_LENGTH_TAG,
          type: TIFF_TYPE_LONG,
          count: 1,
          value: jpeg.length,
        },
      ],
      jpeg,
    )
    const result = await extractRawPreviewData(new Blob([raw]), 'arw', {
      minLongEdge: 300,
    })
    expect(result).not.toBeNull()
    const meta = await parseImagePreviewMeta(result!.blob)
    expect(meta?.exif?.Orientation).toBe(expected)
    const output = new Uint8Array(await result!.blob.arrayBuffer())
    const injected = own === undefined && expected !== undefined
    expect(output.slice(injected ? 38 : 2)).toEqual(jpeg.slice(2))
  },
)

type IfdTagInput = {
  tag: number
  type: number
  count: number
  value: number | string
}

function writeUint16(
  view: DataView,
  offset: number,
  value: number,
  littleEndian: boolean,
) {
  view.setUint16(offset, value, littleEndian)
}

function writeUint32(
  view: DataView,
  offset: number,
  value: number,
  littleEndian: boolean,
) {
  view.setUint32(offset, value, littleEndian)
}

const TIFF_TYPE_SIZES: Record<number, number> = {
  [TIFF_TYPE_BYTE]: 1,
  [TIFF_TYPE_ASCII]: 1,
  [TIFF_TYPE_SHORT]: 2,
  [TIFF_TYPE_LONG]: 4,
}

function buildTiffBuffer(
  tags: IfdTagInput[],
  previewBytes?: Uint8Array,
): ArrayBuffer {
  const littleEndian = true
  const headerSize = 8
  const ifdEntryBytes = tags.length * 12
  const ifdSize = 2 + ifdEntryBytes + 4

  const inlineValues: Uint8Array[] = []
  let outOfLineOffset = headerSize + ifdSize

  const resolvedTags = tags.map((tagInput) => {
    const typeSize = TIFF_TYPE_SIZES[tagInput.type]
    if (!typeSize) {
      throw new Error(`Unsupported TIFF type ${tagInput.type}`)
    }

    if (typeof tagInput.value === 'string') {
      const asciiBytes = new Uint8Array(tagInput.value.length + 1)
      for (let i = 0; i < tagInput.value.length; i++) {
        asciiBytes[i] = tagInput.value.charCodeAt(i)
      }
      const bytes = asciiBytes
      const valueOffset = outOfLineOffset
      outOfLineOffset += bytes.length
      inlineValues.push(bytes)
      return { ...tagInput, valueOffset, inline: false }
    }

    const totalBytes = tagInput.count * typeSize
    if (totalBytes <= 4) {
      return {
        ...tagInput,
        valueOffset: 0,
        inline: true,
        inlineValue: tagInput.value,
      }
    }

    const bytes = new Uint8Array(totalBytes)
    if (tagInput.type === TIFF_TYPE_LONG) {
      writeUint32(new DataView(bytes.buffer), 0, tagInput.value, littleEndian)
    }
    const valueOffset = outOfLineOffset
    outOfLineOffset += bytes.length
    inlineValues.push(bytes)
    return { ...tagInput, valueOffset, inline: false }
  })

  const previewOffset = previewBytes ? outOfLineOffset : 0
  if (previewBytes) {
    outOfLineOffset += previewBytes.length
  }

  const buffer = new ArrayBuffer(outOfLineOffset)
  const view = new DataView(buffer)

  writeUint16(view, 0, 0x4949, true)
  writeUint16(view, 2, 42, true)
  writeUint32(view, 4, headerSize, true)

  writeUint16(view, headerSize, tags.length, true)

  let entryOffset = headerSize + 2
  let outOfLineWriteOffset = headerSize + ifdSize

  for (const resolvedTag of resolvedTags) {
    writeUint16(view, entryOffset, resolvedTag.tag, true)
    writeUint16(view, entryOffset + 2, resolvedTag.type, true)
    writeUint32(view, entryOffset + 4, resolvedTag.count, true)

    if (resolvedTag.inline && 'inlineValue' in resolvedTag) {
      const inlineValue = resolvedTag.inlineValue
      if (resolvedTag.type === TIFF_TYPE_SHORT) {
        writeUint16(view, entryOffset + 8, inlineValue, true)
      } else if (resolvedTag.type === TIFF_TYPE_LONG) {
        writeUint32(view, entryOffset + 8, inlineValue, true)
      } else if (resolvedTag.type === TIFF_TYPE_BYTE) {
        view.setUint8(entryOffset + 8, inlineValue)
      }
    } else {
      writeUint32(view, entryOffset + 8, resolvedTag.valueOffset, true)
      const sourceBytes = inlineValues.shift()
      if (sourceBytes) {
        new Uint8Array(buffer).set(sourceBytes, outOfLineWriteOffset)
        outOfLineWriteOffset += sourceBytes.length
      }
    }

    entryOffset += 12
  }

  writeUint32(view, headerSize + 2 + ifdEntryBytes, 0, true)

  if (previewBytes) {
    new Uint8Array(buffer).set(previewBytes, previewOffset)
  }

  return buffer
}

const minimalJpegPreview = new Uint8Array([0xff, 0xd8, 0xff, 0xd9])

function jpegWithFrame(
  width: number,
  height: number,
  byteLength: number,
): Uint8Array {
  const bytes = new Uint8Array(byteLength)
  const view = new DataView(bytes.buffer)
  bytes.set([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08])
  view.setUint16(7, height)
  view.setUint16(9, width)
  bytes.set([0xff, 0xd9], byteLength - 2)
  return bytes
}

const stubImageBitmapDecode = () => {
  vi.stubGlobal('createImageBitmap', async () => ({
    width: 1,
    height: 1,
    close: () => undefined,
  }))
}

describe('raw format parser', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('isTiffLike detects little-endian TIFF header', () => {
    const buffer = buildTiffBuffer([
      { tag: IMAGE_WIDTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 100 },
      { tag: IMAGE_LENGTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 80 },
      { tag: DNG_VERSION_TAG, type: TIFF_TYPE_BYTE, count: 4, value: 0 },
    ])
    expect(isTiffLike(new DataView(buffer))).toBe(true)
  })

  test('parseRawMeta reads DNG dimensions and format', () => {
    const buffer = buildTiffBuffer([
      { tag: IMAGE_WIDTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 1920 },
      { tag: IMAGE_LENGTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 1080 },
      { tag: DNG_VERSION_TAG, type: TIFF_TYPE_BYTE, count: 4, value: 0 },
    ])

    const meta = parseRawMeta(new DataView(buffer))
    expect(meta).toMatchObject({
      width: 1920,
      height: 1080,
      format: 'dng',
      hasPreview: false,
    })
  })

  test('parseRawMeta classifies ARW from Sony Make tag', () => {
    const buffer = buildTiffBuffer([
      { tag: IMAGE_WIDTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 6000 },
      { tag: IMAGE_LENGTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 4000 },
      { tag: MAKE_TAG, type: TIFF_TYPE_ASCII, count: 5, value: 'SONY' },
    ])

    const meta = parseRawMeta(new DataView(buffer))
    expect(meta?.format).toBe('arw')
    expect(meta?.width).toBe(6000)
    expect(meta?.height).toBe(4000)
  })

  test('parseRawMeta uses preferredFormat for ARW extension fallback', () => {
    const buffer = buildTiffBuffer([
      { tag: IMAGE_WIDTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 4000 },
      { tag: IMAGE_LENGTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 3000 },
    ])

    const meta = parseRawMeta(new DataView(buffer), 'arw')
    expect(meta?.format).toBe('arw')
  })

  test('parseRawMeta uses preferredFormat for TIFF-like CR2 files', () => {
    const buffer = buildTiffBuffer([
      { tag: IMAGE_WIDTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 5472 },
      { tag: IMAGE_LENGTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 3648 },
    ])

    const meta = parseRawMeta(new DataView(buffer), 'cr2')
    expect(meta).toMatchObject({
      width: 5472,
      height: 3648,
      format: 'cr2',
    })
  })

  test('parseImageMeta keeps sensor dimensions when embedded preview is smaller', async () => {
    stubImageBitmapDecode()

    const tagCount = 5
    const previewOffset = 8 + 2 + tagCount * 12 + 4
    const sensorWidth = 4912
    const sensorHeight = 3264

    const buffer = buildTiffBuffer(
      [
        {
          tag: IMAGE_WIDTH_TAG,
          type: TIFF_TYPE_SHORT,
          count: 1,
          value: sensorWidth,
        },
        {
          tag: IMAGE_LENGTH_TAG,
          type: TIFF_TYPE_SHORT,
          count: 1,
          value: sensorHeight,
        },
        { tag: MAKE_TAG, type: TIFF_TYPE_ASCII, count: 5, value: 'SONY' },
        {
          tag: JPEG_INTERCHANGE_FORMAT_TAG,
          type: TIFF_TYPE_LONG,
          count: 1,
          value: previewOffset,
        },
        {
          tag: JPEG_INTERCHANGE_FORMAT_LENGTH_TAG,
          type: TIFF_TYPE_LONG,
          count: 1,
          value: minimalJpegPreview.length,
        },
      ],
      minimalJpegPreview,
    )

    const meta = await parseImageMeta(new Blob([buffer]), {
      filename: 'DSC04833.ARW',
    })

    expect(meta).toMatchObject({
      width: sensorWidth,
      height: sensorHeight,
      format: 'arw',
      hasExifThumbnail: true,
    })
    expect(meta?.embeddedPreview?.blob).toBeInstanceOf(Blob)
    expect(meta?.embeddedPreview?.width).toBe(1)
    expect(meta?.embeddedPreview?.height).toBe(1)
  })

  test('parseRawMeta returns null for generic TIFF without RAW markers', () => {
    const buffer = buildTiffBuffer([
      { tag: IMAGE_WIDTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 640 },
      { tag: IMAGE_LENGTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 480 },
    ])

    expect(parseRawMeta(new DataView(buffer))).toBeNull()
  })

  test('checkRawPreviewPresence and extractRawPreview read embedded JPEG', async () => {
    stubImageBitmapDecode()

    const tagCount = 5
    const previewOffset = 8 + 2 + tagCount * 12 + 4

    const buffer = buildTiffBuffer(
      [
        { tag: IMAGE_WIDTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 160 },
        { tag: IMAGE_LENGTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 120 },
        { tag: DNG_VERSION_TAG, type: TIFF_TYPE_BYTE, count: 4, value: 0 },
        {
          tag: JPEG_INTERCHANGE_FORMAT_TAG,
          type: TIFF_TYPE_LONG,
          count: 1,
          value: previewOffset,
        },
        {
          tag: JPEG_INTERCHANGE_FORMAT_LENGTH_TAG,
          type: TIFF_TYPE_LONG,
          count: 1,
          value: minimalJpegPreview.length,
        },
      ],
      minimalJpegPreview,
    )

    const view = new DataView(buffer)

    expect(checkRawPreviewPresence(view)).toBe(true)

    const blob = new Blob([buffer])
    const preview = await extractRawPreview(blob)
    expect(preview).not.toBeNull()
    expect(preview?.type).toBe('image/jpeg')
    expect(preview?.size).toBe(minimalJpegPreview.length)
  })

  test('extractRawPreview reads preview beyond header slice', async () => {
    stubImageBitmapDecode()

    const tagCount = 5
    const headerSize = 8 + 2 + tagCount * 12 + 4
    const previewOffset = headerSize + 64
    const headerBuffer = buildTiffBuffer([
      { tag: IMAGE_WIDTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 160 },
      { tag: IMAGE_LENGTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 120 },
      { tag: DNG_VERSION_TAG, type: TIFF_TYPE_BYTE, count: 4, value: 0 },
      {
        tag: JPEG_INTERCHANGE_FORMAT_TAG,
        type: TIFF_TYPE_LONG,
        count: 1,
        value: previewOffset,
      },
      {
        tag: JPEG_INTERCHANGE_FORMAT_LENGTH_TAG,
        type: TIFF_TYPE_LONG,
        count: 1,
        value: minimalJpegPreview.length,
      },
    ])

    const padding = new Uint8Array(previewOffset - headerBuffer.byteLength)
    const fileBytes = new Uint8Array(
      padding.length + headerBuffer.byteLength + minimalJpegPreview.length,
    )
    fileBytes.set(new Uint8Array(headerBuffer), 0)
    fileBytes.set(minimalJpegPreview, previewOffset)

    const blob = new Blob([fileBytes])
    const preview = await extractRawPreview(blob)
    expect(preview?.size).toBe(minimalJpegPreview.length)
  })

  test('extractRawPreview runs heuristic scan for CR2 without IFD preview', async () => {
    stubImageBitmapDecode()

    const buffer = buildTiffBuffer([
      { tag: IMAGE_WIDTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 5472 },
      { tag: IMAGE_LENGTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 3648 },
    ])

    const largeJpeg = new Uint8Array(5000)
    largeJpeg[0] = 0xff
    largeJpeg[1] = 0xd8
    largeJpeg[largeJpeg.length - 2] = 0xff
    largeJpeg[largeJpeg.length - 1] = 0xd9

    const fileBytes = new Uint8Array(buffer.byteLength + largeJpeg.length)
    fileBytes.set(new Uint8Array(buffer), 0)
    fileBytes.set(largeJpeg, buffer.byteLength)

    const preview = await extractRawPreview(new Blob([fileBytes]), 'cr2')
    expect(preview).not.toBeNull()
    expect(preview?.type).toBe('image/jpeg')
  })

  test('extractRawPreview skips heuristic scan when tag preview covers minLongEdge', async () => {
    vi.stubGlobal('createImageBitmap', async (blob: Blob) => ({
      width: blob.size,
      height: 1,
      close: () => undefined,
    }))

    const tagCount = 4
    const previewOffset = 8 + 2 + tagCount * 12 + 4
    const tagPreview = new Uint8Array(400)
    tagPreview[0] = 0xff
    tagPreview[1] = 0xd8
    tagPreview[tagPreview.length - 2] = 0xff
    tagPreview[tagPreview.length - 1] = 0xd9
    const buffer = buildTiffBuffer(
      [
        { tag: IMAGE_WIDTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 5472 },
        { tag: IMAGE_LENGTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 3648 },
        {
          tag: JPEG_INTERCHANGE_FORMAT_TAG,
          type: TIFF_TYPE_LONG,
          count: 1,
          value: previewOffset,
        },
        {
          tag: JPEG_INTERCHANGE_FORMAT_LENGTH_TAG,
          type: TIFF_TYPE_LONG,
          count: 1,
          value: tagPreview.length,
        },
      ],
      tagPreview,
    )

    const largerJpeg = new Uint8Array(5000)
    largerJpeg[0] = 0xff
    largerJpeg[1] = 0xd8
    largerJpeg[largerJpeg.length - 2] = 0xff
    largerJpeg[largerJpeg.length - 1] = 0xd9

    const fileBytes = new Uint8Array(buffer.byteLength + largerJpeg.length)
    fileBytes.set(new Uint8Array(buffer), 0)
    fileBytes.set(largerJpeg, buffer.byteLength)
    const blob = new Blob([fileBytes])

    const thumbnailPreview = await extractRawPreview(blob, 'cr2', {
      minLongEdge: 300,
    })
    expect(thumbnailPreview?.size).toBe(tagPreview.length)

    const tooSmallTagPreview = await extractRawPreview(blob, 'cr2', {
      minLongEdge: 1000,
    })
    expect(tooSmallTagPreview?.size).toBe(largerJpeg.length)

    const largestPreview = await extractRawPreview(blob, 'cr2')
    expect(largestPreview?.size).toBe(largerJpeg.length)
  })

  test('extractRawPreviewData sizes tag previews from the JPEG frame header without decoding', async () => {
    const decode = vi.fn()
    vi.stubGlobal('createImageBitmap', decode)

    const tagCount = 3
    const previewOffset = 8 + 2 + tagCount * 12 + 4
    const tagPreview = jpegWithFrame(1616, 1080, 600)
    const buffer = buildTiffBuffer(
      [
        { tag: MAKE_TAG, type: TIFF_TYPE_ASCII, count: 5, value: 'SONY' },
        {
          tag: JPEG_INTERCHANGE_FORMAT_TAG,
          type: TIFF_TYPE_LONG,
          count: 1,
          value: previewOffset + 'SONY\0'.length,
        },
        {
          tag: JPEG_INTERCHANGE_FORMAT_LENGTH_TAG,
          type: TIFF_TYPE_LONG,
          count: 1,
          value: tagPreview.length,
        },
      ],
      tagPreview,
    )

    const preview = await extractRawPreviewData(new Blob([buffer]), 'arw', {
      minLongEdge: 300,
    })

    expect(preview).toMatchObject({ width: 1616, height: 1080 })
    expect(preview?.blob.size).toBe(tagPreview.length)
    expect(decode).not.toHaveBeenCalled()
  })

  test('extractRawPreviewData picks the smallest scanned preview that covers minLongEdge', async () => {
    const decode = vi.fn()
    vi.stubGlobal('createImageBitmap', decode)

    const buffer = buildTiffBuffer([
      { tag: IMAGE_WIDTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 9600 },
      { tag: IMAGE_LENGTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 6376 },
    ])
    const thumbnailJpeg = jpegWithFrame(160, 120, 4200)
    const mediumJpeg = jpegWithFrame(1616, 1080, 5000)
    const fullJpeg = jpegWithFrame(9504, 6336, 9000)

    const fileBytes = new Uint8Array(
      buffer.byteLength +
        thumbnailJpeg.length +
        mediumJpeg.length +
        fullJpeg.length,
    )
    fileBytes.set(new Uint8Array(buffer), 0)
    fileBytes.set(thumbnailJpeg, buffer.byteLength)
    fileBytes.set(mediumJpeg, buffer.byteLength + thumbnailJpeg.length)
    fileBytes.set(
      fullJpeg,
      buffer.byteLength + thumbnailJpeg.length + mediumJpeg.length,
    )
    const blob = new Blob([fileBytes])

    const thumbnailPreview = await extractRawPreviewData(blob, 'cr2', {
      minLongEdge: 300,
    })
    expect(thumbnailPreview).toMatchObject({ width: 1616, height: 1080 })

    const largestPreview = await extractRawPreviewData(blob, 'cr2')
    expect(largestPreview).toMatchObject({ width: 9504, height: 6336 })
    expect(largestPreview?.blob.size).toBe(fullJpeg.length)

    expect(decode).not.toHaveBeenCalled()
  })

  test('extractRawPreview returns null when preview range is outside file', async () => {
    const buffer = buildTiffBuffer([
      { tag: IMAGE_WIDTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 100 },
      { tag: IMAGE_LENGTH_TAG, type: TIFF_TYPE_SHORT, count: 1, value: 100 },
      { tag: DNG_VERSION_TAG, type: TIFF_TYPE_BYTE, count: 4, value: 0 },
      {
        tag: JPEG_INTERCHANGE_FORMAT_TAG,
        type: TIFF_TYPE_LONG,
        count: 1,
        value: 999_999,
      },
      {
        tag: JPEG_INTERCHANGE_FORMAT_LENGTH_TAG,
        type: TIFF_TYPE_LONG,
        count: 1,
        value: 4,
      },
    ])

    const blob = new Blob([buffer])
    expect(await extractRawPreview(blob)).toBeNull()
  })
})

test.each([false, true])(
  'RAW cancellation during scan read avoids CPU work (worker fallback: %s)',
  async (workerEnabled) => {
    const pool = await import('./rawPreviewScanPool')
    vi.spyOn(pool, 'canScanRawPreviewInWorker').mockReturnValue(workerEnabled)
    vi.spyOn(pool, 'scanRawPreviewRangesInWorker').mockRejectedValue(
      new Error('Worker unavailable'),
    )
    const controller = new AbortController()
    const header = new Uint8Array([
      0x49, 0x49, 42, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ]).buffer
    const scanBuffer = new ArrayBuffer(64)
    let finish!: (buffer: ArrayBuffer) => void
    let started!: () => void
    const reading = new Promise<void>((resolve) => {
      started = resolve
    })
    let reads = 0
    const source = {
      size: 64,
      slice() {
        return {
          arrayBuffer() {
            reads++
            if (reads < (workerEnabled ? 3 : 2)) return Promise.resolve(header)
            started()
            return new Promise<ArrayBuffer>((resolve) => {
              finish = resolve
            })
          },
        }
      },
    } as unknown as Blob
    const NativeUint8Array = Uint8Array
    let enteredCpuScan = false
    vi.stubGlobal(
      'Uint8Array',
      class {
        constructor(...args: unknown[]) {
          if (args[0] === scanBuffer) enteredCpuScan = true
          return Reflect.construct(NativeUint8Array, args)
        }
      },
    )
    try {
      const pending = extractRawPreviewData(source, 'arw', {
        signal: controller.signal,
      })
      const rejected = expect(pending).rejects.toMatchObject({
        name: 'AbortError',
      })
      await reading
      controller.abort()
      finish(scanBuffer)
      await rejected
      expect(enteredCpuScan).toBe(false)
      expect(reads).toBe(workerEnabled ? 3 : 2)
    } finally {
      vi.restoreAllMocks()
      vi.unstubAllGlobals()
    }
  },
)

test.each(['CR3', 'RAF', 'RW2'])(
  'finds embedded JPEG in a %s container without a TIFF header',
  async (extension) => {
    const blob = new Blob([
      'container',
      new Uint8Array(jpegWithFrame(2048, 1536, 9000)),
    ])
    const options = { filename: 'photo.' + extension }
    for (const parse of [parseImageMeta, parseImagePreviewMeta]) {
      expect(await parse(blob, options)).toMatchObject({
        format: extension.toLowerCase(),
        width: 2048,
        height: 1536,
        hasExifThumbnail: true,
      })
    }
  },
)
