import { clearStack, context, wrap } from '@reatom/core'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { createMockImage, mockEmptyFolder } from '../__fixtures__/mockData'
import { currentImages, visibleImages } from './collection'
import { filterSizeMin, searchQuery, sortField } from './filters'
import {
  activeGalleryScope,
  galleryView,
  reatomGalleryFolderScope,
} from './galleryScope'

beforeEach(() => clearStack())
afterEach(() => vi.restoreAllMocks())

function openFiles(count: number) {
  const scope = reatomGalleryFolderScope('test', true, Symbol())
  const images = Array.from({ length: count }, (_, i) => {
    const source = createMockImage({ name: `file-${i}.jpg`, size: count - i })
    vi.spyOn(source.fileHandle, 'getFile')
    return { ...source, fileInfo: undefined }
  })
  scope.source.set({ ...mockEmptyFolder, images, imageCount: count })
  activeGalleryScope.set(scope)
  galleryView()!.previewRange.set({ start: 0, end: 0 })
  return { scope, reads: images.map((image) => image.fileHandle.getFile) }
}

test('size filters only open matching files and share their keys with sorting and return visits', () =>
  context.start(async () => {
    const { scope, reads } = openFiles(70)
    const stop = visibleImages.subscribe()
    try {
      searchQuery.set('FILE-2.')
      filterSizeMin.set(1)
      await wrap(
        vi.waitFor(wrap(() => expect(visibleImages()).toHaveLength(1))),
      )
      expect(reads[2]).toHaveBeenCalledOnce()
      expect(reads[20]).not.toHaveBeenCalled()

      searchQuery.set('')
      sortField.setSize()
      await wrap(
        vi.waitFor(
          wrap(() => {
            expect(visibleImages()).toHaveLength(70)
            expect(currentImages()[0]!.source.name).toBe('file-69.jpg')
          }),
        ),
      )
      scope.deactivate()
      await wrap(Promise.resolve())
      scope.activate()
      sortField.setDate()
      await wrap(new Promise((resolve) => setTimeout(resolve, 0)))
      expect(visibleImages()).toHaveLength(70)
      for (const read of reads) expect(read).toHaveBeenCalledOnce()
    } finally {
      stop()
      activeGalleryScope.set(null)
      scope.dispose()
    }
  }))

test('a slow read does not hide ready neighbors or invalidate distant groups', () =>
  context.start(async () => {
    const { scope, reads } = openFiles(64)
    const late = Promise.withResolvers<File>()
    vi.mocked(reads[0]!).mockReturnValueOnce(late.promise)
    const stop = visibleImages.subscribe()
    try {
      filterSizeMin.set(1)
      const last = currentImages().at(-1)!
      await wrap(
        vi.waitFor(wrap(() => expect(visibleImages()).toHaveLength(63))),
      )
      expect(visibleImages()).not.toContain(currentImages()[0])
      const read = vi.spyOn(last, 'readFileInfo')
      late.resolve(new File(['x'], 'file-0.jpg'))
      await wrap(
        vi.waitFor(wrap(() => expect(visibleImages()).toHaveLength(64))),
      )
      expect(read).not.toHaveBeenCalled()
    } finally {
      stop()
      activeGalleryScope.set(null)
      scope.dispose()
    }
  }))

test('a late read cannot publish a stale sort order after a folder switch', () =>
  context.start(async () => {
    const { scope, reads } = openFiles(3)
    const late = Promise.withResolvers<File>()
    vi.mocked(reads[0]!).mockReturnValueOnce(late.promise)
    const stop = currentImages.subscribe()
    try {
      sortField.setSize()
      await wrap(vi.waitFor(() => expect(reads[0]).toHaveBeenCalledOnce()))
      scope.deactivate()
      await wrap(Promise.resolve())
      scope.activate()
      await wrap(
        vi.waitFor(
          wrap(() =>
            expect(currentImages()[0]!.source.name).toBe('file-2.jpg'),
          ),
        ),
      )
      late.resolve(new File([], 'file-0.jpg'))
      await wrap(new Promise((resolve) => setTimeout(resolve, 0)))
      expect(currentImages()[0]!.source.name).toBe('file-2.jpg')
    } finally {
      stop()
      activeGalleryScope.set(null)
      scope.dispose()
    }
  }))

test('date taken opens files only on demand and shares cached keys across sort changes', () =>
  context.start(async () => {
    const { scope, reads } = openFiles(3)
    const stop = currentImages.subscribe()
    try {
      const tiff = new Uint8Array(46)
      tiff.set([
        73, 73, 42, 0, 8, 0, 0, 0, 1, 0, 3, 144, 2, 0, 20, 0, 0, 0, 26, 0, 0, 0,
      ])
      tiff.set(new TextEncoder().encode('2023:01:01 00:00:00'), 26)
      const modified = Date.UTC(2024, 0, 1)
      for (const [i, read] of reads.entries()) {
        vi.mocked(read).mockResolvedValue(
          new File([i === 2 ? tiff : 'no date'], 'sample.tif', {
            lastModified: modified + i,
          }),
        )
        expect(read).not.toHaveBeenCalled()
      }
      sortField.setTaken()
      const order = () => currentImages().map((image) => image.source.name)
      await wrap(
        vi.waitFor(
          wrap(() =>
            expect(order()).toEqual(['file-2.jpg', 'file-0.jpg', 'file-1.jpg']),
          ),
        ),
      )
      sortField.setName()
      expect(order()[0]).toBe('file-0.jpg')
      sortField.setTaken()
      expect(order()[0]).toBe('file-2.jpg')
      for (const read of reads) expect(read).toHaveBeenCalledOnce()
    } finally {
      stop()
      activeGalleryScope.set(null)
      scope.dispose()
    }
  }))
