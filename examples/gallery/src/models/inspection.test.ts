import { clearStack, context, isConnected, wrap } from '@reatom/core'
import { expect, test, vi } from 'vitest'

import { mockFolderTree } from '../__fixtures__/mockData'
import { loadGalleryState } from '../shared/testSetup'
import { currentImages, resetGallerySession, selectImage } from './collection'
import { inspectionExifRows } from './inspection'
import { lightboxImage, lightboxOpen } from './lightboxState'
import { imageInfoPanelOpen } from './panels'

test('full metadata is connected only while the details panel is open', () => {
  clearStack()
  return context.start(async () => {
    loadGalleryState({ tree: mockFolderTree })
    const image = currentImages()[0]!
    selectImage(image)
    const stop = inspectionExifRows.subscribe()
    const connected = () => isConnected(image.meta.data)
    expect(connected()).toBe(false)
    lightboxImage.set(() => image)
    lightboxOpen.setTrue()
    inspectionExifRows()
    expect(connected()).toBe(false)
    imageInfoPanelOpen.setTrue()
    await wrap(vi.waitFor(wrap(() => expect(connected()).toBe(true))))
    imageInfoPanelOpen.setFalse()
    await wrap(vi.waitFor(wrap(() => expect(connected()).toBe(false))))
    stop()
    resetGallerySession()
  })
})
