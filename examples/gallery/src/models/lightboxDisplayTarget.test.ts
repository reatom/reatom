import { clearStack, context, wrap } from '@reatom/core'
import { expect, test, vi } from 'vitest'

import { createMockImage } from '../__fixtures__/mockData'
import { reatomGalleryImage } from './image'
import { closeLightbox, lightboxZoomIn } from './lightbox'
import { lightboxDisplayTarget } from './lightboxDisplayTarget'
import { lightboxSession } from './lightboxSession'
import { lightboxImage } from './lightboxState'
import * as viewport from './viewport'

test.beforeEach(() => {
  clearStack()
  vi.useFakeTimers()
  vi.spyOn(viewport, 'viewportSize').mockReturnValue({
    width: 1760,
    height: 1780,
  })
})

test.afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function photo(width: number, height: number) {
  const image = reatomGalleryImage(createMockImage({ id: 'same-path' }))
  vi.spyOn(image.media, 'width').mockReturnValue(width)
  vi.spyOn(image.media, 'height').mockReturnValue(height)
  return image
}

test('display target updates only after zoom input settles', () =>
  context.start(async () => {
    lightboxImage.set(photo(800, 600))
    const stop = lightboxDisplayTarget.subscribe()
    await wrap(vi.advanceTimersByTimeAsync(0))
    const session = lightboxSession()
    const initial = lightboxDisplayTarget()
    expect(initial?.zoom).toBe(1)

    lightboxZoomIn()
    await wrap(vi.advanceTimersByTimeAsync(100))
    lightboxZoomIn()
    await wrap(vi.advanceTimersByTimeAsync(199))
    expect(lightboxDisplayTarget()).toBe(initial)
    expect(lightboxSession()).toBe(session)

    await wrap(vi.advanceTimersByTimeAsync(1))
    expect(lightboxDisplayTarget()?.zoom).toBe(2.25)
    stop()
    await wrap(vi.advanceTimersByTimeAsync(0))
    lightboxZoomIn()
    expect(lightboxDisplayTarget()?.zoom).toBe(3.375)
    closeLightbox()
  }))

test('replacing the handle uses the new fit immediately and cancels pending zoom', () =>
  context.start(async () => {
    const landscape = photo(1600, 900)
    const portrait = photo(900, 1600)
    lightboxImage.set(landscape)
    const stop = lightboxDisplayTarget.subscribe()
    await wrap(vi.advanceTimersByTimeAsync(0))
    const session = lightboxSession()
    const initial = lightboxDisplayTarget()
    lightboxZoomIn()
    await wrap(vi.advanceTimersByTimeAsync(100))

    lightboxImage.set(portrait)
    const next = lightboxDisplayTarget()
    expect(initial).toEqual({ width: 1600, height: 900, zoom: 1 })
    expect(next).toEqual({ width: 900, height: 1600, zoom: 1 })
    expect(lightboxSession()).toBe(session)
    await wrap(vi.advanceTimersByTimeAsync(200))
    expect(lightboxDisplayTarget()).toBe(next)
    closeLightbox()
    expect(lightboxDisplayTarget()).toBeNull()
    stop()
  }))

test('before a decoder connects, reading the target uses current dimensions and zoom', () =>
  context.start(() => {
    lightboxImage.set(photo(1600, 900))
    expect(lightboxDisplayTarget()?.zoom).toBe(1)
    lightboxZoomIn()
    expect(lightboxDisplayTarget()?.zoom).toBe(1.5)
    closeLightbox()
  }))
