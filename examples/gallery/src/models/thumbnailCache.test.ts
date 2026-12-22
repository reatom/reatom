import {
  clearStack,
  context,
  createMemStorage,
  withLocalStorage,
} from '@reatom/core'
import { expect, test, vi } from 'vitest'

import { createMockImage } from '../__fixtures__/mockData'
import * as imageEngine from '../image-engine'
import type { CachedThumbnail } from '../reatomImage'
import { thumbnailCacheMB } from './preferences'
import { createThumbnailCache } from './thumbnailCache'

function preview(name: string, width: number): CachedThumbnail {
  return {
    artifact: { url: `blob:${name}`, width, height: 100, source: 'generated' },
    longEdge: width,
    ignoreOrientation: false,
    meta: null,
    fileInfo: { name, size: 1024, type: 'image/jpeg', lastModified: 0 },
  }
}

test('returning to a thumbnail protects it when older previews exceed the pixel budget', () => {
  const revoke = vi
    .spyOn(imageEngine, 'revokeThumbnail')
    .mockImplementation(() => {})
  try {
    const cache = createThumbnailCache(300 * 100 * 4)
    const [firstFile, secondFile, thirdFile] = Array.from({ length: 3 }, () =>
      createMockImage({ id: 'same-id' }),
    )
    const first = preview('first', 100)
    const second = preview('second', 200)
    const third = preview('third', 150)
    cache.store(firstFile, first)
    cache.store(secondFile, second)
    expect(revoke).not.toHaveBeenCalled()

    expect(cache.take(firstFile)).toBe(first)
    cache.store(firstFile, first)
    cache.store(thirdFile, third)
    expect(revoke).toHaveBeenCalledExactlyOnceWith(second.artifact)
    expect(cache.take(secondFile)).toBeUndefined()
    expect(cache.take(firstFile)).toBe(first)

    cache.clear()
    expect(revoke.mock.calls).toEqual([[second.artifact], [third.artifact]])
  } finally {
    revoke.mockRestore()
  }
})

test('the gallery remembers a custom thumbnail cache limit across sessions', () => {
  clearStack()
  const storage = createMemStorage({ name: 'gallery' })
  const frame = context.start()
  frame.run(() => {
    withLocalStorage.storageAtom.set(storage)
    expect(thumbnailCacheMB()).toBe(200)
    thumbnailCacheMB.set(350)
  })
  const saved = frame.run(
    () => storage.snapshotAtom()['gallery.thumbnailCacheMB']?.data,
  )
  expect(saved).toBe(350)
  context.start(() => {
    withLocalStorage.storageAtom.set(
      createMemStorage({
        name: 'reopenedGallery',
        snapshot: { 'gallery.thumbnailCacheMB': saved },
      }),
    )
    expect(thumbnailCacheMB()).toBe(350)
  })
})
