import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { atom, clearStack, context, peek, sleep, wrap } from '@reatom/core'
import { expect, test, vi } from 'vitest'

import type { ThumbnailResult } from './image-engine'
import * as imageEngine from './image-engine'
import { type Edits, noEdits } from './image-engine/edits'
import * as orientation from './image-engine/orientation'
import { reatomImage } from './reatomImage'

class DecodeRejectingImage {
  decoding: HTMLImageElement['decoding'] = 'auto'
  src = ''
  // Broken file: bytes loaded, no decodable frame.
  complete = true
  naturalWidth = 0
  naturalHeight = 0

  decode(): Promise<void> {
    return Promise.reject(
      new DOMException('The source image cannot be decoded.', 'EncodingError'),
    )
  }
}

test.beforeEach(() => {
  clearStack()
})

test.afterEach(() => {
  vi.unstubAllGlobals()
})

function makeJpegBlob(): Blob {
  return new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], {
    type: 'image/jpeg',
  })
}

test('fullImage treats browser decode failures as unavailable image data', async () => {
  vi.stubGlobal('Image', DecodeRejectingImage)

  await context.start(async () => {
    const image = reatomImage(makeJpegBlob(), 'broken-image')

    await expect(image.viewer()!.fullImage()).resolves.toBeNull()
  })
})

test('full image decodes are serialized to avoid decoder cache pressure', async () => {
  // Chrome rejects `img.decode()` with EncodingError when concurrent decodes
  // overflow the image cache (large photos). This stub fails any decode that
  // overlaps with another one, so the test only passes when decodes run
  // strictly one at a time.
  let inFlightDecodes = 0
  let maxInFlightDecodes = 0

  class ConcurrencyIntolerantImage {
    decoding: HTMLImageElement['decoding'] = 'auto'
    src = ''
    naturalWidth = 100
    naturalHeight = 100
    style = {
      imageOrientation: '',
      removeProperty() {},
    }

    async decode(): Promise<void> {
      inFlightDecodes += 1
      maxInFlightDecodes = Math.max(maxInFlightDecodes, inFlightDecodes)
      const overloaded = inFlightDecodes > 1
      await new Promise((resolve) => setTimeout(resolve, 5))
      inFlightDecodes -= 1
      if (overloaded) {
        throw new DOMException(
          'The source image cannot be decoded.',
          'EncodingError',
        )
      }
    }
  }

  vi.stubGlobal('Image', ConcurrencyIntolerantImage)

  await context.start(async () => {
    const opened = reatomImage(makeJpegBlob(), 'opened-image')
    const preloaded = reatomImage(makeJpegBlob(), 'preloaded-image')

    // The lightbox decodes the opened image and the preloaded neighbor at
    // the same time.
    const [openedImage, preloadedImage] = await wrap(
      Promise.all([
        opened.viewer()!.fullImage(),
        preloaded.viewer()!.fullImage(),
      ]),
    )

    expect(maxInFlightDecodes).toBe(1)
    expect(openedImage).not.toBeNull()
    expect(preloadedImage).not.toBeNull()
  })
})

test('a cancelled decode that never settles does not block the next original', async () => {
  let started = 0
  vi.stubGlobal(
    'Image',
    class {
      decoding = 'auto'
      src = ''
      naturalWidth = 100
      naturalHeight = 100
      style = { imageOrientation: '', removeProperty() {} }
      decode = () =>
        started++ ? Promise.resolve() : new Promise<void>(() => {})
    },
  )
  await context.start(async () => {
    const closed = reatomImage(makeJpegBlob(), 'closed-image')
    const next = reatomImage(makeJpegBlob(), 'next-image')
    closed
      .viewer()!
      .fullImage()
      .catch(() => {})
    await wrap(vi.waitFor(() => expect(started).toBe(1)))
    closed.dispose()
    await expect(next.viewer()!.fullImage()).resolves.toBeTruthy()
  })
})

test('fullImage keeps a loaded image when full-size decode fails under cache pressure', async () => {
  class CachePressureImage {
    decoding: HTMLImageElement['decoding'] = 'auto'
    src = ''
    complete = true
    naturalWidth = 9000
    naturalHeight = 6000
    style = {
      imageOrientation: '',
      removeProperty() {},
    }

    decode(): Promise<void> {
      return Promise.reject(
        new DOMException(
          'The source image cannot be decoded.',
          'EncodingError',
        ),
      )
    }
  }

  vi.stubGlobal('Image', CachePressureImage)

  await context.start(async () => {
    const image = reatomImage(makeJpegBlob(), 'pressured-image')

    await expect(image.viewer()!.fullImage()).resolves.not.toBeNull()
  })
})

test('thumbnail reuses larger cache on shrink and keeps old url while upgrading', async () => {
  let createCount = 0
  const revokeObjectURL = vi.fn()
  vi.stubGlobal('URL', {
    createObjectURL: () => {
      createCount += 1
      return `blob:thumbnail-${createCount}`
    },
    revokeObjectURL,
  })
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
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => ({
      width: 1200,
      height: 800,
      close() {},
    })),
  )
  vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue({
    width: 1200,
    height: 800,
    format: 'jpeg',
    isProgressive: false,
    hasExifThumbnail: false,
  })

  await context.start(async () => {
    const target = atom(300, 'test.thumbnailTarget')
    const priority = atom<'off' | 'high' | 'background'>(
      'high',
      'test.previewPriority',
    )
    const image = reatomImage(makeJpegBlob(), 'thumbnail-cache', {
      thumbnailTargetSize: target,
      previewLoadPriority: priority,
    })

    const first = await wrap(image.thumbnail())
    expect(first.url).toBe('blob:thumbnail-1')
    expect(peek(image.thumbnailLongEdge)).toBe(300)

    target.set(200)
    const reused = await wrap(image.thumbnail())
    expect(reused).toBe(first)
    expect(createCount).toBe(1)
    expect(revokeObjectURL).not.toHaveBeenCalled()

    let upgradeResolve: ((result: ThumbnailResult) => void) | null = null
    const upgradePromise = new Promise<ThumbnailResult>((resolve) => {
      upgradeResolve = resolve
    })
    const loadSpy = vi
      .spyOn(imageEngine, 'loadThumbnailWithMeta')
      .mockImplementationOnce(async () => upgradePromise)

    target.set(600)
    const upgradeRead = wrap(image.thumbnail())
    await wrap(Promise.resolve())

    expect(image.thumbnail.data()?.url).toBe('blob:thumbnail-1')
    expect(revokeObjectURL).not.toHaveBeenCalled()

    upgradeResolve!({
      url: 'blob:thumbnail-2',
      width: 600,
      height: 400,
      source: 'generated',
    })
    const upgraded = await upgradeRead
    expect(upgraded.url).toBe('blob:thumbnail-2')
    expect(image.thumbnail.data()?.url).toBe('blob:thumbnail-2')
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:thumbnail-1')
    expect(peek(image.thumbnailLongEdge)).toBe(600)

    loadSpy.mockRestore()
  })
})

test('thumbnail survives subscriber disconnect and is revoked on dispose', async () => {
  let createCount = 0
  const revokeObjectURL = vi.fn()
  vi.stubGlobal('URL', {
    createObjectURL: () => {
      createCount += 1
      return `blob:thumbnail-${createCount}`
    },
    revokeObjectURL,
  })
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
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => ({
      width: 1200,
      height: 800,
      close() {},
    })),
  )
  vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue({
    width: 1200,
    height: 800,
    format: 'jpeg',
    isProgressive: false,
    hasExifThumbnail: false,
  })

  await context.start(async () => {
    const target = atom(300, 'test.thumbnailTarget')
    const priority = atom<'off' | 'high' | 'background'>(
      'high',
      'test.previewPriority',
    )
    const image = reatomImage(makeJpegBlob(), 'thumbnail-disconnect', {
      thumbnailTargetSize: target,
      previewLoadPriority: priority,
    })

    const stop = image.thumbnail.data.subscribe(() => {})
    const first = await wrap(image.thumbnail())
    expect(first.url).toBe('blob:thumbnail-1')

    stop()
    await wrap(Promise.resolve())

    expect(revokeObjectURL).not.toHaveBeenCalled()
    expect(image.thumbnail.data()?.url).toBe('blob:thumbnail-1')

    const reused = await wrap(image.thumbnail())
    expect(reused).toBe(first)
    expect(createCount).toBe(1)

    image.dispose()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:thumbnail-1')
    expect(image.thumbnail.data()).toBeUndefined()
  })
})

test.each([null, { width: 800, height: 600, zoom: 1 }])(
  'sizedImage uses native decoding without metadata for target %j',
  async (target) => {
    class NativeImage {
      src = ''
      naturalWidth = 100
      naturalHeight = 100
      style = { imageOrientation: '', removeProperty() {} }
      decode = vi.fn(async () => {})
    }
    vi.stubGlobal('Image', NativeImage)
    vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue(null)
    await context.start(async () => {
      const image = reatomImage(makeJpegBlob(), 'small-image', {
        readDisplayTarget: () => target,
        readSizedImageActive: () => true,
      })

      const original = await wrap(image.viewer()!.sizedImage())
      expect(original).toBeInstanceOf(NativeImage)
      expect(original).toBe(image.viewer()!.fullImage.data())
      image.dispose()
    })
  },
)

test('sizedImage upgrades monotonically and clears on deactivation', async () => {
  class FakeCanvas {
    width = 0
    height = 0
    tabIndex = -1
    setAttribute() {}
    style = {}
    getContext: (type: string) => unknown = () => null
  }

  class FakeBitmapRenderer {
    transferFromImageBitmap() {}
  }

  const createImageBitmapMock = vi.fn(
    async (
      _source: unknown,
      options?: { resizeWidth?: number; resizeHeight?: number },
    ) => ({
      width: options?.resizeWidth ?? 1200,
      height: options?.resizeHeight ?? 800,
      close() {},
    }),
  )
  vi.stubGlobal('createImageBitmap', createImageBitmapMock)

  vi.stubGlobal('document', {
    createElement: () => {
      const canvas = new FakeCanvas()
      canvas.getContext = (type: string) =>
        type === 'bitmaprenderer' ? new FakeBitmapRenderer() : null
      return canvas
    },
  })

  vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue({
    width: 6000,
    height: 4000,
    format: 'jpeg',
    isProgressive: false,
    hasExifThumbnail: false,
  })

  vi.stubGlobal('window', {
    innerWidth: 1920,
    innerHeight: 1080,
    devicePixelRatio: 1,
    screen: { width: 1920 },
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    matchMedia: vi.fn(() => ({
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  })

  await context.start(async () => {
    const active = atom(true, 'test.sizedImageActive')
    const target = atom(
      { width: 1200, height: 800, zoom: 1 },
      'test.sizedImageTarget',
    )

    const image = reatomImage(makeJpegBlob(), 'sized-image', {
      readDisplayTarget: () => target(),
      readSizedImageActive: () => active(),
      readBitmapDecodePriority: () => 'current',
    })

    const viewer = image.viewer()!
    const firstCanvas = await wrap(viewer.sizedImage())
    expect(firstCanvas).toBeTruthy()
    if (!firstCanvas) throw new Error('Expected the first sized canvas')

    const firstLongEdge = peek(viewer.sizedImageLongEdge)
    expect(firstLongEdge).toBeGreaterThan(0)

    const decodeCount = createImageBitmapMock.mock.calls.length
    target.set({ width: 800, height: 600, zoom: 1 })
    const reusedCanvas = await wrap(viewer.sizedImage())
    expect(reusedCanvas).toBe(firstCanvas)
    expect(firstCanvas.width).toBeGreaterThan(0)
    expect(createImageBitmapMock).toHaveBeenCalledTimes(decodeCount)

    target.set({ width: 2400, height: 1600, zoom: 2 })
    const upgradedCanvas = await wrap(viewer.sizedImage())
    expect(upgradedCanvas).toBeTruthy()
    expect(peek(viewer.sizedImageLongEdge)).toBeGreaterThanOrEqual(
      firstLongEdge,
    )

    let finishOriginal!: () => void
    let originalStarted!: () => void
    const started = new Promise<void>((resolve) => {
      originalStarted = resolve
    })
    vi.stubGlobal(
      'Image',
      class {
        src = ''
        decoding = 'auto'
        style = {}
        decode() {
          originalStarted()
          return new Promise<void>((resolve) => {
            finishOriginal = resolve
          })
        }
      },
    )
    target.set({ width: 6000, height: 4000, zoom: 5 })
    const originalRequest = viewer.sizedImage()
    await wrap(started)
    expect(peek(viewer.sizedImageArtifact)).toBe(upgradedCanvas)
    expect(upgradedCanvas!.width).toBeGreaterThan(0)
    finishOriginal()
    expect(await wrap(originalRequest)).toBe(viewer.fullImage.data())
    expect(peek(viewer.sizedImageArtifact)).toBeNull()
    expect(viewer.fullImage.data()).toBeTruthy()

    active.set(false)
    expect(await wrap(viewer.sizedImage())).toBeNull()
    // clearSizedImage zeroes the previous canvas in place; lightbox must not
    // paint that wiped node from stale `.data()` (use artifact / size checks).
    expect(firstCanvas.width).toBe(0)

    active.set(true)
    target.set({ width: 1200, height: 800, zoom: 1 })
    const returningCanvas = await wrap(viewer.sizedImage())
    expect(returningCanvas!.width).toBeGreaterThan(0)
    image.deactivate()
    expect(image.viewer()).toBeNull()
    expect(returningCanvas!.width).toBe(0)
    expect(peek(viewer.sizedImageArtifact)).toBeNull()
    image.dispose()
  })
})

test('aborted full image keeps its decode slot until the browser settles', async () => {
  let finishFirst!: () => void
  let startedFirst!: () => void
  const started = new Promise<void>((resolve) => {
    startedFirst = resolve
  })
  let calls = 0
  class DelayedImage {
    src = ''
    decoding = 'auto'
    style = {}
    decode() {
      calls += 1
      if (calls > 1) return Promise.resolve()
      startedFirst()
      return new Promise<void>((resolve) => {
        finishFirst = resolve
      })
    }
  }
  vi.stubGlobal('Image', DelayedImage)
  await context.start(async () => {
    const first = reatomImage(makeJpegBlob(), 'cancelled-decode')
    const second = reatomImage(makeJpegBlob(), 'next-decode')
    const cancelled = first
      .viewer()!
      .fullImage()
      .catch(() => null)
    await wrap(started)
    first.viewer()!.fullImage.abort('navigation')
    const next = second.viewer()!.fullImage()
    await wrap(new Promise((resolve) => setTimeout(resolve, 10)))
    const callsBeforeSettlement = calls
    finishFirst()
    await wrap(Promise.all([cancelled, next]))
    expect(callsBeforeSettlement).toBe(1)
    expect(calls).toBe(2)
  })
})

test('a cancelled browser decode that never settles cannot block later originals', async () => {
  vi.useFakeTimers()
  try {
    const started = Promise.withResolvers<void>()
    let calls = 0
    vi.stubGlobal(
      'Image',
      class {
        src = ''
        style = {}
        decode() {
          if (++calls > 1) return Promise.resolve()
          started.resolve()
          return new Promise<void>(() => {})
        }
      },
    )
    await context.start(async () => {
      const first = reatomImage(makeJpegBlob(), 'abandoned')
      const next = reatomImage(makeJpegBlob(), 'next')
      void first
        .viewer()!
        .fullImage()
        .catch(() => null)
      await wrap(started.promise)
      first.deactivate()
      const original = next.viewer()!.fullImage()
      await wrap(vi.advanceTimersByTimeAsync(2000))
      expect(calls).toBe(2)
      expect(await wrap(original)).not.toBeNull()
      first.dispose()
      next.dispose()
    })
  } finally {
    vi.useRealTimers()
  }
})

test('dispose revokes object URLs that were never replaced', async () => {
  vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue({
    width: 1200,
    height: 800,
    format: 'jpeg',
    isProgressive: false,
    hasExifThumbnail: false,
  })
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:full-image')
  const revokeObjectURL = vi
    .spyOn(URL, 'revokeObjectURL')
    .mockImplementation(() => undefined)

  try {
    await context.start(async () => {
      const image = reatomImage(makeJpegBlob(), 'leaky-urls')

      const viewer = image.viewer()!
      const url = await wrap(viewer.fullImageUrl())
      expect(url).toBe('blob:full-image')
      expect(revokeObjectURL).not.toHaveBeenCalled()

      image.dispose()
      expect(image.viewer()).toBeNull()

      expect(revokeObjectURL).toHaveBeenCalledWith('blob:full-image')
      expect(viewer.fullImageUrl.data()).toBeUndefined()
    })
  } finally {
    vi.restoreAllMocks()
  }
})

test('disconnecting the viewer revokes its display URL and a later connection gets a fresh viewer', () =>
  context.start(async () => {
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', {
      createObjectURL: () => 'blob:shown',
      revokeObjectURL,
    })
    const image = reatomImage(makeJpegBlob(), 'viewer-reconnect')
    const stop = image.viewer.subscribe()
    const viewer = image.viewer()!
    expect(await wrap(viewer.fullImageUrl())).toBe('blob:shown')
    expect(image.viewer()).toBe(viewer)
    stop()
    await wrap(sleep())
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:shown')
    expect(image.viewer()).not.toBe(viewer)
    expect(await wrap(image.viewer()!.fullImageUrl())).toBe('blob:shown')
    image.dispose()
    expect(revokeObjectURL).toHaveBeenCalledTimes(2)
  }))

test('sizedImage decodes again when the EXIF orientation preference changes', async () => {
  class FakeCanvas {
    width = 0
    height = 0
    setAttribute() {}
    style = {}
    getContext(type: string) {
      return type === 'bitmaprenderer' ? { transferFromImageBitmap() {} } : null
    }
  }

  const createImageBitmapMock = vi.fn(
    async (
      _source: unknown,
      options?: { resizeWidth?: number; resizeHeight?: number },
    ) => ({
      width: options?.resizeWidth ?? 1200,
      height: options?.resizeHeight ?? 800,
      close() {},
    }),
  )
  vi.stubGlobal('createImageBitmap', createImageBitmapMock)
  vi.stubGlobal('document', { createElement: () => new FakeCanvas() })
  vi.stubGlobal('window', {
    innerWidth: 1920,
    innerHeight: 1080,
    devicePixelRatio: 1,
    screen: { width: 1920 },
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    matchMedia: vi.fn(() => ({
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  })
  vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue({
    width: 6000,
    height: 4000,
    format: 'jpeg',
    isProgressive: false,
    hasExifThumbnail: false,
    exif: { Orientation: '3' },
  })
  vi.spyOn(orientation, 'applyOrientationToImageBitmap').mockImplementation(
    async (bitmap) => bitmap,
  )

  try {
    await context.start(async () => {
      const ignoreOrientation = atom(false, 'test.ignoreOrientation')
      const image = reatomImage(makeJpegBlob(), 'orientation-toggle', {
        readDisplayTarget: () => ({ width: 1200, height: 800, zoom: 1 }),
        readSizedImageActive: () => true,
        readIgnoreExifOrientation: () => ignoreOrientation(),
      })

      const orientedCanvas = await wrap(image.viewer()!.sizedImage())
      expect(orientedCanvas).toBeTruthy()
      const decodesBeforeToggle = createImageBitmapMock.mock.calls.length

      ignoreOrientation.set(true)
      const ignoringCanvas = await wrap(image.viewer()!.sizedImage())

      expect(ignoringCanvas).toBeTruthy()
      expect(ignoringCanvas).not.toBe(orientedCanvas)
      expect(createImageBitmapMock.mock.calls.length).toBeGreaterThan(
        decodesBeforeToggle,
      )
    })
  } finally {
    vi.restoreAllMocks()
  }
})

test('off-priority and unmeasured thumbnails defer file IO', async () => {
  const getFile = vi.fn().mockResolvedValue(makeJpegBlob())
  const parse = vi
    .spyOn(imageEngine, 'parseImagePreviewMeta')
    .mockResolvedValue({
      width: 1200,
      height: 800,
      format: 'jpeg',
      isProgressive: false,
      hasExifThumbnail: false,
    })
  const load = vi
    .spyOn(imageEngine, 'loadThumbnailWithMeta')
    .mockResolvedValue({
      url: 'blob:admitted',
      width: 300,
      height: 200,
      source: 'generated',
    })
  try {
    await context.start(async () => {
      const priority = atom<'off' | 'high' | 'background'>('off')
      const target = atom(0)
      const image = reatomImage(
        { getFile } as unknown as FileSystemFileHandle,
        'admission',
        {
          previewLoadPriority: priority,
          thumbnailTargetSize: target,
        },
      )
      const result = image.thumbnail()
      await wrap(new Promise((resolve) => setTimeout(resolve, 0)))
      expect(getFile).not.toHaveBeenCalled()
      priority.set('high')
      await wrap(new Promise((resolve) => setTimeout(resolve, 0)))
      expect(getFile).not.toHaveBeenCalled()
      target.set(300)
      await wrap(result)
      expect(getFile).toHaveBeenCalledTimes(1)
      expect(parse).toHaveBeenCalledTimes(1)
      expect(load).toHaveBeenCalledTimes(1)
      image.dispose()
    })
  } finally {
    vi.restoreAllMocks()
  }
})

test('dispose aborts an active thumbnail and disposes its late artifact', async () => {
  let finish!: (result: ThumbnailResult) => void
  let started!: () => void
  const loading = new Promise<void>((resolve) => {
    started = resolve
  })
  let decodeSignal!: AbortSignal
  vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue({
    width: 1200,
    height: 800,
    format: 'jpeg',
    isProgressive: false,
    hasExifThumbnail: false,
  })
  vi.spyOn(imageEngine, 'loadThumbnailWithMeta').mockImplementation(
    (_file, _meta, options) => {
      decodeSignal = options!.signal!
      started()
      return new Promise<ThumbnailResult>((resolve) => {
        finish = resolve
      })
    },
  )
  const revoke = vi
    .spyOn(imageEngine, 'revokeThumbnail')
    .mockImplementation(() => {})
  try {
    await context.start(async () => {
      const image = reatomImage(makeJpegBlob(), 'disposed-active')
      const result = image.thumbnail().catch(() => null)
      await wrap(loading)
      image.dispose()
      expect(decodeSignal.aborted).toBe(true)
      const artifact: ThumbnailResult = {
        url: 'blob:late',
        width: 300,
        height: 200,
        source: 'generated',
      }
      finish(artifact)
      await wrap(result)
      await wrap(new Promise((resolve) => setTimeout(resolve, 0)))
      expect(revoke).toHaveBeenCalledWith(artifact)
      expect(image.thumbnail.data()).toBeUndefined()
      expect(image.thumbnailLongEdge()).toBe(0)
    })
  } finally {
    vi.restoreAllMocks()
  }
})

test('queued thumbnails promote in their image context when leases release outside Reatom', async () => {
  const { acquireThumbnailSlot, maxParallelThumbnails } =
    await import('./models/thumbnailConcurrency')
  const active = await Promise.all(
    Array.from({ length: maxParallelThumbnails }, () =>
      acquireThumbnailSlot(new AbortController().signal),
    ),
  )
  active.forEach((lease) => lease.start())
  vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue({
    width: 1200,
    height: 800,
    format: 'jpeg',
    isProgressive: false,
    hasExifThumbnail: false,
  })
  const load = vi
    .spyOn(imageEngine, 'loadThumbnailWithMeta')
    .mockResolvedValue({
      url: 'blob:queued',
      width: 300,
      height: 200,
      source: 'generated',
    })
  vi.spyOn(imageEngine, 'revokeThumbnail').mockImplementation(() => {})
  try {
    await context.start(async () => {
      const priority = atom<'off' | 'high' | 'background'>('background')
      const first = reatomImage(new File(['a'], 'a.jpg'), 'queued-a', {
        previewLoadPriority: atom<'off' | 'high' | 'background'>('background'),
      })
      const promoted = reatomImage(new File(['b'], 'b.jpg'), 'queued-b', {
        previewLoadPriority: priority,
      })
      const firstResult = first.thumbnail()
      const promotedResult = promoted.thumbnail()
      priority.set('high')
      expect(load).not.toHaveBeenCalled()
      // Native decoder completion can release a lease outside any Reatom frame.
      setTimeout(() => active[0]!.release(), 0)
      await wrap(Promise.all([firstResult, promotedResult]))
      expect(load.mock.calls.map(([file]) => (file as File).name)).toEqual([
        'b.jpg',
        'a.jpg',
      ])
      first.dispose()
      promoted.dispose()
    })
  } finally {
    active.forEach((lease) => lease.release())
    vi.restoreAllMocks()
  }
})

test('dispose aborts sized-image production and clears a canvas returned late', async () => {
  const resize = await import('./image-engine/resizeBitmap')
  let finish!: (canvas: HTMLCanvasElement) => void
  let started!: () => void
  const loading = new Promise<void>((resolve) => {
    started = resolve
  })
  let decodeSignal!: AbortSignal
  vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue({
    width: 6000,
    height: 4000,
    format: 'jpeg',
    isProgressive: false,
    hasExifThumbnail: false,
  })
  vi.spyOn(resize, 'decodeBlobToCanvas').mockImplementation(
    (_blob, _target, _meta, _ignore, signal) => {
      decodeSignal = signal!
      started()
      return new Promise<HTMLCanvasElement>((resolve) => {
        finish = resolve
      })
    },
  )
  try {
    await context.start(async () => {
      const image = reatomImage(makeJpegBlob(), 'disposed-sized', {
        readDisplayTarget: () => ({ width: 1200, height: 800, zoom: 1 }),
        readSizedImageActive: () => true,
      })
      const viewer = image.viewer()!
      const result = viewer.sizedImage().catch(() => null)
      await wrap(loading)
      image.dispose()
      expect(image.viewer()).toBeNull()
      expect(decodeSignal.aborted).toBe(true)
      const canvas = { width: 1200, height: 800 } as HTMLCanvasElement
      finish(canvas)
      await wrap(result)
      await wrap(new Promise((resolve) => setTimeout(resolve, 0)))
      expect(canvas.width).toBe(0)
      expect(canvas.height).toBe(0)
      expect(viewer.sizedImage.data()).toBeUndefined()
      expect(viewer.sizedImageArtifact()).toBeNull()
    })
  } finally {
    vi.restoreAllMocks()
  }
})

test('disposing an untouched image does not activate any lazy producer', async () => {
  const getFile = vi.fn().mockResolvedValue(makeJpegBlob())
  const previewMeta = vi.spyOn(imageEngine, 'parseImagePreviewMeta')
  const meta = vi.spyOn(imageEngine, 'parseImageMeta')
  const thumbnail = vi.spyOn(imageEngine, 'loadThumbnailWithMeta')
  const decode = vi.fn()
  vi.stubGlobal(
    'Image',
    class {
      decode = decode
    },
  )
  try {
    await context.start(async () => {
      const image = reatomImage(
        { getFile } as unknown as FileSystemFileHandle,
        'untouched',
        {
          readDisplayTarget: () => ({ width: 1200, height: 800, zoom: 1 }),
          readSizedImageActive: () => true,
        },
      )
      image.dispose()
      await wrap(new Promise((resolve) => setTimeout(resolve, 0)))
      expect(getFile).not.toHaveBeenCalled()
      expect(previewMeta).not.toHaveBeenCalled()
      expect(meta).not.toHaveBeenCalled()
      expect(thumbnail).not.toHaveBeenCalled()
      expect(decode).not.toHaveBeenCalled()
    })
  } finally {
    vi.restoreAllMocks()
  }
})

test('deactivate retains the exact thumbnail and metadata while releasing display URLs', async () => {
  const artifact: ThumbnailResult = {
    url: 'blob:retained-thumb',
    width: 300,
    height: 200,
    source: 'generated',
  }
  class DisplayImage {
    src = ''
    decoding = 'async'
    style = {}
    decode = async () => {}
  }
  vi.stubGlobal('Image', DisplayImage)
  const getFile = vi.fn(async () => makeJpegBlob())
  const parseMeta = vi
    .spyOn(imageEngine, 'parseImagePreviewMeta')
    .mockResolvedValue({
      width: 1200,
      height: 800,
      format: 'jpeg',
      isProgressive: false,
      hasExifThumbnail: false,
    })
  const decode = vi
    .spyOn(imageEngine, 'loadThumbnailWithMeta')
    .mockResolvedValue(artifact)
  const revoke = vi
    .spyOn(imageEngine, 'revokeThumbnail')
    .mockImplementation(() => {})
  const revokeObjectURL = vi.fn()
  vi.stubGlobal('URL', {
    createObjectURL: () => 'blob:display',
    revokeObjectURL,
  })
  try {
    await context.start(async () => {
      const image = reatomImage(
        { getFile } as unknown as FileSystemFileHandle,
        'warm-route',
      )
      expect(await wrap(image.thumbnail())).toBe(artifact)
      expect(await wrap(image.viewer()!.fullImageUrl())).toBe('blob:display')
      const viewer = image.viewer()!
      const display = await wrap(viewer.fullImage())
      expect(display?.src).toBe('blob:display')
      image.deactivate()
      expect(image.viewer()).toBeNull()
      expect(display?.src).toBe('')
      expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:display')
      expect(revoke).not.toHaveBeenCalled()
      expect(image.thumbnail.data()).toBe(artifact)
      image.activate()
      expect(await wrap(image.thumbnail())).toBe(artifact)
      expect(getFile).toHaveBeenCalledTimes(1)
      expect(parseMeta).toHaveBeenCalledTimes(1)
      expect(decode).toHaveBeenCalledTimes(1)
      expect(image.viewer()).not.toBe(viewer)
      expect(await wrap(image.viewer()!.fullImageUrl())).toBe('blob:display')
      image.dispose()
      expect(revoke).toHaveBeenCalledExactlyOnceWith(artifact)
      image.dispose()
      expect(revoke).toHaveBeenCalledTimes(1)
    })
  } finally {
    vi.restoreAllMocks()
  }
})

test('deactivate cancels an unfinished thumbnail, releases its late result, and allows retry', async () => {
  let finish!: (result: ThumbnailResult) => void
  let started!: () => void
  const loading = new Promise<void>((resolve) => {
    started = resolve
  })
  let signal!: AbortSignal
  const late: ThumbnailResult = {
    url: 'blob:late-inactive',
    width: 300,
    height: 200,
    source: 'generated',
  }
  const retry: ThumbnailResult = { ...late, url: 'blob:retry' }
  vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue({
    width: 1200,
    height: 800,
    format: 'jpeg',
    isProgressive: false,
    hasExifThumbnail: false,
  })
  const decode = vi
    .spyOn(imageEngine, 'loadThumbnailWithMeta')
    .mockImplementationOnce((_file, _meta, options) => {
      signal = options!.signal!
      started()
      return new Promise<ThumbnailResult>((resolve) => {
        finish = resolve
      })
    })
    .mockResolvedValue(retry)
  const revoke = vi
    .spyOn(imageEngine, 'revokeThumbnail')
    .mockImplementation(() => {})
  try {
    await context.start(async () => {
      const image = reatomImage(makeJpegBlob(), 'inactive-pending')
      const pending = image.thumbnail().catch(() => null)
      await wrap(loading)
      image.deactivate()
      expect(signal.aborted).toBe(true)
      finish(late)
      await wrap(pending)
      await wrap(new Promise((resolve) => setTimeout(resolve, 0)))
      expect(revoke).toHaveBeenCalledWith(late)
      image.activate()
      expect(await wrap(image.thumbnail())).toBe(retry)
      expect(decode).toHaveBeenCalledTimes(2)
      image.dispose()
    })
  } finally {
    vi.restoreAllMocks()
  }
})

test('a mounted pending observer cannot restart thumbnail IO until explicit activation', async () => {
  let started!: () => void
  let finish!: (result: ThumbnailResult) => void
  const loading = new Promise<void>((resolve) => {
    started = resolve
  })
  const result: ThumbnailResult = {
    url: 'blob:reactivated',
    width: 300,
    height: 200,
    source: 'generated',
  }
  vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue({
    width: 1200,
    height: 800,
    format: 'jpeg',
    isProgressive: false,
    hasExifThumbnail: false,
  })
  const load = vi
    .spyOn(imageEngine, 'loadThumbnailWithMeta')
    .mockImplementationOnce(() => {
      started()
      return new Promise<ThumbnailResult>((resolve) => {
        finish = resolve
      })
    })
    .mockResolvedValue(result)
  vi.spyOn(imageEngine, 'revokeThumbnail').mockImplementation(() => {})
  try {
    await context.start(async () => {
      const image = reatomImage(makeJpegBlob(), 'inactive-observer')
      const unsubscribe = image.thumbnail.pending.subscribe(() => {})
      const pending = image.thumbnail().catch(() => null)
      await wrap(loading)
      image.deactivate()
      await wrap(new Promise((resolve) => setTimeout(resolve, 0)))
      expect(load).toHaveBeenCalledTimes(1)
      finish({ ...result, url: 'blob:late-inactive-observer' })
      await wrap(pending)
      await wrap(new Promise((resolve) => setTimeout(resolve, 0)))
      expect(load).toHaveBeenCalledTimes(1)
      image.activate()
      expect(await wrap(image.thumbnail())).toBe(result)
      expect(load).toHaveBeenCalledTimes(2)
      unsubscribe()
      image.dispose()
    })
  } finally {
    vi.restoreAllMocks()
  }
})

test('deactivation immediately clears a pending native image source before decode settles', async () => {
  let started!: () => void
  let finish!: () => void
  const loading = new Promise<void>((resolve) => {
    started = resolve
  })
  const candidates: Array<{ src: string }> = []
  vi.stubGlobal(
    'Image',
    class {
      src = ''
      decoding = 'async'
      style = {}
      constructor() {
        candidates.push(this)
      }
      decode() {
        started()
        return new Promise<void>((resolve) => {
          finish = resolve
        })
      }
    },
  )
  vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue({
    width: 1200,
    height: 800,
    format: 'jpeg',
    isProgressive: false,
    hasExifThumbnail: false,
  })
  try {
    await context.start(async () => {
      const image = reatomImage(makeJpegBlob(), 'pending-native-source')
      const viewer = image.viewer()!
      const pending = viewer.fullImage().catch(() => null)
      await wrap(loading)
      expect(candidates[0]!.src).not.toBe('')
      image.deactivate()
      expect(image.viewer()).toBeNull()
      expect(candidates[0]!.src).toBe('')
      finish()
      await wrap(pending)
      await wrap(new Promise((resolve) => setTimeout(resolve, 0)))
      expect(viewer.fullImage.data()).toBeUndefined()
      image.dispose()
      expect(image.viewer()).toBeNull()
    })
  } finally {
    vi.restoreAllMocks()
  }
})

test('details keep one metadata query, which deactivation aborts and activation resumes', async () => {
  const signals: AbortSignal[] = []
  const details = { width: 6, height: 4, exif: { Make: 'Fuji' } }
  const parse = vi
    .spyOn(imageEngine, 'parseImageMeta')
    .mockImplementation((_blob, options) => {
      signals.push(options!.signal!)
      return signals.length === 1
        ? new Promise(() => {})
        : Promise.resolve(details as unknown as imageEngine.ImageMeta)
    })
  try {
    await context.start(async () => {
      const onMetaChange = vi.fn()
      const image = reatomImage(makeJpegBlob(), 'details', { onMetaChange })
      const { meta } = image.details()
      const stop = image.details.subscribe()
      const aborted = meta().catch((error: Error) => error.name)
      await wrap(vi.waitFor(() => expect(parse).toHaveBeenCalledTimes(1)))

      image.deactivate()
      expect(signals[0]!.aborted).toBe(true)
      expect(await wrap(aborted)).toBe('AbortError')
      expect(image.details().meta).toBe(meta)

      image.activate()
      expect(await wrap(image.details().meta())).toBe(details)
      expect(onMetaChange).toHaveBeenCalledWith(details, undefined)
      stop()
      // A new observer finds the completed query, not a new one.
      image.details.subscribe()()
      expect(image.details().meta).toBe(meta)
      expect(meta.data()).toBe(details)
      expect(parse).toHaveBeenCalledTimes(2)

      image.dispose()
      expect(image.details().meta).toBe(meta)
    })
  } finally {
    vi.restoreAllMocks()
  }
})

test('file info starts one read, resumes after deactivation and survives a failure', async () => {
  await context.start(async () => {
    const file = new File(['abc'], 'a.jpg', { type: 'image/jpeg' })
    const pending: Array<PromiseWithResolvers<File>> = []
    const getFile = vi.fn(() => {
      const request = Promise.withResolvers<File>()
      pending.push(request)
      return request.promise
    })
    const handle = { getFile } as unknown as FileSystemFileHandle
    const settle = () => wrap(new Promise((resolve) => setTimeout(resolve, 0)))

    const image = reatomImage(handle, 'info')
    const seen: Array<number | undefined> = []
    const stop = image.fileInfo.subscribe((info) => seen.push(info?.size))
    expect(getFile).toHaveBeenCalledTimes(1)

    image.deactivate()
    pending[0]!.resolve(file)
    await settle()
    expect(image.fileInfo()).toBeNull()

    image.activate()
    const resumed = image.file()
    expect(getFile).toHaveBeenCalledTimes(2)
    pending[1]!.resolve(file)
    await wrap(resumed)
    await settle()
    expect(image.fileInfo()).toMatchObject({ name: 'a.jpg', size: 3 })
    expect(await wrap(image.file())).toBe(file)
    expect(getFile).toHaveBeenCalledTimes(2)
    expect(seen).toEqual([undefined, 3])
    stop()
    image.dispose()

    const broken = reatomImage(handle, 'broken-info')
    expect(broken.fileInfo()).toBeNull()
    pending[2]!.reject(new Error('gone'))
    await settle()
    expect(broken.fileInfo()).toBeNull()
    await wrap(expect(broken.file()).rejects.toThrow('gone'))
    broken.dispose()
  })
})

test('a file read aborted at completion does not publish its file info', async () => {
  await context.start(async () => {
    const stale = Promise.withResolvers<File>()
    const getFile = vi
      .fn()
      .mockReturnValueOnce(stale.promise)
      .mockResolvedValue(new File(['ab'], 'a.jpg'))
    const image = reatomImage(
      { getFile } as unknown as FileSystemFileHandle,
      'aborted-info',
    )
    const stop = image.fileInfo.subscribe()
    const first = image.file().catch((error: Error) => error.name)
    const deactivate = wrap(() => image.deactivate())
    stale.resolve(new File(['a'], 'a.jpg'))
    queueMicrotask(deactivate)
    expect(await wrap(first)).toBe('AbortError')
    expect(image.fileInfo()).toBeNull()

    image.activate()
    await wrap(image.file())
    await wrap(new Promise((resolve) => setTimeout(resolve, 0)))
    expect(image.fileInfo()?.size).toBe(2)
    stop()
    image.dispose()
  })
})

test('RAW zoom and export share the uncapped development without a covering canvas', () =>
  context.start(async () => {
    const raw = await wrap(import('./image-engine/formats/rawDevelop'))
    const meta = {
      format: 'arw' as const,
      width: 6000,
      height: 4000,
      isProgressive: false,
      hasExifThumbnail: false,
      embeddedPreview: { blob: makeJpegBlob(), width: 1920, height: 1280 },
    }
    using _preview = vi
      .spyOn(imageEngine, 'parseImagePreviewMeta')
      .mockResolvedValue(meta)
    using _details = vi
      .spyOn(imageEngine, 'parseImageMeta')
      .mockResolvedValue(meta)
    const developed = { blob: makeJpegBlob(), width: 6000, height: 4000 }
    using develop = vi
      .spyOn(raw, 'developRawToJpegBlob')
      .mockResolvedValue(developed)
    vi.stubGlobal(
      'Image',
      class {
        style = {}
        decode = async () => {}
      },
    )
    const zoom = atom(1, 'zoom')
    const image = reatomImage(new Blob(['raw']), 'sony.arw', {
      readDisplayTarget: () => ({
        width: 900 * zoom(),
        height: 600 * zoom(),
        zoom: zoom(),
      }),
      readSizedImageActive: () => true,
    })
    const viewer = image.viewer()!
    const displayed = await wrap(viewer.rawDevelopedImage())
    expect(displayed).toBeTruthy()
    for (const scale of [1, 3, 8, 2]) {
      zoom.set(scale)
      expect(await wrap(viewer.sizedImage())).toBeNull()
      expect(await wrap(viewer.rawDevelopedImage())).toBe(displayed)
    }
    expect(await wrap(viewer.rawDevelopedFullSize())).toBe(developed)
    expect(develop).toHaveBeenCalledOnce()
    expect(develop.mock.calls[0]![1]?.maxDimension).toBeUndefined()
    image.dispose()
  }))

test('a recipe does not change the thumbnail of an animated file', () =>
  context.start(async () => {
    const load = vi
      .spyOn(imageEngine, 'loadThumbnailWithMeta')
      .mockResolvedValue({
        url: 'blob:thumbnail',
        width: 100,
        height: 100,
        source: 'generated',
      })
    const file = new Blob([
      await wrap(
        readFile(
          join(import.meta.dirname, '__fixtures__/images/tier-a/web/apng.png'),
        ),
      ),
    ])
    const image = reatomImage(file, 'replaced-file', {
      readEdits: () => ({ ...noEdits, exposure: 40 }),
    })
    await wrap(image.thumbnail())
    expect(load.mock.lastCall![1]?.format).toBe('png')
    expect(load.mock.lastCall![2]?.edits).toBe(null)
    image.dispose()
  }))

test('dragging a slider renders one thumbnail, for the last value', () =>
  context.start(async () => {
    vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue({
      width: 300,
      height: 200,
      format: 'jpeg',
      isProgressive: false,
      hasExifThumbnail: false,
    })
    vi.spyOn(imageEngine, 'revokeThumbnail').mockReturnValue()
    const load = vi
      .spyOn(imageEngine, 'loadThumbnailWithMeta')
      .mockImplementation(async (_blob, _meta, options) => ({
        url: `blob:exposure ${options?.edits?.exposure ?? 0}`,
        width: 300,
        height: 200,
        source: 'generated',
      }))
    const edits = atom<Edits | null>(null, 'test.edits')
    const image = reatomImage(makeJpegBlob(), 'edited-thumbnail', {
      readEdits: edits,
    })
    const stop = image.thumbnail.data.subscribe()
    expect((await wrap(image.thumbnail())).url).toBe('blob:exposure 0')
    for (const exposure of [10, 20, 30, 40]) {
      edits.set({ ...noEdits, exposure })
      await wrap(sleep(5))
    }
    // The plain thumbnail stays on screen until the new one is ready.
    expect(image.thumbnail.data()?.url).toBe('blob:exposure 0')
    expect((await wrap(image.thumbnail())).url).toBe('blob:exposure 40')
    expect(load).toHaveBeenCalledTimes(2)
    stop()
    image.dispose()
  }))

test('a HEIC bitmap rejection falls back to native image decoding', async () => {
  const resize = await import('./image-engine/resizeBitmap')
  const decode = vi
    .spyOn(resize, 'decodeBlobToCanvas')
    .mockRejectedValueOnce(
      new DOMException('Bitmap codec unavailable', 'InvalidStateError'),
    )
  const parse = vi
    .spyOn(imageEngine, 'parseImagePreviewMeta')
    .mockResolvedValue({
      width: 6000,
      height: 4000,
      format: 'heic',
      isProgressive: false,
      hasExifThumbnail: false,
    })
  class NativeImage {
    src = ''
    style = {}
    async decode() {}
  }
  vi.stubGlobal('Image', NativeImage)
  try {
    await context.start(async () => {
      const file = new File(['test'], 'photo.heic', { type: 'image/heic' })
      const image = reatomImage(file, file.name, {
        readDisplayTarget: () => ({ width: 900, height: 600, zoom: 1 }),
        readSizedImageActive: () => true,
      })
      const viewer = image.viewer()!
      const result = await wrap(viewer.sizedImage())
      expect(decode).toHaveBeenCalledOnce()
      expect(result).toBeInstanceOf(NativeImage)
      expect(result).toBe(viewer.fullImage.data())
      image.dispose()
    })
  } finally {
    decode.mockRestore()
    parse.mockRestore()
  }
})
