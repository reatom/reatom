import { atom, clearStack, context, wrap } from '@reatom/core'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import * as imageEngine from './image-engine'
import * as resize from './image-engine/resizeBitmap'
import { reatomImage } from './reatomImage'

class NativeImage {
  src = ''
  style = {}
  decode = async () => {}
}

beforeEach(() => {
  clearStack()
  vi.stubGlobal('Image', NativeImage)
  vi.spyOn(resize, 'decodeBlobToCanvas').mockImplementation(
    async () => ({ width: 800, height: 600 }) as HTMLCanvasElement,
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function createViewer(hasGainMap = true, hdrScreen = true, preloadCount = 1) {
  vi.spyOn(imageEngine, 'parseImagePreviewMeta').mockResolvedValue({
    width: 4000,
    height: 3000,
    format: 'jpeg',
    isProgressive: false,
    hasExifThumbnail: false,
    hasGainMap,
  })
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: hdrScreen && query === '(dynamic-range: high)',
  }))
  const priority = atom<'current' | 'preload'>('current', 'test.priority')
  const target = atom({ width: 800, height: 600, zoom: 1 }, 'test.target')
  const ignore = atom(false, 'test.ignore')
  const image = reatomImage(new Blob(['jpeg']), 'test.hdr', {
    readSizedImageActive: () => true,
    readDisplayTarget: target,
    readIgnoreExifOrientation: ignore,
    readBitmapDecodePriority: priority,
    readPreloadCount: () => preloadCount,
  })
  return { image, priority, target, ignore, viewer: image.viewer()! }
}

test('HDR originals follow promotion and demotion without changing the display target', () =>
  context.start(async () => {
    const { image, priority, viewer } = createViewer()
    priority.set('preload')
    const first = await wrap(viewer.sizedImage())
    expect(first).toBe(viewer.sizedImageArtifact())
    expect(viewer.fullImage.data()).toBeUndefined()
    priority.set('current')
    expect(await wrap(viewer.sizedImage())).toBeInstanceOf(NativeImage)
    expect(viewer.sizedImageArtifact()).toBeNull()
    priority.set('preload')
    const next = await wrap(viewer.sizedImage())
    expect(next).toBe(viewer.sizedImageArtifact())
    expect(next).not.toBe(first)
    image.dispose()
  }))

test.each([
  [false, true, 1],
  [true, false, 1],
  [true, true, 4],
] as const)(
  'uses sized canvas for gain map %s, HDR screen %s, preload count %d',
  (gain, screen, count) =>
    context.start(async () => {
      const { image, viewer } = createViewer(gain, screen, count)
      expect(await wrap(viewer.sizedImage())).toMatchObject({
        width: 800,
        height: 600,
      })
      expect(viewer.fullImage.data()).toBeUndefined()
      image.dispose()
    }),
)

test.each([true, false])(
  'native upgrade failure retains only compatible canvases, orientation changed %s',
  (changed) =>
    context.start(async () => {
      const { image, viewer, target, ignore } = createViewer(false)
      const canvas = await wrap(viewer.sizedImage())
      expect(canvas).toBeTruthy()
      vi.stubGlobal(
        'Image',
        class extends NativeImage {
          complete = true
          naturalWidth = 0
          decode = async () => {
            throw new DOMException('bad decode', 'EncodingError')
          }
        },
      )
      ignore.set(changed)
      target.set({ width: 4000, height: 3000, zoom: 5 })
      expect(await wrap(viewer.sizedImage())).toBe(changed ? null : canvas)
      expect(viewer.sizedImageArtifact()).toBe(changed ? null : canvas)
      expect(canvas!.width).toBe(changed ? 0 : 800)
      image.dispose()
    }),
)
