import { clearStack, context, wrap } from '@reatom/core'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { copyImageAsJpegToClipboard } from './copyImage'
import type { ImageMeta } from './image-engine/types'
import type { GalleryImageModel } from './models/contracts'
import { developRawFullSize } from './models/preferences'
import { resolveRawExportBlob } from './rawExport'

vi.mock('./rawExport', { spy: true })

const meta: ImageMeta = {
  width: 8000,
  height: 6000,
  format: 'jpeg',
  isProgressive: false,
  hasExifThumbnail: false,
}

function fakeImage(file: Blob, imageMeta = meta) {
  return {
    source: { name: imageMeta.format === 'arw' ? 'photo.arw' : 'photo.jpg' },
    edits: () => null,
    media: {
      file: () => Promise.resolve(file),
      details: () => ({ meta: () => Promise.resolve(imageMeta) }),
    },
  } as unknown as GalleryImageModel
}

function stubClipboard(supportedMime = 'image/jpeg') {
  let copiedBlob: Blob | undefined
  const write = vi.fn(
    async (items: { data: Record<string, Promise<Blob>> }[]) => {
      copiedBlob = await Object.values(items[0]!.data)[0]
    },
  )
  vi.stubGlobal(
    'ClipboardItem',
    class {
      static supports = (mime: string) => mime === supportedMime
      constructor(public data: Record<string, Promise<Blob>>) {}
    },
  )
  vi.stubGlobal('navigator', { clipboard: { write } })
  return { write, copiedBlob: () => copiedBlob }
}

function stubRaster(width: number, height: number) {
  const close = vi.fn()
  const drawImage = vi.fn()
  const sizes: number[][] = []
  const encode = vi.fn(
    async ({ type }: { type: string }) => new Blob(['encoded'], { type }),
  )
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => ({ width, height, close })),
  )
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      constructor(canvasWidth: number, canvasHeight: number) {
        sizes.push([canvasWidth, canvasHeight])
        // A PNG fallback decodes the JPEG produced by the first canvas.
        width = canvasWidth
        height = canvasHeight
      }
      getContext() {
        return { fillRect: vi.fn(), drawImage }
      }
      convertToBlob = encode
    },
  )
  return { close, drawImage, sizes, encode }
}

beforeEach(() => clearStack())
afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

test('starts the clipboard write synchronously and preserves original JPEG bytes', () =>
  context.start(async () => {
    const clipboard = stubClipboard()
    const file = new Blob(['original jpeg'], { type: 'image/jpeg' })

    const pending = copyImageAsJpegToClipboard(fakeImage(file))
    expect(clipboard.write).toHaveBeenCalledOnce()
    await wrap(pending)

    expect(clipboard.copiedBlob()).toBe(file)
  }))

test.each([
  [8000, 6000, 3840, 3840, 2880],
  [4000, 3000, 1920, 1920, 1440],
  [6000, 8000, 3840, 2880, 3840],
  [2000, 1000, 3840, 2000, 1000],
])(
  'copy bounds %s × %s to %s without changing proportions or upscaling',
  (width, height, longEdge, outputWidth, outputHeight) =>
    context.start(async () => {
      stubClipboard()
      const raster = stubRaster(width, height)
      const file = new Blob(['jpeg'], { type: 'image/jpeg' })

      await wrap(copyImageAsJpegToClipboard(fakeImage(file), longEdge))

      expect(raster.sizes).toEqual([[outputWidth, outputHeight]])
      expect(raster.drawImage).toHaveBeenCalledWith(
        expect.anything(),
        0,
        0,
        outputWidth,
        outputHeight,
      )
      expect(raster.close).toHaveBeenCalledOnce()
    }),
)

test('PNG-only clipboard keeps the selected 4K dimensions', () =>
  context.start(async () => {
    const clipboard = stubClipboard('image/png')
    const raster = stubRaster(9000, 6000)

    await wrap(
      copyImageAsJpegToClipboard(
        fakeImage(new Blob(['jpeg'], { type: 'image/jpeg' })),
        3840,
      ),
    )

    expect(raster.sizes).toEqual([
      [3840, 2560],
      [3840, 2560],
    ])
    expect(clipboard.copiedBlob()?.type).toBe('image/png')
    expect(raster.close).toHaveBeenCalledTimes(2)
  }))

test('full RAW copy fails instead of silently copying an embedded preview', () =>
  context.start(async () => {
    developRawFullSize.set(true)
    const clipboard = stubClipboard()
    const image = fakeImage(new Blob(['raw']), {
      ...meta,
      format: 'arw',
      embeddedPreview: {
        blob: new Blob(['preview']),
        width: 1920,
        height: 1080,
      },
    })
    Object.assign(image.media, {
      viewer: () => ({ rawDevelopedFullSize: async () => null }),
    })
    await expect(copyImageAsJpegToClipboard(image)).rejects.toThrow(
      'Full-resolution RAW development is unavailable',
    )
    expect(clipboard.copiedBlob()).toBeUndefined()
  }))

test('resizes the resolved RAW export and never upscales a smaller preview', () =>
  context.start(async () => {
    stubClipboard()
    const raster = stubRaster(2400, 1600)
    const preview = new Blob(['preview'], { type: 'image/jpeg' })
    vi.mocked(resolveRawExportBlob).mockResolvedValueOnce(preview)

    await wrap(
      copyImageAsJpegToClipboard(
        fakeImage(new Blob(['raw']), { ...meta, format: 'arw' }),
        3840,
      ),
    )

    expect(createImageBitmap).toHaveBeenCalledWith(preview)
    expect(raster.sizes).toEqual([[2400, 1600]])
  }))

test('releases the bitmap and rejects the copy when encoding fails', () =>
  context.start(async () => {
    stubClipboard()
    const raster = stubRaster(8000, 6000)
    raster.encode.mockRejectedValue(new Error('Encoding failed'))

    await expect(
      copyImageAsJpegToClipboard(
        fakeImage(new Blob(['jpeg'], { type: 'image/jpeg' })),
        3840,
      ),
    ).rejects.toThrow('Encoding failed')
    expect(raster.close).toHaveBeenCalledOnce()
  }))
