import { clearStack, context, isConnected, wrap } from '@reatom/core'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { createMockImage, mockFolderTree } from '../__fixtures__/mockData'
import { loadGalleryState } from '../shared/testSetup'
import { visibleImages } from './collection'
import { reatomGalleryImage } from './image'
import { closeLightbox, lightboxZoomIn } from './lightbox'
import {
  endLightboxPan,
  lightboxControlsVisible,
  lightboxImageTransform,
  lightboxSession,
  lightboxShowControlsFromPointer,
  moveLightboxPan,
  startLightboxPan,
} from './lightboxSession'
import {
  editorOpen,
  keepLightboxView,
  lightboxFilm,
  lightboxImage,
} from './lightboxState'
import {
  slideshowInterval,
  slideshowPlaying,
  slideshowProgressPercent,
} from './slideshow'

beforeEach(() => {
  clearStack()
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('navigation retains the open session, reopening starts clean and stops the previous effect', () =>
  context.start(async () => {
    const first = reatomGalleryImage(createMockImage())
    const second = reatomGalleryImage(createMockImage())
    lightboxImage.set(first)
    const stop = lightboxSession.subscribe()
    const session = lightboxSession()!
    session.fullscreen.set(true)
    session.playing.setTrue()
    lightboxZoomIn()
    startLightboxPan(4, 8)
    moveLightboxPan(28, 16)
    endLightboxPan()
    keepLightboxView.setTrue()
    expect(lightboxImageTransform()).toBe('translate(24px, 8px) scale(1.5)')
    lightboxImage.set(second)
    expect(lightboxSession()).toBe(session)
    expect(slideshowPlaying()).toBe(true)
    expect(lightboxImageTransform()).toBe('translate(24px, 8px) scale(1.5)')
    keepLightboxView.setFalse()
    expect(lightboxImageTransform()).toBe('translate(24px, 8px) scale(1.5)')
    lightboxImage.set(first)
    expect(lightboxImageTransform()).toBe('none')
    await wrap(vi.advanceTimersByTimeAsync(1200))
    closeLightbox()
    lightboxImage.set(first)
    expect(lightboxSession()).not.toBe(session)
    expect(lightboxSession()!.fullscreen()).toBe(false)
    expect(slideshowPlaying()).toBe(false)
    await wrap(vi.advanceTimersByTimeAsync(1300))
    expect(isConnected(session.controlsVisible)).toBe(false)
    expect(session.controlsVisible()).toBe(true)
    expect(lightboxControlsVisible()).toBe(true)
    closeLightbox()
    stop()
  }))

test('pointer activity postpones hiding without starting one timer per move', () =>
  context.start(async () => {
    lightboxImage.set(reatomGalleryImage(createMockImage()))
    const stop = lightboxControlsVisible.subscribe()
    expect(lightboxControlsVisible()).toBe(true)
    await wrap(vi.advanceTimersByTimeAsync(1800))
    for (let n = 0; n < 100; n++) {
      await wrap(vi.advanceTimersByTimeAsync(1))
      lightboxShowControlsFromPointer()
    }
    expect(vi.getTimerCount()).toBe(1)
    await wrap(vi.advanceTimersByTimeAsync(2499))
    expect(lightboxControlsVisible()).toBe(true)
    await wrap(vi.advanceTimersByTimeAsync(1))
    expect(lightboxControlsVisible()).toBe(false)
    lightboxShowControlsFromPointer()
    expect(lightboxControlsVisible()).toBe(true)
    lightboxZoomIn()
    startLightboxPan(4, 5)
    await wrap(vi.advanceTimersByTimeAsync(3000))
    expect(lightboxControlsVisible()).toBe(true)
    endLightboxPan()
    await wrap(vi.advanceTimersByTimeAsync(2500))
    expect(lightboxControlsVisible()).toBe(false)
    closeLightbox()
    stop()
  }))

test('a connected slideshow advances once, pauses on hiding, and stops on close', () =>
  context.start(async () => {
    const page = Object.assign(new EventTarget(), { hidden: false })
    vi.stubGlobal('document', page)
    vi.stubGlobal('matchMedia', () =>
      Object.assign(new EventTarget(), { matches: false }),
    )
    loadGalleryState({ tree: mockFolderTree })
    const [first, second] = visibleImages()
    lightboxImage.set(first!)
    const stop = slideshowProgressPercent.subscribe()
    slideshowInterval.set(1000)
    lightboxSession()!.playing.setTrue()
    await wrap(vi.advanceTimersByTimeAsync(500))
    expect(slideshowProgressPercent()).toBe(50)
    await wrap(vi.advanceTimersByTimeAsync(500))
    expect(lightboxImage()).toBe(second)
    page.hidden = true
    page.dispatchEvent(new Event('visibilitychange'))
    await wrap(vi.advanceTimersByTimeAsync(1000))
    expect(slideshowPlaying()).toBe(false)
    expect(slideshowProgressPercent()).toBe(0)
    expect(lightboxImage()).toBe(second)
    page.hidden = false
    lightboxSession()!.playing.setTrue()
    await wrap(vi.advanceTimersByTimeAsync(500))
    closeLightbox()
    lightboxImage.set(first!)
    await wrap(vi.advanceTimersByTimeAsync(1000))
    expect(slideshowPlaying()).toBe(false)
    expect(lightboxImage()).toBe(first)
    stop()
    closeLightbox()
  }))

test('film reuses each modified image across all ten intensity steps', () =>
  context.start(() => {
    lightboxImage.set(reatomGalleryImage(createMockImage()))
    const film = lightboxFilm()!
    film.selected.set('street')
    const stop = film.result.subscribe()
    const renders = Array.from({ length: 10 }, (_, index) => {
      film.street.intensity.set((index + 1) * 20)
      const blob = new Blob([String(index)])
      film.street.modified().blob.set(blob)
      return blob
    })
    film.street.intensity.set(0)
    expect(film.result()).toBeNull()
    renders.forEach((blob, index) => {
      film.street.intensity.set((index + 1) * 20)
      expect(film.result()).toBe(blob)
    })
    stop()
  }))

test('film export follows the selected filter at the same intensity', () =>
  context.start(() => {
    lightboxImage.set(reatomGalleryImage(createMockImage()))
    const film = lightboxFilm()!
    const street = new Blob(['street'])
    const portrait = new Blob(['portrait'])
    film.selected.set('street')
    film.street.modified().blob.set(street)
    expect(film.result()).toBe(street)
    film.selected.set('portra')
    expect(film.busy()).toBe(true)
    expect(film.result()).toBeNull()
    film.portra.modified().blob.set(portrait)
    expect(film.result()).toBe(portrait)
    film.selected.set('street')
    expect(film.result()).toBe(street)
  }))

test('film never covers the crop handles or exports an earlier edit', () =>
  context.start(() => {
    const image = reatomGalleryImage(createMockImage())
    lightboxImage.set(image)
    const film = lightboxFilm()!
    film.selected.set('street')
    film.street.modified().blob.set(new Blob(['before']))
    expect(film.result()).toBeTruthy()
    editorOpen.setTrue()
    expect(lightboxFilm()).toBeNull()
    image.editHistory.apply({ exposure: 20 })
    editorOpen.setFalse()
    const after = lightboxFilm()!
    after.selected.set('street')
    expect(after.result()).toBeNull()
    expect(after.busy()).toBe(true)
    after.street.modified().blob.set(new Blob(['after']))
    image.editHistory.undo()
    expect(lightboxFilm()!.result()).toBeNull()
  }))
