import { describe, expect, test } from 'vitest'

import { readCaptureTime } from '../captureTime'
import { parseImageMeta, parseImagePreviewMeta } from '../header'
import { parseBmffMeta } from './bmff'

function typeCode(type: string): number {
  return (
    ((type.charCodeAt(0) << 24) |
      (type.charCodeAt(1) << 16) |
      (type.charCodeAt(2) << 8) |
      type.charCodeAt(3)) >>>
    0
  )
}

function box(type: string, payload: Uint8Array): Uint8Array {
  const bytes = new Uint8Array(8 + payload.length)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, bytes.length)
  view.setUint32(4, typeCode(type))
  bytes.set(payload, 8)
  return bytes
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0)
  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.length
  }
  return bytes
}

function buildAvifBuffer(width: number, height: number): ArrayBuffer {
  const ftypPayload = new Uint8Array(16)
  const ftypView = new DataView(ftypPayload.buffer)
  ftypView.setUint32(0, typeCode('avif'))
  ftypView.setUint32(4, 0)
  ftypView.setUint32(8, typeCode('mif1'))
  ftypView.setUint32(12, typeCode('avif'))

  const ispePayload = new Uint8Array(12)
  const ispeView = new DataView(ispePayload.buffer)
  ispeView.setUint32(0, 0)
  ispeView.setUint32(4, width)
  ispeView.setUint32(8, height)

  const ipco = box('ipco', box('ispe', ispePayload))
  const iprp = box('iprp', ipco)
  const meta = box('meta', concatBytes(new Uint8Array(4), iprp))
  return concatBytes(box('ftyp', ftypPayload), meta).buffer as ArrayBuffer
}

describe('AVIF BMFF metadata', () => {
  test('parseBmffMeta reads dimensions from ispe property', () => {
    const buffer = buildAvifBuffer(4032, 3024)
    expect(parseBmffMeta(new DataView(buffer))).toEqual({
      width: 4032,
      height: 3024,
      format: 'avif',
    })
  })

  test('parseImageMeta reports AVIF dimensions', async () => {
    const blob = new Blob([buildAvifBuffer(1920, 1080)], {
      type: 'image/avif',
    })
    await expect(
      parseImageMeta(blob, { filename: 'photo.avif' }),
    ).resolves.toMatchObject({
      width: 1920,
      height: 1080,
      format: 'avif',
    })
  })
})

function uint32(...values: number[]) {
  const bytes = new Uint8Array(values.length * 4)
  const view = new DataView(bytes.buffer)
  values.forEach((value, i) => view.setUint32(i * 4, value))
  return bytes
}

function photo({
  brand = 'heic',
  wide = false,
  rotation = 3,
  mirror,
  crop = false,
  primary = 2,
  padding = 0,
  index = 3,
  extra = new Uint8Array(),
}: {
  brand?: string
  wide?: boolean
  rotation?: number
  mirror?: number
  crop?: boolean
  primary?: number
  padding?: number
  index?: number
  extra?: Uint8Array
} = {}) {
  const ftyp = box('ftyp', uint32(typeCode(brand), 0, typeCode('mif1')))
  const id = (v: number) => (wide ? uint32(65536 + v) : Uint8Array.of(0, v))
  const pitm = box(
    'pitm',
    concatBytes(uint32(wide ? 0x1000000 : 0), id(primary)),
  )
  const properties = [
    box('ispe', uint32(0, 512, 512)),
    box('free', new Uint8Array(padding)),
    box('ispe', uint32(0, 4032, 3024)),
    box('irot', Uint8Array.of(rotation)),
  ]
  const indexes = [index]
  if (crop)
    indexes.push(
      properties.push(box('clap', uint32(8000, 2, 3000, 1, 0, 1, 0, 1))),
    )
  indexes.push(4)
  if (mirror !== undefined)
    indexes.push(properties.push(box('imir', Uint8Array.of(mirror))))
  const entry = (item: number, values: number[]) =>
    concatBytes(
      id(item),
      Uint8Array.of(values.length),
      ...values.map((v) =>
        wide ? Uint8Array.of(0x80, v) : Uint8Array.of(0x80 | v),
      ),
    )
  const ipma = box(
    'ipma',
    concatBytes(
      uint32(wide ? 0x1000001 : 0, 2),
      entry(1, [1]),
      entry(2, indexes),
    ),
  )
  const iprp = box(
    'iprp',
    concatBytes(box('ipco', concatBytes(...properties)), ipma),
  )
  const meta = box('meta', concatBytes(uint32(0), pitm, iprp, extra))
  return new DataView(concatBytes(ftyp, meta).buffer)
}

describe('primary HEIF and AVIF properties', () => {
  test.each(['heic', 'avif', 'mif1'])(
    'selects primary dimensions after tile for %s',
    async (brand) => {
      const bytes = photo({ brand, wide: true, padding: 40000, crop: true })
      const blob = new Blob([bytes.buffer as ArrayBuffer])
      for (const parse of [parseImageMeta, parseImagePreviewMeta]) {
        expect(await parse(blob)).toMatchObject({
          format: brand === 'mif1' ? 'heif' : brand,
          width: 4000,
          height: 3000,
          exif: { Orientation: '6' },
        })
      }
    },
  )
  test.each([
    [0, undefined, 1],
    [1, undefined, 8],
    [2, undefined, 3],
    [3, undefined, 6],
    [0, 0, 4],
    [1, 0, 5],
    [2, 0, 2],
    [3, 0, 7],
    [0, 1, 2],
    [1, 1, 7],
    [2, 1, 4],
    [3, 1, 5],
  ] as const)(
    'rotation %i and mirror %s produce orientation %i',
    (rotation, mirror, expected) => {
      const meta = parseBmffMeta(photo({ rotation, mirror }))
      expect(meta?.width).toBe(4032)
      expect(meta?.exif?.Orientation ?? '1').toBe(String(expected))
    },
  )
  test('never falls back to auxiliary dimensions for broken references', () => {
    expect(parseBmffMeta(photo({ primary: 3 }))).toBeNull()
    expect(parseBmffMeta(photo({ index: 90 }))).toBeNull()
    const sample = photo()
    for (let i = 0; i < sample.byteLength; i++) {
      expect(parseBmffMeta(new DataView(sample.buffer, 0, i))).toBeNull()
    }
  })
})

function inlineExif(target: number, offset = 0) {
  const tiff = new Uint8Array(58)
  // Deliberately stale orientation 3, plus original capture time.
  tiff.set([
    73, 73, 42, 0, 8, 0, 0, 0, 2, 0, 18, 1, 3, 0, 1, 0, 0, 0, 3, 0, 0, 0, 3,
    144, 2, 0, 20, 0, 0, 0, 38, 0, 0, 0,
  ])
  tiff.set(new TextEncoder().encode('2022:03:04 15:06:07'), 38)
  const data = concatBytes(
    uint32(6),
    Uint8Array.of(69, 120, 105, 102, 0, 0),
    tiff,
  )
  const info = box('infe', uint32(0x02000000, 0x00030000, typeCode('Exif'), 0))
  const link = box('cdsc', Uint8Array.of(0, 3, 0, 1, 0, target))
  return concatBytes(
    box('iinf', concatBytes(uint32(0), Uint8Array.of(0, 1), info)),
    box('iref', concatBytes(uint32(0), link)),
    box(
      'iloc',
      uint32(0x01000000, 0x44000001, 0x00030001, 1, offset, data.length),
    ),
    box('idat', data),
  )
}

test('reads only primary item EXIF and keeps the container rotation', async () => {
  const bytes = photo({ extra: inlineExif(2) })
  const file = new File([bytes.buffer as ArrayBuffer], 'portrait.heic')
  expect((await parseImagePreviewMeta(file))?.exif).toEqual({
    Orientation: '6',
  })
  expect((await parseImageMeta(file))?.exif).toEqual({
    Orientation: '6',
    'Date Time Original': '2022:03:04 15:06:07',
  })
  expect(await readCaptureTime(file, new AbortController().signal)).toBe(
    Date.UTC(2022, 2, 4, 15, 6, 7),
  )
})

test('ignores auxiliary or out-of-range EXIF without losing image dimensions', async () => {
  for (const extra of [inlineExif(1), inlineExif(2, 0xffffffff)]) {
    const bytes = photo({ extra })
    const meta = await parseImageMeta(new Blob([bytes.buffer as ArrayBuffer]))
    expect(meta?.width).toBe(4032)
    expect(meta?.exif).toEqual({ Orientation: '6' })
  }
})
