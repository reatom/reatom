import { describe, expect, test } from 'vitest'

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
