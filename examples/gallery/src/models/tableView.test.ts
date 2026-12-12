import { clearStack, context } from '@reatom/core'
import { expect, test, vi } from 'vitest'

import { createMockImage, mockFolderTree } from '../__fixtures__/mockData'
import { loadGalleryState } from '../shared/testSetup'
import { currentImages, resetGallerySession } from './collection'
import { searchQuery } from './filters'
import { exifColumnNames } from './tableView'

test('EXIF updates reuse other groups and respect filtered images', () => {
  clearStack()
  context.start(() => {
    const images = Array.from({ length: 65 }, (_, i) =>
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
    const first = currentImages()[0]!
    const last = currentImages().at(-1)!
    const meta = {
      width: 32,
      height: 24,
      format: 'jpeg',
      isProgressive: false,
      hasExifThumbnail: false,
    } as const
    const enumerate = vi.fn((target: object) => Reflect.ownKeys(target))
    const stop = exifColumnNames.subscribe()
    try {
      first.meta.data.set({
        ...meta,
        exif: new Proxy<Record<string, string>>(
          { Artist: 'Alice', Make: 'Fuji' },
          { ownKeys: enumerate },
        ),
      })
      expect(exifColumnNames()).toEqual(['Artist', 'Make'])
      enumerate.mockClear()
      last.meta.data.set({ ...meta, exif: { Make: 'Nikon', Model: 'X' } })
      expect(exifColumnNames()).toEqual(['Artist', 'Make', 'Model'])
      expect(enumerate).not.toHaveBeenCalled()
      searchQuery.set(last.source.name)
      expect(exifColumnNames()).toEqual(['Make', 'Model'])
    } finally {
      stop()
      resetGallerySession()
    }
  })
})
