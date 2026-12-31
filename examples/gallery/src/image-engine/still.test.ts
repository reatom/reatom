import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { expect, test } from 'vitest'

import { parseImagePreviewMeta } from './header'
import { canEditFile } from './still'

const fixtures = join(import.meta.dirname, '../__fixtures__/images/tier-a')

test.for([
  ['exif/Landscape_6.jpg', true],
  ['png/basn6a08.png', true],
  ['web/transparent.png', true],
  ['web/apng.png', false],
  ['webp/lossless1.webp', true],
  ['webp/alpha_filter_0_method_0.webp', true],
  ['web/webp-animated.webp', false],
  ['web/green.avif', true],
  ['web/animated-avif.avif', false],
  ['gif/clock.gif', false],
  ['svg/shapes_and_text.svg', false],
] as const)('%s can be edited: %s', async ([file, still]) => {
  const blob = new Blob([await readFile(join(fixtures, file))])
  const meta = await parseImagePreviewMeta(blob, { filename: file })
  expect(meta).not.toBe(null)
  expect(await canEditFile(blob, meta)).toBe(still)
})

test('finds an animation behind a large text chunk', async () => {
  const file = await readFile(join(fixtures, 'web/apng.png'))
  const text = new Uint8Array(600_012)
  new DataView(text.buffer).setUint32(0, 600_000)
  text.set(new TextEncoder().encode('tEXt'), 4)
  // Behind the signature and the first chunk, "IHDR".
  const blob = new Blob([file.subarray(0, 33), text, file.subarray(33)])
  const meta = await parseImagePreviewMeta(blob)
  expect(meta?.format).toBe('png')
  expect(await canEditFile(blob, meta)).toBe(false)
})
