import {
  clearStack,
  computed,
  context,
  createMemStorage,
  isConnected,
  peek,
  withLocalStorage,
  wrap,
} from '@reatom/core'
import { expect, test, vi } from 'vitest'

import { createMockDirHandle } from '../__fixtures__/fixtureLoader'
import { createMockImage, mockFolderTree } from '../__fixtures__/mockData'
import type { ThumbnailResult } from '../image-engine'
import * as imageEngine from '../image-engine'
import * as media from '../reatomImage'
import { loadGalleryState } from '../shared/testSetup'
import {
  currentImages,
  resetGallerySession,
  selectImage,
  visibleImages,
} from './collection'
import { sortField } from './filters'
import { openFolder, resetOpenedFolder } from './folderOpen'
import { activeGalleryScope, galleryView } from './galleryScope'
import { reatomGalleryImage } from './image'
import { lightboxImage } from './lightboxState'
import { thumbnailCacheMB } from './preferences'
import { bindBackgroundPreviewLoader } from './previewLoad'
import {
  acquireThumbnailSlot,
  maxParallelThumbnails,
} from './thumbnailConcurrency'
import { viewMode } from './view'

test('background loading advances past a failed image without activating every candidate', async () => {
  clearStack()
  vi.useFakeTimers()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue({
    width: 1200,
    height: 800,
    format: 'jpeg',
    isProgressive: false,
    hasExifThumbnail: false,
  })
  const load = vi
    .spyOn(imageEngine, 'loadThumbnailWithMeta')
    .mockRejectedValueOnce(new Error('broken image'))
    .mockResolvedValue({
      url: 'blob:background',
      width: 192,
      height: 128,
      source: 'generated',
    })
  vi.spyOn(imageEngine, 'revokeThumbnail').mockImplementation(() => {})
  try {
    await context.start(async () => {
      loadGalleryState({
        tree: {
          ...mockFolderTree,
          images: [
            createMockImage({ name: 'a.jpg' }),
            createMockImage({ name: 'b.jpg' }),
          ],
          children: [],
          imageCount: 2,
        },
      })
      viewMode.setList()
      const images = currentImages()
      const stop = bindBackgroundPreviewLoader()
      try {
        await wrap(vi.advanceTimersByTimeAsync(20))
        expect(load).toHaveBeenCalledTimes(2)
        expect(peek(images[1]!.media.thumbnailLongEdge)).toBeGreaterThan(0)
        await wrap(vi.advanceTimersByTimeAsync(60_000))
        expect(load).toHaveBeenCalledTimes(2)
        expect(images.map((image) => image.previewLoadPriority())).toEqual([
          'off',
          'off',
        ])
      } finally {
        stop()
        resetGallerySession()
      }
    })
  } finally {
    vi.useRealTimers()
    vi.restoreAllMocks()
  }
})

// The loader picks a photo and waits a few microtasks. The grid can claim the
// photo at any of them.
test.each([0, 1, 2, 3, 4, 5, 6, 7])(
  'a photo that becomes visible at microtask %i of the background loader stays visible',
  async (turn) => {
    clearStack()
    vi.useFakeTimers()
    vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue(null)
    vi.spyOn(imageEngine, 'loadThumbnailWithMeta').mockResolvedValue({
      url: 'blob:visible',
      width: 192,
      height: 128,
      source: 'generated',
    })
    vi.spyOn(imageEngine, 'revokeThumbnail').mockImplementation(() => {})
    try {
      await context.start(async () => {
        loadGalleryState({ tree: mockFolderTree })
        viewMode.setList()
        const [first] = currentImages()
        const stop = bindBackgroundPreviewLoader()
        try {
          await wrap(Promise.resolve())
          vi.advanceTimersByTime(1)
          let step = Promise.resolve()
          for (let i = 0; i < turn; i++) step = step.then(() => {})
          step.then(wrap(() => first!.previewLoadPriority.set('high')))
          await wrap(vi.advanceTimersByTimeAsync(100))
          expect(first!.previewLoadPriority()).toBe('high')
        } finally {
          stop()
          resetGallerySession()
        }
      })
    } finally {
      vi.useRealTimers()
      vi.restoreAllMocks()
    }
  },
)

test('background waits for visible work and stops on unmount', async () => {
  clearStack()
  vi.useFakeTimers()
  vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue({
    width: 1200,
    height: 800,
    format: 'jpeg',
    isProgressive: false,
    hasExifThumbnail: false,
  })
  let finishVisible!: (value: ThumbnailResult) => void
  let finishBackground!: (value: ThumbnailResult) => void
  const visible = new Promise<ThumbnailResult>((resolve) => {
    finishVisible = resolve
  })
  const background = new Promise<ThumbnailResult>((resolve) => {
    finishBackground = resolve
  })
  const result: ThumbnailResult = {
    url: 'blob:preview',
    width: 192,
    height: 128,
    source: 'generated',
  }
  const load = vi
    .spyOn(imageEngine, 'loadThumbnailWithMeta')
    .mockReturnValueOnce(visible)
    .mockReturnValueOnce(background)
  vi.spyOn(imageEngine, 'revokeThumbnail').mockImplementation(() => {})
  try {
    await context.start(async () => {
      loadGalleryState({
        tree: {
          ...mockFolderTree,
          images: Array.from({ length: 65 }, (_, name) =>
            createMockImage({ name: `${name}.jpg` }),
          ),
          children: [],
          imageCount: 65,
        },
      })
      viewMode.setList()
      const images = currentImages()
      images.at(-1)!.previewLoadPriority.set('high')
      const stop = bindBackgroundPreviewLoader()
      try {
        await wrap(vi.advanceTimersByTimeAsync(20))
        expect(load).toHaveBeenCalledTimes(1)
        expect(images[0]!.previewLoadPriority()).toBe('off')
        finishVisible(result)
        await wrap(vi.advanceTimersByTimeAsync(20))
        expect(load).toHaveBeenCalledTimes(2)
        expect(images[0]!.previewLoadPriority()).toBe('background')
        stop()
        finishBackground(result)
        await wrap(vi.advanceTimersByTimeAsync(20))
        expect(images[0]!.previewLoadPriority()).toBe('off')
        expect(images[1]!.media.thumbnailLongEdge()).toBe(0)
        expect(load).toHaveBeenCalledTimes(2)
      } finally {
        stop()
        finishVisible(result)
        finishBackground(result)
        resetGallerySession()
      }
    })
  } finally {
    vi.useRealTimers()
    vi.restoreAllMocks()
  }
})

test('visible thumbnails load in grid order as soon as the models exist, without any view', async () => {
  clearStack()
  vi.useFakeTimers()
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
      url: 'blob:visible',
      width: 192,
      height: 128,
      source: 'generated',
    })
  vi.spyOn(imageEngine, 'revokeThumbnail').mockImplementation(() => {})
  try {
    await context.start(async () => {
      const names = Array.from(
        { length: maxParallelThumbnails * 2 },
        (_, index) => `${index}.jpg`,
      )
      loadGalleryState({
        tree: {
          ...mockFolderTree,
          images: names.map((name) => createMockImage({ name })),
          children: [],
          imageCount: names.length,
        },
      })
      viewMode.setList()
      const stopVisibleImages = visibleImages.subscribe()
      const images = visibleImages()
      try {
        await wrap(vi.advanceTimersByTimeAsync(20))
        const loadedNames = load.mock.calls.map(([file]) => (file as File).name)
        expect(loadedNames).toEqual(images.map((image) => image.source.name))
        expect(
          images.every((image) => image.previewLoadPriority() === 'high'),
        ).toBe(true)

        stopVisibleImages()
        await wrap(vi.advanceTimersByTimeAsync(0))
        expect(
          images.every((image) => image.previewLoadPriority() === 'off'),
        ).toBe(true)
      } finally {
        stopVisibleImages()
        resetGallerySession()
      }
    })
  } finally {
    vi.useRealTimers()
    vi.restoreAllMocks()
  }
})

test('a large folder releases distant media but reuses thumbnails on scroll back', async () => {
  clearStack()
  vi.useFakeTimers()
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
    setTimeout(() => callback(performance.now()), 16),
  )
  vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue({
    width: 1200,
    height: 800,
    format: 'jpeg',
    isProgressive: false,
    hasExifThumbnail: false,
  })
  const load = vi
    .spyOn(imageEngine, 'loadThumbnailWithMeta')
    .mockImplementation(async (file) => ({
      url: `blob:${(file as File).name}`,
      width: 192,
      height: 128,
      source: 'generated',
    }))
  const revoke = vi
    .spyOn(imageEngine, 'revokeThumbnail')
    .mockImplementation(() => {})
  const create = vi.spyOn(media, 'reatomImage')
  try {
    await context.start(async () => {
      withLocalStorage.storageAtom.set(
        createMemStorage({ name: 'largeFolder' }),
      )
      loadGalleryState({
        tree: {
          ...mockFolderTree,
          images: Array.from({ length: 1300 }, (_, i) =>
            createMockImage({ name: `${i}.jpg` }),
          ),
          children: [],
          imageCount: 1300,
        },
      })
      viewMode.setList()
      const first = currentImages()[0]!
      selectImage(first)
      expect(create).not.toHaveBeenCalled()
      const range = galleryView()!.previewRange
      range.set({ start: 0, end: 10 })
      const stop = bindBackgroundPreviewLoader()
      try {
        await wrap(vi.advanceTimersByTimeAsync(20))
        expect(load).toHaveBeenCalledTimes(1)
        await wrap(vi.advanceTimersByTimeAsync(160))
        expect(load.mock.calls.length).toBeGreaterThan(1)
        expect(load.mock.calls.length).toBeLessThan(12)
        await wrap(vi.advanceTimersByTimeAsync(5000))
        expect(load).toHaveBeenCalledTimes(74)
        expect(create).toHaveBeenCalledTimes(74)
        const oldQuery = first.media.thumbnail
        const preview = first.media.thumbnailArtifact()
        const read = vi.spyOn(first.source.fileHandle, 'getFile')
        range.set({ start: 1200, end: 1210 })
        await wrap(vi.advanceTimersByTimeAsync(5000))
        expect(load).toHaveBeenCalledTimes(74 + 10 + 64 * 2)
        // This isolated loader has no foreground subscriber, so it fills
        // the ten mounted items before prefetching the closest neighbors.
        expect(
          load.mock.calls.slice(84, 88).map(([file]) => (file as File).name),
        ).toEqual(
          [1210, 1199, 1211, 1198].map(
            (index) => currentImages()[index]!.source.name,
          ),
        )
        expect(revoke).not.toHaveBeenCalled()
        range.set({ start: 0, end: 10 })
        await wrap(vi.advanceTimersByTimeAsync(80))
        expect(currentImages()[0]).toBe(first)
        expect(first.selected()).toBe(true)
        expect(first.media.thumbnail).not.toBe(oldQuery)
        expect(first.media.display.thumbnail()).toBe(preview)
        // The grid reads orientation synchronously when the <img> reconnects.
        expect(first.media.thumbnailMeta.data()?.format).toBe('jpeg')
        expect(first.media.display.isRawPipeline()).toBe(false)
        expect(first.media.display.sizeLabel()).toBe('1.0 KB')
        first.previewLoadPriority.set('high')
        await wrap(first.media.thumbnail())
        await wrap(first.media.thumbnailMeta())
        expect(read).not.toHaveBeenCalled()
        expect(load).toHaveBeenCalledTimes(74 + 10 + 64 * 2)

        // Lowering the limit evicts the distant range without another scroll.
        thumbnailCacheMB.set(0)
        await wrap(vi.advanceTimersByTimeAsync(0))
        expect(revoke).toHaveBeenCalledTimes(10 + 64 * 2)
        expect(first.media.display.thumbnail()).toBe(preview)
        stop()
        const calls = load.mock.calls.length
        await wrap(vi.advanceTimersByTimeAsync(1000))
        expect(load).toHaveBeenCalledTimes(calls)
      } finally {
        stop()
        resetGallerySession()
      }
      await wrap(vi.advanceTimersByTimeAsync(0))
      expect(revoke).toHaveBeenCalledTimes(74 + 10 + 64 * 2)
      expect(new Set(revoke.mock.calls.map(([item]) => item.url)).size).toBe(
        load.mock.calls.length,
      )
    })
  } finally {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  }
})

test('background revisits an unfinished foreground image after its demand disappears', async () => {
  clearStack()
  vi.useFakeTimers()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue({
    width: 1200,
    height: 800,
    format: 'jpeg',
    isProgressive: false,
    hasExifThumbnail: false,
  })
  let finishBackground!: (value: ThumbnailResult) => void
  const background = new Promise<ThumbnailResult>((resolve) => {
    finishBackground = resolve
  })
  const artifact: ThumbnailResult = {
    url: 'blob:revisited',
    width: 192,
    height: 128,
    source: 'generated',
  }
  const load = vi
    .spyOn(imageEngine, 'loadThumbnailWithMeta')
    .mockRejectedValueOnce(new Error('foreground failed'))
    .mockReturnValueOnce(background)
    .mockResolvedValue(artifact)
  vi.spyOn(imageEngine, 'revokeThumbnail').mockImplementation(() => {})
  try {
    await context.start(async () => {
      loadGalleryState({
        tree: {
          ...mockFolderTree,
          images: ['a-foreground', 'b-background'].map((name) =>
            createMockImage({ name: `${name}.jpg` }),
          ),
          children: [],
          imageCount: 2,
        },
      })
      viewMode.setList()
      const images = currentImages()
      images[0]!.previewLoadPriority.set('high')
      const stop = bindBackgroundPreviewLoader()
      try {
        await wrap(vi.advanceTimersByTimeAsync(20))
        expect(load).toHaveBeenCalledTimes(2)
        images[0]!.previewLoadPriority.set('off')
        finishBackground(artifact)
        await wrap(vi.advanceTimersByTimeAsync(40))
        expect(images[0]!.media.thumbnailLongEdge()).toBeGreaterThan(0)
        expect(load).toHaveBeenCalledTimes(3)
      } finally {
        stop()
        finishBackground(artifact)
        resetGallerySession()
      }
    })
  } finally {
    vi.useRealTimers()
    vi.restoreAllMocks()
  }
})

test('progressive scans decode multiple previews in parallel before enumeration completes', async () => {
  clearStack()
  vi.useFakeTimers()
  let now = 0
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.stubGlobal('showDirectoryPicker', vi.fn())
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
    setTimeout(() => callback(now), 16),
  )
  vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue({
    width: 1200,
    height: 800,
    format: 'jpeg',
    isProgressive: false,
    hasExifThumbnail: false,
  })
  const finishes: Array<(result: ThumbnailResult) => void> = []
  const load = vi
    .spyOn(imageEngine, 'loadThumbnailWithMeta')
    .mockImplementation(
      () => new Promise<ThumbnailResult>((resolve) => finishes.push(resolve)),
    )
  vi.spyOn(imageEngine, 'revokeThumbnail').mockImplementation(() => {})
  let resumeEnumeration!: () => void
  const enumerationGate = new Promise<void>((resolve) => {
    resumeEnumeration = resolve
  })
  const root = Object.assign(createMockDirHandle('Progressive'), {
    values: async function* () {
      for (let index = 0; index < 4; index++) {
        now += 20
        yield createMockImage({ name: `${index}.jpg` }).fileHandle
      }
      await enumerationGate
      now += 20
      yield createMockImage({ name: 'last.jpg' }).fileHandle
    },
  })
  const artifact: ThumbnailResult = {
    url: 'blob:early-preview',
    width: 192,
    height: 128,
    source: 'generated',
  }
  try {
    await context.start(async () => {
      viewMode.setList()
      const stop = visibleImages.subscribe()
      const scan = openFolder(root)
      try {
        await wrap(vi.advanceTimersByTimeAsync(200))
        expect(openFolder.pending()).toBe(1)
        expect(visibleImages()).toHaveLength(4)
        // Decoders overlap: no job has resolved, yet multiple jobs have started.
        expect(load.mock.calls.length).toBeGreaterThanOrEqual(2)
        const first = visibleImages()[0]!
        finishes[0]!(artifact)
        await wrap(vi.advanceTimersByTimeAsync(0))
        expect(first.media.thumbnail.data()?.url).toBe(artifact.url)
        expect(visibleImages()[1]!.media.thumbnail.pending()).toBe(1)
        expect(openFolder.pending()).toBe(1)

        resumeEnumeration()
        await wrap(vi.advanceTimersByTimeAsync(100))
        await wrap(scan)
        expect(visibleImages()).toHaveLength(5)
        expect(visibleImages()[0]).toBe(first)
        expect(first.media.thumbnail.data()?.url).toBe(artifact.url)
      } finally {
        resumeEnumeration()
        stop()
        resetOpenedFolder()
        for (const finish of finishes) finish(artifact)
        await wrap(scan.catch(() => null))
        await wrap(vi.advanceTimersByTimeAsync(0))
      }
    })
  } finally {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  }
})

test('reading sort keys does not allocate the image pipeline', async () => {
  clearStack()
  const create = vi.fn()
  vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue({
    width: 1200,
    height: 800,
    format: 'jpeg',
    isProgressive: false,
    hasExifThumbnail: false,
  })
  try {
    await context.start(async () => {
      const file = createMockImage({ name: 'photo.jpg', size: 8192 })
      const image = reatomGalleryImage(
        { ...file, fileInfo: undefined },
        { onLoad: create },
      )
      const info = computed(() => image.readFileInfo(), 'test.info')
      const area = computed(() => image.readArea(), 'test.area')
      const stopInfo = info.subscribe()
      const stopArea = area.subscribe()
      try {
        await wrap(
          vi.waitFor(
            wrap(() => {
              expect(info()?.size).toBe(8192)
              expect(area()).toBe(960000)
            }),
          ),
        )
        expect(create).not.toHaveBeenCalled()
      } finally {
        stopInfo()
        stopArea()
        image.dispose()
      }
    })
  } finally {
    vi.restoreAllMocks()
  }
})

test.each(['deactivate', 'dispose'] as const)(
  'queued sort keys stop on %s',
  async (stop) => {
    clearStack()
    const leases = await Promise.all(
      Array.from({ length: maxParallelThumbnails }, () =>
        acquireThumbnailSlot(new AbortController().signal),
      ),
    )
    try {
      await context.start(async () => {
        const source = createMockImage({ name: 'queued.jpg', size: 321 })
        const read = vi.spyOn(source.fileHandle, 'getFile')
        const image = reatomGalleryImage({ ...source, fileInfo: undefined })
        const keys = computed(
          () => [image.readFileInfo()?.size, image.readArea()],
          'test.sortKeys',
        )
        const unsubscribe = keys.subscribe()
        await wrap(Promise.resolve())
        unsubscribe()
        image[stop]()
        for (const lease of leases) lease.release()
        await wrap(new Promise((resolve) => setTimeout(resolve, 10)))
        expect(read).not.toHaveBeenCalled()
        if (stop === 'deactivate') {
          image.activate()
          const resume = computed(
            () => image.readFileInfo()?.size,
            'test.resumedSort',
          )
          const unbind = resume.subscribe()
          try {
            await wrap(vi.waitFor(wrap(() => expect(resume()).toBe(321))))
          } finally {
            unbind()
            image.dispose()
          }
        }
      })
    } finally {
      for (const lease of leases) lease.release()
      vi.restoreAllMocks()
    }
  },
)

test('metadata sorting keeps the old order until all reads settle, including failures', async () => {
  clearStack()
  await context.start(async () => {
    const pending = Array.from({ length: 3 }, () =>
      Promise.withResolvers<File>(),
    )
    const images = pending.map(({ promise }, index) => {
      const source = createMockImage({ name: `${index}.jpg` })
      vi.spyOn(source.fileHandle, 'getFile').mockReturnValue(promise)
      return { ...source, fileInfo: undefined }
    })
    loadGalleryState({
      tree: {
        ...mockFolderTree,
        images,
        children: [],
        imageCount: images.length,
      },
    })
    const changes = vi.fn()
    const stop = currentImages.subscribe(changes)
    try {
      const original = currentImages()
      sortField.set('size')
      changes.mockClear()
      pending[0]!.resolve(new File(['abc'], '0.jpg'))
      await wrap(new Promise((resolve) => setTimeout(resolve, 0)))
      expect(currentImages()).toBe(original)
      expect(changes).not.toHaveBeenCalled()
      pending[1]!.resolve(new File(['a'], '1.jpg'))
      pending[2]!.reject(new Error('missing'))
      await wrap(
        vi.waitFor(
          wrap(() => {
            expect(currentImages().map((image) => image.source.name)).toEqual([
              '2.jpg',
              '1.jpg',
              '0.jpg',
            ])
          }),
        ),
      )
      expect(changes).toHaveBeenCalledTimes(1)
    } finally {
      stop()
      resetGallerySession()
      vi.restoreAllMocks()
    }
  })
})

test('lightbox navigation releases offscreen demand and preserves the viewport', () => {
  clearStack()
  return context.start(async () => {
    loadGalleryState({ tree: mockFolderTree })
    const [row, first, second, third] = currentImages()
    galleryView()!.previewRange.set({ start: 0, end: 1 })
    const stop = visibleImages.subscribe()
    const priorities = () =>
      [row, first, second, third].map((image) => image!.previewLoadPriority())
    try {
      lightboxImage.set(first!)
      await wrap(Promise.resolve())
      expect(priorities()).toEqual(['high', 'high', 'high', 'off'])
      lightboxImage.set(second!)
      await wrap(Promise.resolve())
      expect(priorities()).toEqual(['high', 'off', 'high', 'high'])
      lightboxImage.set(null)
      await wrap(Promise.resolve())
      expect(priorities()).toEqual(['high', 'off', 'off', 'off'])

      lightboxImage.set(first!)
      await wrap(Promise.resolve())
      stop()
      await wrap(Promise.resolve())
      expect(isConnected(visibleImages)).toBe(false)
      expect(priorities()).toEqual(['off', 'off', 'off', 'off'])
    } finally {
      stop()
      resetGallerySession()
    }
  })
})

test('first access and reallocation respect the current folder lifetime', () => {
  clearStack()
  context.start(() => {
    loadGalleryState({ tree: mockFolderTree })
    const scope = activeGalleryScope()!
    const image = currentImages()[0]!
    try {
      scope.deactivate()
      expect(image.media.viewer()).toBeNull()
      scope.trimCache(new Set())
      scope.activate()
      expect(image.media.viewer()).not.toBeNull()
    } finally {
      resetGallerySession()
    }
  })
})
