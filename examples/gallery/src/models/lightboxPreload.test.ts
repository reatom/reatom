import { atom, clearStack, context, isConnected, wrap } from '@reatom/core'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { createMockImage, mockFolderTree } from '../__fixtures__/mockData'
import { loadGalleryState } from '../shared/testSetup'
import { currentImages, resetGallerySession } from './collection'
import { bindLightboxPreload } from './lightboxNavigation'
import { lightboxImage } from './lightboxState'

beforeEach(() => clearStack())
afterEach(() => vi.restoreAllMocks())

test('neighbor decoding waits for the selected image and does not request a second original', () =>
  context.start(async () => {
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
    const [current, next] = currentImages()
    lightboxImage.set(current!)
    const currentPending = atom(1, 'test.currentPending')
    vi.spyOn(current!.media.viewer()!.sizedImage, 'pending').mockImplementation(
      currentPending,
    )
    vi.spyOn(next!.media.display, 'isRawPipeline').mockReturnValue(false)
    const neighbor = vi
      .spyOn(next!.media.viewer()!.sizedImage, 'data')
      .mockReturnValue(undefined)
    const full = vi
      .spyOn(next!.media.viewer()!.fullImage, 'data')
      .mockReturnValue(undefined)
    const stop = bindLightboxPreload()
    await wrap(Promise.resolve())
    expect(neighbor).not.toHaveBeenCalled()

    currentPending.set(0)
    await wrap(Promise.resolve())
    expect(neighbor).toHaveBeenCalledOnce()
    expect(full).not.toHaveBeenCalled()
    expect(isConnected(next!.media.viewer)).toBe(true)
    stop()
    expect(isConnected(next!.media.viewer)).toBe(false)
    lightboxImage.set(null)
    resetGallerySession()
  }))
