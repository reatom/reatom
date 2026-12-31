import { clearStack, context, wrap } from '@reatom/core'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { createMockImage } from '../__fixtures__/mockData'
import { copyImageToClipboard } from '../copyImage'
import { reatomGalleryImage } from './image'
import {
  closeLightbox,
  lightboxCopy,
  lightboxCopySizes,
  lightboxCopyState,
  lightboxJpegCopyUnavailable,
} from './lightbox'
import { lightboxImage } from './lightboxState'

vi.mock('../copyImage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../copyImage')>()),
  copyImageToClipboard: vi.fn(),
}))

type CopyResult = Awaited<ReturnType<typeof copyImageToClipboard>>

beforeEach(() => {
  clearStack()
  vi.resetAllMocks()
})

test('shows pending until the clipboard finishes, then success only for the copied image', () =>
  context.start(async () => {
    const { promise, resolve } = Promise.withResolvers<CopyResult>()
    vi.mocked(copyImageToClipboard).mockReturnValueOnce(promise)
    const image = reatomGalleryImage(createMockImage())
    lightboxImage.set(image)

    const pending = lightboxCopy()!.copy(3840)
    expect(lightboxCopyState()).toBe('pending')
    expect(copyImageToClipboard).toHaveBeenCalledWith(image, 3840)
    resolve('PNG')
    await wrap(pending)
    expect(lightboxCopyState()).toBe('success')
    expect(lightboxCopy()?.convertedTo()).toBe('PNG')

    lightboxImage.set(reatomGalleryImage(createMockImage()))
    expect(lightboxCopyState()).toBe('idle')
  }))

test('a denied clipboard write shows failure instead of success and can be retried', () =>
  context.start(async () => {
    lightboxImage.set(reatomGalleryImage(createMockImage()))
    vi.mocked(copyImageToClipboard).mockRejectedValueOnce(new Error('Denied'))

    await wrap(
      lightboxCopy()!
        .copy()
        .catch(() => {}),
    )
    expect(lightboxCopyState()).toBe('error')

    vi.mocked(copyImageToClipboard).mockResolvedValueOnce(undefined)
    await wrap(lightboxCopy()!.copy())
    expect(lightboxCopyState()).toBe('success')
  }))

test.each([
  [2500, 2500, []],
  [2000, 3001, [1920]],
  [5000, 3000, [1920]],
  [3001, 5000, [3840, 1920]],
] as const)('copy sizes for %i × %i', (width, height, expected) =>
  context.start(() => {
    const image = reatomGalleryImage(createMockImage())
    vi.spyOn(image.media, 'width').mockReturnValue(width)
    vi.spyOn(image.media, 'height').mockReturnValue(height)
    lightboxImage.set(image)
    expect(lightboxCopySizes().map((size) => size.longEdge)).toEqual(expected)
  }),
)

test('switching images cancels the previous copy and leaves the new controls independent', () =>
  context.start(async () => {
    const { promise, resolve } = Promise.withResolvers<CopyResult>()
    vi.mocked(copyImageToClipboard).mockReturnValueOnce(promise)
    lightboxImage.set(reatomGalleryImage(createMockImage()))
    const stop = lightboxCopyState.subscribe()
    const old = lightboxCopy()!
    old.expanded.set(true)
    const pending = old.copy().catch((error: unknown) => error)
    lightboxImage.set(reatomGalleryImage(createMockImage()))
    expect(lightboxCopyState()).toBe('idle')
    expect(lightboxCopy()!.expanded()).toBe(false)
    resolve(undefined)
    expect(await wrap(pending)).toMatchObject({ name: 'AbortError' })
    expect(lightboxCopyState()).toBe('idle')
    stop()
  }))

test('closing a copy and reopening the same image starts with a fresh command', () =>
  context.start(async () => {
    const { promise, resolve } = Promise.withResolvers<CopyResult>()
    vi.mocked(copyImageToClipboard).mockReturnValueOnce(promise)
    const image = reatomGalleryImage(createMockImage())
    lightboxImage.set(image)
    const previous = lightboxCopy()!
    const pending = previous.copy().catch((error: unknown) => error)
    closeLightbox()
    lightboxImage.set(image)
    const next = lightboxCopy()
    resolve(undefined)
    expect(next).not.toBe(previous)
    expect(await wrap(pending)).toMatchObject({ name: 'AbortError' })
    expect(lightboxCopyState()).toBe('idle')
  }))

test('closing the viewer cancels a copy even if the toolbar disconnects in the same tick', () =>
  context.start(async () => {
    const { promise, resolve } = Promise.withResolvers<CopyResult>()
    vi.mocked(copyImageToClipboard).mockReturnValueOnce(promise)
    lightboxImage.set(reatomGalleryImage(createMockImage()))
    const stop = lightboxCopyState.subscribe()
    const pending = lightboxCopy()!
      .copy()
      .catch((error: unknown) => error)
    closeLightbox()
    stop()
    resolve(undefined)
    expect(await wrap(pending)).toMatchObject({ name: 'AbortError' })
  }))

afterEach(() => vi.unstubAllGlobals())

test('small JPEGs still offer a bounded PNG and switching to PNG restores normal copy', () =>
  context.start(() => {
    vi.stubGlobal('navigator', { clipboard: { write: vi.fn() } })
    vi.stubGlobal('ClipboardItem', {
      supports: (type: string) => type === 'image/png',
    })
    const image = reatomGalleryImage(
      createMockImage({ name: 'photo.JPG', type: '' }),
    )
    vi.spyOn(image.media, 'width').mockReturnValue(1200)
    vi.spyOn(image.media, 'height').mockReturnValue(800)
    lightboxImage.set(image)
    expect(lightboxJpegCopyUnavailable()).toBe(true)
    expect(lightboxCopySizes()).toEqual([{ label: '4K', longEdge: 3840 }])
    lightboxImage.set(reatomGalleryImage(createMockImage()))
    expect(lightboxJpegCopyUnavailable()).toBe(false)
  }))
