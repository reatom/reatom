import { clearStack, computed, context } from '@reatom/core'
import { expect, test, vi } from 'vitest'

import { createMockImage, mockFolderTree } from '../__fixtures__/mockData'
import { loadGalleryState } from '../shared/testSetup'
import {
  clearSelection,
  currentImages,
  resetGallerySession,
  selectAllImages,
  selectedCount,
  selectedImages,
  selectImage,
  visibleImages,
} from './collection'
import { searchQuery, sortOrder } from './filters'
import { reatomGalleryImage } from './image'
import { handleKeyboardShortcut } from './keyboardShortcuts'
import {
  lightboxCounter,
  lightboxImage,
  navigateLightbox,
  openLightbox,
  selectLightboxImage,
} from './lightbox'
import { lightboxSizedImageWindow } from './lightboxWindow'
import { themePack } from './preferences'
import { gridColumns } from './view'
import { decreaseGridColumns, increaseGridColumns } from './view'

vi.hoisted(() => {
  if (typeof globalThis.HTMLElement === 'undefined') {
    Object.defineProperty(globalThis, 'HTMLElement', {
      configurable: true,
      value: class HTMLElement {},
    })
  }
})

test.beforeEach(() => clearStack())

function keyEvent(init: Partial<KeyboardEvent>) {
  return {
    target: {},
    preventDefault: vi.fn(),
    ...init,
  } as unknown as KeyboardEvent
}

test('selection only counts images that pass the current filters', () =>
  context.start(() => {
    loadGalleryState({ tree: mockFolderTree })
    selectAllImages()
    const allVisibleCount = selectedCount()
    expect(allVisibleCount).toBeGreaterThan(1)

    searchQuery.set('Quarterly')

    expect(selectedCount()).toBe(1)
    expect(selectedImages().map((image) => image.source.name)).toEqual([
      'Quarterly report.png',
    ])

    clearSelection()
    searchQuery.set('')
    expect(selectedCount()).toBe(0)
  }))

test('F favorites every selected image instead of inverting a mixed selection', () =>
  context.start(() => {
    loadGalleryState({ tree: mockFolderTree })
    const [first, second] = currentImages()
    selectImage(first!)
    selectImage(second!)
    first!.favorite.set(true)
    second!.favorite.set(false)

    handleKeyboardShortcut(keyEvent({ key: 'f' }))
    expect(first!.favorite()).toBe(true)
    expect(second!.favorite()).toBe(true)

    handleKeyboardShortcut(keyEvent({ key: 'f' }))
    expect(first!.favorite()).toBe(false)
    expect(second!.favorite()).toBe(false)
  }))

test('shortcuts with command modifiers are left to the browser', () =>
  context.start(() => {
    loadGalleryState({ tree: mockFolderTree })
    const [first] = currentImages()
    selectImage(first!)
    first!.favorite.set(false)
    themePack.setPaper()
    gridColumns.set(4)

    const modifiedKeys = [
      keyEvent({ key: 'f', metaKey: true }),
      keyEvent({ key: 'p', ctrlKey: true }),
      keyEvent({ key: 'g', metaKey: true }),
      keyEvent({ key: '=', ctrlKey: true }),
      keyEvent({ key: '-', metaKey: true }),
    ]
    for (const event of modifiedKeys) handleKeyboardShortcut(event)

    expect(first!.favorite()).toBe(false)
    expect(themePack()).toBe('paper')
    expect(gridColumns()).toBe(4)
    for (const event of modifiedKeys) {
      expect(event.preventDefault).not.toHaveBeenCalled()
    }
  }))

test('grid column steps never wrap around to the automatic layout', () =>
  context.start(() => {
    gridColumns.set(1)
    decreaseGridColumns()
    expect(gridColumns()).toBe(1)

    gridColumns.set(0)
    decreaseGridColumns()
    expect(gridColumns()).toBeGreaterThanOrEqual(1)

    gridColumns.set(0)
    increaseGridColumns()
    expect(gridColumns()).toBeGreaterThan(1)
  }))

test('favorites are scoped to the opened root folder', () =>
  context.start(() => {
    const inFirstRoot = reatomGalleryImage({
      ...createMockImage({ name: 'IMG_0001.jpg' }),
      rootName: 'trip-2019',
    })
    inFirstRoot.favorite.setTrue()

    const inSecondRoot = reatomGalleryImage({
      ...createMockImage({ name: 'IMG_0001.jpg' }),
      rootName: 'trip-2024',
    })

    expect(inSecondRoot.favorite()).toBe(false)
    expect(
      reatomGalleryImage({
        ...createMockImage({ name: 'IMG_0001.jpg' }),
        rootName: 'trip-2019',
      }).favorite(),
    ).toBe(true)
  }))

test('position and navigation follow the handle through sort, filters and replacement', () =>
  context.start(() => {
    const tree = {
      ...mockFolderTree,
      images: ['a.jpg', 'b.jpg', 'c.jpg'].map((name) =>
        createMockImage({ id: 'same-id', name }),
      ),
      children: [],
      imageCount: 3,
    }
    loadGalleryState({ tree })
    const [first, second, third] = visibleImages()
    expect(second).not.toBe(first)
    openLightbox(first!)
    expect(lightboxSizedImageWindow().size).toBe(3)
    expect(navigateLightbox(1)).toBe(true)
    expect(lightboxImage()).toBe(second)
    sortOrder.setDesc()
    expect(visibleImages.position(first!)).toBe(2)
    expect(selectLightboxImage(third!)).toBe(true)
    expect(lightboxCounter()).toBe('1 / 3')
    searchQuery.set('a.jpg')
    expect(visibleImages.position(third!)).toBeUndefined()
    expect(selectLightboxImage(second!)).toBe(false)
    expect(lightboxImage()).toBe(third)
    expect(lightboxCounter()).toBe('')
    expect(visibleImages.position(first!)).toBe(0)
    searchQuery.set('')
    loadGalleryState({ tree })
    expect(visibleImages.position(second!)).toBeUndefined()
    expect(selectLightboxImage(second!)).toBe(false)
    expect(lightboxImage()).toBeNull()
    resetGallerySession()
  }))

test('clearing a selection also releases hidden handles across groups after a reorder', () =>
  context.start(() => {
    const images = Array.from({ length: 513 }, (_, i) =>
      createMockImage({ name: `frame-${String(i).padStart(3, '0')}.jpg` }),
    )
    loadGalleryState({
      tree: {
        ...mockFolderTree,
        images,
        imageCount: images.length,
        children: [],
      },
    })
    const stop = selectedCount.subscribe()
    const first = currentImages()[0]!
    const last = currentImages().at(-1)!
    selectImage(first)
    selectImage(last)
    expect(selectedCount()).toBe(2)
    sortOrder.setDesc()
    expect(selectedImages()[0]).toBe(last)
    expect(selectedImages()[1]).toBe(first)
    searchQuery.set('frame-000')
    expect(selectedCount()).toBe(1)
    expect(selectedImages()[0]).toBe(first)
    selectAllImages()
    expect(last.selected()).toBe(true)
    clearSelection()
    expect(last.selected()).toBe(false)
    searchQuery.set('')
    expect(selectedCount()).toBe(0)
    expect(selectedImages()).toHaveLength(0)
    stop()
  }))

test('a selection change and a search skip unrelated selection state', () =>
  context.start(() => {
    const images = Array.from({ length: 100 }, (_, i) =>
      createMockImage({ name: `photo-${i}.jpg` }),
    )
    loadGalleryState({
      tree: {
        ...mockFolderTree,
        images,
        children: [],
        imageCount: images.length,
      },
    })
    const stop = selectedCount.subscribe()
    const first = currentImages()[0]!
    const distant = currentImages().at(-1)!
    const readSelection = vi.spyOn(distant, 'selected')
    try {
      selectImage(first)
      expect(selectedCount()).toBe(1)
      searchQuery.set('missing')
      expect(selectedCount()).toBe(0)
      expect(readSelection).not.toHaveBeenCalled()
    } finally {
      readSelection.mockRestore()
      stop()
    }
  }))

test('bulk selection updates mounted controls and preserves hidden photos without creating offscreen controls', () =>
  context.start(() => {
    const images = Array.from({ length: 520 }, (_, i) =>
      createMockImage({ name: `image-${String(i).padStart(3, '0')}.jpg` }),
    )
    loadGalleryState({
      tree: {
        ...mockFolderTree,
        images,
        children: [],
        imageCount: images.length,
      },
    })
    const [first, second] = currentImages()
    const distant = currentImages().at(-1)!
    const getSelected = vi.spyOn(distant, 'selected')
    const stop = selectedCount.subscribe()
    const checked = computed(() => first!.selected(), 'test.checked')
    const unbind = checked.subscribe()
    try {
      selectImage(second!)
      searchQuery.set('image-000')
      selectAllImages()
      expect(checked()).toBe(true)
      expect(second!.selected()).toBe(true)
      expect(selectedCount()).toBe(1)
      searchQuery.set('')
      expect(selectedImages()).toEqual([first, second])
      selectAllImages()
      expect(selectedCount()).toBe(520)
      searchQuery.set('image-51')
      expect(selectedCount()).toBe(10)
      expect(selectedImages()).toEqual(visibleImages())
      selectImage(first!)
      expect(checked()).toBe(false)
      expect(selectedCount()).toBe(10)
      clearSelection()
      searchQuery.set('')
      expect(selectedCount()).toBe(0)
      expect(second!.selected()).toBe(false)
      expect(getSelected).not.toHaveBeenCalled()
    } finally {
      unbind()
      stop()
      getSelected.mockRestore()
      resetGallerySession()
    }
  }))
