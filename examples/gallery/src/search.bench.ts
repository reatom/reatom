import { computed, context } from '@reatom/core'
import { test } from 'vitest'

import { createMockImage, mockEmptyFolder } from './__fixtures__/mockData'
import { selectedCount, selectImage, visibleImages } from './models/collection'
import { filterTypes, searchQuery } from './models/filters'
import {
  installPreloadedGalleryScope,
  resetGallerySession,
} from './models/folderRoute'
import { runModelSearch } from './testing/modelSearch'

test('search with a fresh folder', async ({ bench }) => {
  await bench('search and toggle PNG twice', runModelSearch).run()
})

test('large preloaded folder', async ({ bench }) => {
  const size = 8000
  const images = Array.from({ length: size }, (_, i) =>
    createMockImage({
      id: String(i),
      name: `photo-${size - i}.${i % 2 ? 'jpg' : 'png'}`,
    }),
  )
  const tree = { ...mockEmptyFolder, images, imageCount: size }
  const toolbar = computed(
    () => [visibleImages().length, selectedCount()],
    'bench.toolbar',
  )

  // Read each update synchronously, before any file IO or browser rendering.
  await bench('open, filter seven times and toggle selection 30 times', () =>
    context.start(() => {
      installPreloadedGalleryScope(tree)
      const stop = toolbar.subscribe()
      const first = visibleImages()[0]!
      for (const query of ['pho', 'photo-2', 'photo-23', 'photo-234', '']) {
        searchQuery.set(query)
        toolbar()
      }
      for (const types of [['jpg'], []]) {
        filterTypes.set(new Set(types))
        toolbar()
      }
      for (let i = 0; i < 30; i++) {
        selectImage(first)
        toolbar()
      }
      stop()
      resetGallerySession()
    }),
  ).run()
})
