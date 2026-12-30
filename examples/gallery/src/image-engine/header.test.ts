import { describe, expect, test, vi } from 'vitest'

import { parseImageMeta, parseImagePreviewMeta } from './header'

describe('parseImageMeta fallback detection', () => {
  test('detects SVG when PNG magic parser fails', async () => {
    const svgText = '<svg width="120" height="80"></svg>'
    const prefix = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x00, 0x01, 0x02, 0x03,
    ])
    const svgBytes = new TextEncoder().encode(svgText)
    const bytes = new Uint8Array(prefix.length + svgBytes.length)
    bytes.set(prefix, 0)
    bytes.set(svgBytes, prefix.length)

    const blob = new Blob([bytes], { type: 'image/svg+xml' })
    const meta = await parseImageMeta(blob)

    expect(meta).toMatchObject({
      format: 'svg',
      width: 120,
      height: 80,
    })
  })

  test('returns null for unrecognizable bytes without safe fallback', async () => {
    const blob = new Blob([
      new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0xde, 0xad]),
    ])
    expect(await parseImageMeta(blob)).toBeNull()
  })
})

test('portrait JPEG retains orientation when extended XMP pushes the frame past 512 KB', async () => {
  const exif = new Uint8Array([
    0xff, 0xd8, 0xff, 0xe1, 0, 34, 69, 120, 105, 102, 0, 0, 73, 73, 42, 0, 8, 0,
    0, 0, 1, 0, 0x12, 1, 3, 0, 1, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 0,
  ])
  const segment = new Uint8Array(65536)
  segment.set([0xff, 0xe1, 0xff, 0xfe])
  const frame = new Uint8Array([
    0xff, 0xc0, 0, 11, 8, 0x0d, 0x8c, 0x12, 0x10, 1, 1, 0x11, 0,
  ])
  const photo = new Blob([exif, ...Array(14).fill(segment), frame])
  for (const parse of [parseImagePreviewMeta, parseImageMeta]) {
    expect(await parse(photo)).toMatchObject({
      width: 4624,
      height: 3468,
      exif: { Orientation: '6' },
    })
  }
})

describe('sparse JPEG headers', () => {
  const soi = new Uint8Array([0xff, 0xd8])
  const xmp = new Uint8Array(65536)
  xmp.set([0xff, 0xe1, 0xff, 0xfe])
  const frame = new Uint8Array([
    0xff, 0xc2, 0, 11, 8, 0, 12, 0, 24, 1, 1, 0x11, 0,
  ])
  const exif = new Uint8Array([
    0xff, 0xe1, 0, 34, 69, 120, 105, 102, 0, 0, 73, 73, 42, 0, 8, 0, 0, 0, 1, 0,
    0x12, 1, 3, 0, 1, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 0,
  ])

  test('skips over 8 MiB of APP segments and reads late EXIF within a small budget', async () => {
    const photo = new Blob([soi, ...Array(140).fill(xmp), exif, frame])
    const slice = vi.spyOn(photo, 'slice')
    for (const parse of [parseImageMeta, parseImagePreviewMeta]) {
      slice.mockClear()
      expect(await parse(photo)).toMatchObject({
        width: 24,
        height: 12,
        isProgressive: true,
        exif: { Orientation: '6' },
      })
      const total = slice.mock.results.reduce(
        (sum, result) => sum + result.value.size,
        0,
      )
      expect(total).toBeLessThan(96 * 1024)
    }
  })

  test('both readers take the first valid EXIF directory across sparse reads', async () => {
    const corrupt = exif.slice()
    corrupt[18] = 100
    const stale = new Uint8Array(1024)
    stale.set(exif)
    new DataView(stale.buffer).setUint16(2, stale.length - 2)
    stale[28] = 3
    const photo = new Blob([soi, corrupt, xmp, exif, stale, frame])
    for (const parse of [parseImageMeta, parseImagePreviewMeta]) {
      expect((await parse(photo))?.exif?.Orientation).toBe('6')
    }
  })

  test('does not use a secondary image after EOI or scan data as a primary frame', async () => {
    for (const marker of [0xd9, 0xda]) {
      const photo = new Blob([soi, new Uint8Array([0xff, marker]), soi, frame])
      expect(await parseImageMeta(photo)).toBeNull()
      const valid = new Blob([
        soi,
        frame,
        new Uint8Array([0xff, marker]),
        soi,
        exif,
      ])
      expect((await parseImagePreviewMeta(valid))?.exif).toBeUndefined()
    }
  })

  test('stops at malformed lengths and truncated segments', async () => {
    for (const length of [0, 1, 255]) {
      const photo = new Blob([
        soi,
        new Uint8Array([0xff, 0xe1, 0, length]),
        frame,
      ])
      expect(await parseImageMeta(photo)).toBeNull()
    }
  })

  test('checks for cancellation after each asynchronous probe', async () => {
    const controller = new AbortController()
    const photo = new Blob([soi, xmp, xmp, frame])
    const read = photo.slice.bind(photo)
    const slice = vi.spyOn(photo, 'slice').mockImplementation((start, end) => {
      if (start) controller.abort()
      return read(start, end)
    })
    await expect(
      parseImagePreviewMeta(photo, { signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' })
    expect(slice).toHaveBeenCalledTimes(2)
  })
})

test('Ultra HDR requires a gain map declaration in primary standard XMP', async () => {
  const soi = new Uint8Array([0xff, 0xd8])
  const frame = new Uint8Array([
    0xff, 0xc0, 0, 11, 8, 0, 12, 0, 24, 1, 1, 0x11, 0,
  ])
  const xmp = (version: string, prefix = 'http://ns.adobe.com/xap/1.0/') => {
    const packet = new TextEncoder().encode(
      prefix +
        '\0' +
        `<rdf:Description xmlns:gm="http://ns.adobe.com/hdr-gain-map/1.0/" ${version}/>`,
    )
    const header = new Uint8Array([0xff, 0xe1, 0, 0])
    new DataView(header.buffer).setUint16(2, packet.length + 2)
    return new Blob([header, packet])
  }
  const mpf = new Uint8Array([0xff, 0xe2, 0, 6, 77, 80, 70, 0])
  const large = new Uint8Array(65536)
  large.set([0xff, 0xe1, 0xff, 0xfe])
  const hdr = xmp("gm:Version = '1.0'")
  for (const parse of [parseImageMeta, parseImagePreviewMeta]) {
    expect(
      (await parse(new Blob([soi, large, mpf, hdr, frame])))?.hasGainMap,
    ).toBe(true)
    for (const extra of [
      mpf,
      xmp('xmp:Version="1.0"'),
      xmp('gm:Version="1.0"', 'http://ns.adobe.com/xmp/extension/'),
    ]) {
      expect(
        (
          await parse(
            new Blob([
              soi,
              extra,
              frame,
              new Uint8Array([0xff, 0xd9]),
              soi,
              hdr,
            ]),
          )
        )?.hasGainMap,
      ).toBeUndefined()
    }
  }
})
