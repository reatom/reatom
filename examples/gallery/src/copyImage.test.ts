import { clearStack, context, wrap } from '@reatom/core'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { copyImageToClipboard, estimateCopyBytes } from './copyImage'
import { exportEditedImage } from './editExport'
import { noEdits } from './image-engine/edits'
import type { ImageMeta } from './image-engine/types'
import type { GalleryImageModel } from './models/contracts'
import { developRawFullSize } from './models/preferences'
import { resolveRawExportBlob } from './rawExport'

vi.mock('./editExport', () => ({ exportEditedImage: vi.fn() }))
vi.mock('./rawExport', { spy: true })

const meta: ImageMeta = {
  width: 8000,
  height: 6000,
  format: 'jpeg',
  isProgressive: false,
  hasExifThumbnail: false,
}

function fakeImage(file: Blob, imageMeta = meta) {
  const details = {
    meta: Object.assign(
      vi.fn(async () => imageMeta),
      { data: () => imageMeta },
    ),
  }
  return {
    source: { name: `photo.${imageMeta.format}` },
    edits: () => null,
    media: {
      fileInfo: () => ({ type: file.type }),
      file: () => Promise.resolve(file),
      details: vi.fn(() => details),
    },
  } as unknown as GalleryImageModel
}

function stubClipboard(supportedMime = 'image/jpeg') {
  let copiedBlob: Blob | undefined
  const write = vi.fn(
    async (items: { data: Record<string, Promise<Blob>> }[]) => {
      if (!(supportedMime in items[0]!.data))
        throw new Error('Unsupported type')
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
  const fillRect = vi.fn()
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
      }
      getContext() {
        return { fillRect, drawImage }
      }
      convertToBlob = encode
    },
  )
  return { close, drawImage, sizes, encode, fillRect }
}

beforeEach(() => clearStack())
afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

test('starts the clipboard write synchronously and preserves original JPEG bytes', () =>
  context.start(async () => {
    const clipboard = stubClipboard()
    const file = new Blob([new Uint8Array(8_000_000)], { type: 'image/jpeg' })

    const pending = copyImageToClipboard(fakeImage(file))
    expect(clipboard.write).toHaveBeenCalledOnce()
    await wrap(pending)

    expect(clipboard.copiedBlob()).toBe(file)
  }))

test.each([
  [8000, 6000, 3840, 3840, 2880],
  [8256, 5504, 2560, 2560, 1707],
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

      const image = fakeImage(file)
      await wrap(copyImageToClipboard(image, longEdge))

      expect(image.media.details().meta).not.toHaveBeenCalled()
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
      copyImageToClipboard(
        fakeImage(new Blob(['jpeg'], { type: 'image/jpeg' })),
        3840,
      ),
    )

    expect(raster.sizes).toEqual([[3840, 2560]])
    expect(clipboard.copiedBlob()?.type).toBe('image/png')
    expect(raster.close).toHaveBeenCalledOnce()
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
    await expect(copyImageToClipboard(image)).rejects.toThrow(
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
      copyImageToClipboard(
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
      copyImageToClipboard(
        fakeImage(new Blob(['jpeg'], { type: 'image/jpeg' })),
        3840,
      ),
    ).rejects.toThrow('Encoding failed')
    expect(raster.close).toHaveBeenCalledOnce()
  }))

test.each(['image/png', 'image/webp', 'image/tiff', 'image/x-nikon-nef'])(
  'writes %s without decoding or waiting for metadata',
  (type) =>
    context.start(async () => {
      const clipboard = stubClipboard(type)
      const file = new Blob(['original'], { type })
      const image = fakeImage(file, {
        ...meta,
        format: type.includes('nef') ? 'nef' : 'unknown',
      })
      await wrap(copyImageToClipboard(image))
      expect(clipboard.copiedBlob()).toBe(file)
      expect(image.media.details).not.toHaveBeenCalled()
    }),
)

test('blocks full JPEG copy before reading or rasterizing on a PNG-only browser', () =>
  context.start(async () => {
    const clipboard = stubClipboard('image/png')
    const raster = stubRaster(6000, 4000)
    const image = fakeImage(new Blob(['jpeg'], { type: 'image/jpeg' }))
    const read = vi.spyOn(image.media, 'file')
    await expect(copyImageToClipboard(image)).rejects.toThrow(
      'Download the original',
    )
    expect(read).not.toHaveBeenCalled()
    expect(clipboard.write).not.toHaveBeenCalled()
    expect(raster.encode).not.toHaveBeenCalled()
  }))

test('a rejected JPEG write never retries as full-resolution PNG', () =>
  context.start(async () => {
    const clipboard = stubClipboard()
    vi.spyOn(ClipboardItem, 'supports').mockReturnValue(true)
    clipboard.write.mockRejectedValueOnce(new Error('Rejected'))
    const raster = stubRaster(6000, 4000)
    await expect(
      copyImageToClipboard(fakeImage(new Blob(['jpeg']))),
    ).rejects.toThrow('Rejected')
    expect(clipboard.write).toHaveBeenCalledOnce()
    expect(raster.encode).not.toHaveBeenCalled()
  }))

test('does not convert when permission is denied', () =>
  context.start(async () => {
    const clipboard = stubClipboard()
    clipboard.write.mockRejectedValueOnce(
      new DOMException('Denied', 'NotAllowedError'),
    )
    const raster = stubRaster(6000, 4000)
    await expect(
      copyImageToClipboard(fakeImage(new Blob(['jpeg']))),
    ).rejects.toThrow('Denied')
    expect(clipboard.write).toHaveBeenCalledOnce()
    expect(raster.encode).not.toHaveBeenCalled()
  }))

test.each(['raf', 'cr3', 'rw2', 'nef', 'dng', 'pef'] as const)(
  'uses the developed %s JPEG directly after native rejection',
  (format) =>
    context.start(async () => {
      const clipboard = stubClipboard()
      const jpeg = new Blob(['developed'], { type: 'image/jpeg' })
      vi.mocked(resolveRawExportBlob).mockResolvedValueOnce(jpeg)
      const image = fakeImage(new Blob(['raw']), { ...meta, format })
      await wrap(copyImageToClipboard(image))
      expect(image.media.details().meta).toHaveBeenCalledOnce()
      expect(clipboard.copiedBlob()).toBe(jpeg)
      expect(clipboard.write).toHaveBeenCalledTimes(2)
    }),
)

test('estimates resized PNGs without upscaling or decoding the JPEG', () => {
  stubClipboard('image/png')
  const image = fakeImage(new Blob(['original'], { type: 'image/jpeg' }))
  Object.assign(image.media, { width: () => 4000, height: () => 3000 })
  expect(estimateCopyBytes(image, 2560)).toBe(2560 * 1920 * 1.5)
  expect(estimateCopyBytes(image, 5000)).toBe(4000 * 3000 * 1.5)
  expect(image.media.details).not.toHaveBeenCalled()
})

test('copies the rendered film instead of decoding the RAW again', () =>
  context.start(async () => {
    const { copiedBlob } = stubClipboard('image/png')
    const image = fakeImage(new Blob(['raw']), { ...meta, format: 'arw' })
    const film = new Blob(['film'], { type: 'image/png' })
    await wrap(copyImageToClipboard(image, undefined, film))
    expect(copiedBlob()).toBe(film)
  }))

test('starts a full edited copy during the click and writes the rendered PNG', () =>
  context.start(async () => {
    const clipboard = stubClipboard('image/png')
    const image = fakeImage(new Blob(['original'], { type: 'image/jpeg' }))
    const rendered = new Blob(['edited'], { type: 'image/png' })
    Object.assign(image, { edits: () => ({ ...noEdits, exposure: 20 }) })
    vi.mocked(exportEditedImage).mockResolvedValueOnce(rendered)
    const pending = copyImageToClipboard(image)
    expect(clipboard.write).toHaveBeenCalledOnce()
    await wrap(pending)
    expect(exportEditedImage).toHaveBeenCalledWith(image, {
      type: 'image/png',
      maxLongEdge: undefined,
    })
    expect(clipboard.copiedBlob()).toBe(rendered)
  }))

test('copy preserves an animated PNG that replaced an edited photo', () =>
  context.start(async () => {
    const clipboard = stubClipboard('image/png')
    const file = new Blob(['animation'], { type: 'image/png' })
    const image = fakeImage(file, { ...meta, format: 'png' })
    Object.assign(image, { edits: () => ({ ...noEdits, exposure: 20 }) })
    vi.mocked(exportEditedImage).mockResolvedValueOnce(null)
    await wrap(copyImageToClipboard(image))
    expect(clipboard.copiedBlob()).toBe(file)
  }))
