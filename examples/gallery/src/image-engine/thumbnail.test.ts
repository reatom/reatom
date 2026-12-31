import { afterEach, describe, expect, test, vi } from 'vitest'

import * as probe from './bitmapOrientationProbe'
import { extractExifPreviewFromView } from './formats/jpeg'
import * as orientation from './orientation'
import { loadThumbnailWithMeta, revokeThumbnail } from './thumbnail'
import { DEFAULT_QUALITY, type ImageMeta, type ThumbnailResult } from './types'

function stubThumbnailCanvas() {
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      width: number
      height: number
      constructor(width: number, height: number) {
        this.width = width
        this.height = height
      }
      getContext() {
        return {
          fillStyle: '',
          fillRect: () => undefined,
          drawImage: () => undefined,
        }
      }
      convertToBlob() {
        return Promise.resolve(new Blob(['jpeg'], { type: 'image/jpeg' }))
      }
    },
  )
  vi.stubGlobal('URL', {
    createObjectURL: () => 'blob:thumbnail-test',
    revokeObjectURL: () => undefined,
  })
}

describe('loadThumbnailWithMeta generated path', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  test('bakes EXIF orientation into generated thumbnails', async () => {
    stubThumbnailCanvas()

    const bitmap = {
      width: 200,
      height: 100,
      close: () => undefined,
    }
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => bitmap),
    )

    const applySpy = vi
      .spyOn(orientation, 'applyOrientationToImageBitmap')
      .mockImplementation(async () => ({
        width: 100,
        height: 200,
        close: () => undefined,
      }))

    const meta: ImageMeta = {
      width: 200,
      height: 100,
      format: 'webp',
      isProgressive: false,
      hasExifThumbnail: false,
      exif: { Orientation: '6' },
    }

    const result = await loadThumbnailWithMeta(new Blob(['webp']), meta)
    expect(applySpy).toHaveBeenCalledOnce()
    expect(result.source).toBe('generated')
    expect(result.orientationBaked).toBe(true)

    revokeThumbnail(result)
  })

  test('does not bake orientation when ignoreExifOrientation is true', async () => {
    stubThumbnailCanvas()

    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({
        width: 200,
        height: 100,
        close: () => undefined,
      })),
    )

    const applySpy = vi.spyOn(orientation, 'applyOrientationToImageBitmap')

    const meta: ImageMeta = {
      width: 200,
      height: 100,
      format: 'bmp',
      isProgressive: false,
      hasExifThumbnail: false,
      exif: { Orientation: '6' },
    }

    const result = await loadThumbnailWithMeta(new Blob(['bmp']), meta, {
      ignoreExifOrientation: true,
    })
    expect(applySpy).not.toHaveBeenCalled()
    expect(result.orientationBaked).toBeFalsy()

    revokeThumbnail(result)
  })

  test('does not bake RAW parent EXIF orientation into embedded previews', async () => {
    stubThumbnailCanvas()

    const bitmap = {
      width: 3264,
      height: 4912,
      close: () => undefined,
    }
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => bitmap),
    )

    const applySpy = vi.spyOn(orientation, 'applyOrientationToImageBitmap')

    const meta: ImageMeta = {
      width: 4912,
      height: 3264,
      format: 'arw',
      isProgressive: false,
      hasExifThumbnail: true,
      exif: { Orientation: '8' },
      embeddedPreview: { blob: new Blob(['preview'], { type: 'image/jpeg' }) },
    }

    const result = await loadThumbnailWithMeta(new Blob(['raw']), meta)
    expect(applySpy).not.toHaveBeenCalled()
    expect(result.orientationBaked).toBeFalsy()

    revokeThumbnail(result)
  })

  test('does not create an object URL after aborting generated thumbnails', async () => {
    const controller = new AbortController()
    const createObjectURL = vi.fn(() => 'blob:thumbnail-test')
    const close = vi.fn()

    vi.stubGlobal(
      'OffscreenCanvas',
      class {
        width: number
        height: number
        constructor(width: number, height: number) {
          this.width = width
          this.height = height
        }
        getContext() {
          return {
            fillStyle: '',
            fillRect: () => undefined,
            drawImage: () => undefined,
          }
        }
        convertToBlob() {
          controller.abort()
          return Promise.resolve(new Blob(['jpeg'], { type: 'image/jpeg' }))
        }
      },
    )
    vi.stubGlobal('URL', {
      createObjectURL,
      revokeObjectURL: () => undefined,
    })
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({
        width: 200,
        height: 100,
        close,
      })),
    )

    const meta: ImageMeta = {
      width: 200,
      height: 100,
      format: 'bmp',
      isProgressive: false,
      hasExifThumbnail: false,
    }

    await expect(
      loadThumbnailWithMeta(new Blob(['bmp']), meta, {
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ name: 'AbortError' })
    expect(close).toHaveBeenCalledOnce()
    expect(createObjectURL).not.toHaveBeenCalled()
  })

  test('preserves alpha for alpha-capable formats and keeps jpeg otherwise', async () => {
    const fillRect = vi.fn()
    const drawImage = vi.fn()
    const convertToBlob = vi.fn((_options: BlobPropertyBag) =>
      Promise.resolve(new Blob(['thumb'], { type: 'image/jpeg' })),
    )

    vi.stubGlobal(
      'OffscreenCanvas',
      class {
        width: number
        height: number
        constructor(width: number, height: number) {
          this.width = width
          this.height = height
        }
        getContext() {
          return { fillStyle: '', fillRect, drawImage }
        }
        convertToBlob(options: BlobPropertyBag) {
          return convertToBlob(options)
        }
      },
    )
    vi.stubGlobal('URL', {
      createObjectURL: () => 'blob:thumbnail-test',
      revokeObjectURL: () => undefined,
    })
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({
        width: 200,
        height: 100,
        close: () => undefined,
      })),
    )

    const pngMeta: ImageMeta = {
      width: 200,
      height: 100,
      format: 'png',
      isProgressive: false,
      hasExifThumbnail: false,
    }

    const pngResult = await loadThumbnailWithMeta(new Blob(['png']), pngMeta)
    expect(fillRect).not.toHaveBeenCalled()
    expect(drawImage).toHaveBeenCalledOnce()
    expect(convertToBlob).toHaveBeenCalledWith({
      type: 'image/webp',
      quality: DEFAULT_QUALITY,
    })
    revokeThumbnail(pngResult)

    fillRect.mockClear()
    drawImage.mockClear()
    convertToBlob.mockClear()

    const jpegMeta: ImageMeta = {
      ...pngMeta,
      format: 'jpeg',
    }

    const jpegResult = await loadThumbnailWithMeta(new Blob(['jpeg']), jpegMeta)
    expect(fillRect).toHaveBeenCalledOnce()
    expect(convertToBlob).toHaveBeenCalledWith({
      type: 'image/jpeg',
      quality: DEFAULT_QUALITY,
    })
    revokeThumbnail(jpegResult)
  })
})

describe('progressive embedded JPEG previews', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  test('reads the IFD1 orientation independently from the main JPEG', () => {
    const bytes = new Uint8Array([
      0xff, 0xd8, 0xff, 0xe1, 0, 80, 69, 120, 105, 102, 0, 0, 73, 73, 42, 0, 8,
      0, 0, 0, 1, 0, 0x12, 1, 3, 0, 1, 0, 0, 0, 6, 0, 0, 0, 26, 0, 0, 0, 3, 0,
      0x12, 1, 3, 0, 1, 0, 0, 0, 2, 0, 0, 0, 1, 2, 4, 0, 1, 0, 0, 0, 68, 0, 0,
      0, 2, 2, 4, 0, 1, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0xff, 0xd8, 0xff, 0xd9,
    ])
    const preview = extractExifPreviewFromView(new DataView(bytes.buffer))
    expect(preview?.orientation).toBe(2)
    expect(preview?.blob.size).toBe(4)
  })

  test.each([
    { width: 120, height: 160, ifd1: undefined, expected: null },
    { width: 160, height: 120, ifd1: undefined, expected: 6 },
    { width: 160, height: 120, ifd1: 1, expected: null },
    { width: 160, height: 120, ifd1: 2, expected: 2 },
  ])(
    'orients an embedded $width × $height JPEG with IFD1 $ifd1',
    async ({ width, height, ifd1, expected }) => {
      stubThumbnailCanvas()
      const bitmap = { width, height, close: vi.fn() }
      vi.stubGlobal(
        'createImageBitmap',
        vi.fn(async () => bitmap),
      )
      const apply = vi
        .spyOn(orientation, 'applyOrientationToImageBitmap')
        .mockImplementation(async (bitmap) => bitmap)
      const result = await loadThumbnailWithMeta(
        new Blob(),
        {
          width: 4000,
          height: 3000,
          format: 'jpeg',
          isProgressive: false,
          hasExifThumbnail: true,
          exif: { Orientation: '6' },
          embeddedPreview: { blob: new Blob(['preview']), orientation: ifd1 },
        },
        { maxSize: 160 },
      )
      expect(result.source).toBe('exif')
      if (expected === null) expect(apply).not.toHaveBeenCalled()
      else
        expect(apply).toHaveBeenCalledExactlyOnceWith(
          bitmap,
          expect.objectContaining({ value: expected }),
        )
    },
  )

  test.each([false, true])(
    'applies the nested JPEG mirror once when browser orientation is %s',
    async (browserOriented) => {
      stubThumbnailCanvas()
      vi.spyOn(probe, 'browserAppliesExifToBitmaps').mockResolvedValue(
        browserOriented,
      )
      const bitmap = { width: 160, height: 120, close: vi.fn() }
      vi.stubGlobal(
        'createImageBitmap',
        vi.fn(async () => bitmap),
      )
      const apply = vi
        .spyOn(orientation, 'applyOrientationToImageBitmap')
        .mockImplementation(async (bitmap) => bitmap)
      const blob = new Blob([
        new Uint8Array([
          0xff, 0xd8, 0xff, 0xe1, 0, 34, 69, 120, 105, 102, 0, 0, 73, 73, 42, 0,
          8, 0, 0, 0, 1, 0, 0x12, 1, 3, 0, 1, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0,
          0xff, 0xc0, 0, 11, 8, 0, 120, 0, 160, 1, 1, 0x11, 0,
        ]),
      ])
      const result = await loadThumbnailWithMeta(
        new Blob(),
        {
          width: 4000,
          height: 3000,
          format: 'jpeg',
          isProgressive: false,
          hasExifThumbnail: true,
          exif: { Orientation: '2' },
          embeddedPreview: { blob, orientation: 6 },
        },
        { maxSize: 160 },
      )
      expect(result).toMatchObject({ source: 'exif', orientationBaked: true })
      if (browserOriented) expect(apply).not.toHaveBeenCalled()
      else
        expect(apply).toHaveBeenCalledExactlyOnceWith(
          bitmap,
          expect.objectContaining({ value: 2 }),
        )
    },
  )

  test('ignoring orientation skips a preview already stored upright', async () => {
    stubThumbnailCanvas()
    vi.stubGlobal('ImageDecoder', undefined)
    const preview = new Blob(['preview'])
    const close = vi.fn()
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async (blob: Blob) =>
        blob === preview
          ? { width: 120, height: 160, close }
          : { width: 160, height: 120, close: vi.fn() },
      ),
    )
    vi.spyOn(probe, 'browserAppliesExifToBitmaps').mockResolvedValue(false)
    const result = await loadThumbnailWithMeta(
      new Blob(),
      {
        width: 4000,
        height: 3000,
        format: 'jpeg',
        isProgressive: false,
        hasExifThumbnail: true,
        exif: { Orientation: '6' },
        embeddedPreview: { blob: preview, orientation: 1 },
      },
      { maxSize: 160, ignoreExifOrientation: true },
    )
    expect(result).toMatchObject({
      source: 'generated',
      width: 160,
      height: 120,
    })
    expect(close).toHaveBeenCalledOnce()
  })

  test('delivers a small embedded preview before the full decode resolves', async () => {
    stubThumbnailCanvas()
    vi.stubGlobal('ImageDecoder', undefined)
    const embedded = new Blob(['embedded'], { type: 'image/jpeg' })
    let finishDecode!: (bitmap: ImageBitmap) => void
    const fullDecode = new Promise<ImageBitmap>((resolve) => {
      finishDecode = resolve
    })
    const smallBitmap = { width: 160, height: 80, close: vi.fn() }
    const largeBitmap = { width: 400, height: 200, close: vi.fn() }
    const decode = vi.fn((blob: Blob) =>
      blob === embedded ? Promise.resolve(smallBitmap) : fullDecode,
    )
    vi.stubGlobal('createImageBitmap', decode)
    const preview = vi.fn<(value: ThumbnailResult) => void>()
    const meta: ImageMeta = {
      width: 4000,
      height: 2000,
      format: 'jpeg',
      isProgressive: false,
      hasExifThumbnail: true,
      embeddedPreview: { blob: embedded },
    }
    let settled = false
    const thumbnail = loadThumbnailWithMeta(new Blob(['main']), meta, {
      maxSize: 400,
      onPreview: preview,
    }).then((value) => {
      settled = true
      return value
    })
    await vi.waitFor(() => expect(decode).toHaveBeenCalledTimes(2))
    expect(settled).toBe(false)
    expect(preview).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ source: 'exif', width: 160, height: 80 }),
    )
    expect(smallBitmap.close).toHaveBeenCalledOnce()

    finishDecode(largeBitmap as unknown as ImageBitmap)
    expect(await thumbnail).toMatchObject({
      source: 'generated',
      width: 400,
      height: 200,
    })
    expect(preview).toHaveBeenCalledTimes(1)
    expect(largeBitmap.close).toHaveBeenCalledOnce()
  })

  test('revokes the preview when its receiver throws', async () => {
    stubThumbnailCanvas()
    const revoke = vi.spyOn(URL, 'revokeObjectURL')
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({
        width: 160,
        height: 80,
        close: vi.fn(),
      })),
    )
    const meta: ImageMeta = {
      width: 4000,
      height: 2000,
      format: 'jpeg',
      isProgressive: false,
      hasExifThumbnail: true,
      embeddedPreview: { blob: new Blob(['embedded']) },
    }
    await expect(
      loadThumbnailWithMeta(new Blob(['main']), meta, {
        maxSize: 400,
        onPreview: () => {
          throw new Error('preview receiver failed')
        },
      }),
    ).rejects.toThrow('preview receiver failed')
    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:thumbnail-test')
  })
})
