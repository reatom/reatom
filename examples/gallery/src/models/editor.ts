import {
  abortVar,
  action,
  atom,
  computed,
  effect,
  onEvent,
  peek,
  withAbort,
  withAsyncData,
  wrap,
} from '@reatom/core'

import { longEdge, megapixels, type Size } from '../image-engine/decodePolicy'
import { createEditRenderer } from '../image-engine/editRenderer'
import { noEdits } from '../image-engine/edits'
import { decodeOrientedBitmap } from '../image-engine/resizeBitmap'
import { acquireBitmapDecodeSlot } from './bitmapDecodeLane'
import { reatomCrop } from './crop'
import {
  editedImage,
  lightboxEditSource,
  lightboxPhotoSize,
} from './editSource'
import {
  lightboxDisplayTarget,
  resolveSizedDecodeTarget,
  shouldUpgradeSizedImage,
} from './lightboxDisplayTarget'
import { lightboxSession } from './lightboxSession'
import { cropping, lightboxPictureSize } from './lightboxPicture'
import { comparing, editorOpen, lightboxImage } from './lightboxState'
import { imageInfoPanelOpen } from './panels'
import { developRawFullSize } from './preferences'

export const toggleEditor = action(() => {
  if (!lightboxImage()) return
  editorOpen.toggle()
  if (!editorOpen()) return
  imageInfoPanelOpen.setFalse()
  lightboxSession()?.playing.setFalse()
}, 'editor.toggle')

const lostContexts = atom(0, 'editor.lostContexts')

/** Draws the open photo with its edits. Other photos keep the plain viewer. */
export const editedView = computed(() => {
  const image = editedImage()
  if (!image) return null
  lostContexts()
  // Another tab can switch how a RAW photo is developed.
  developRawFullSize()
  const ignoreOrientation = image.media.ignoreOrientation()
  const name = `lightbox#${image.source.relativePath}.edited`

  const element = document.createElement('canvas')
  element.setAttribute('role', 'img')
  element.setAttribute('aria-label', image.source.name)
  const screen = element.getContext('bitmaprenderer')!

  const renderer = createEditRenderer()
  onEvent(renderer.canvas, 'webglcontextlost', () =>
    lostContexts.set((count) => count + 1),
  )
  abortVar.subscribe(() => renderer.dispose())

  /** Size of the pixels on the GPU. Zooming in replaces them with larger ones. */
  const loaded = computed(async (): Promise<Size | undefined> => {
    const target = lightboxDisplayTarget()
    const picture = lightboxPictureSize()
    const previous = peek(loaded.data)
    if (!target) return previous

    const source = await wrap(lightboxEditSource())
    if (!source) return previous
    const { blob, meta, size } = source
    // A crop fills the screen with a part, so the whole needs more pixels.
    const scale = Math.max(
      target.width / picture.width,
      target.height / picture.height,
    )
    const decode = resolveSizedDecodeTarget(
      size.width,
      size.height,
      {
        width: Math.ceil(size.width * scale),
        height: Math.ceil(size.height * scale),
      },
      target.zoom,
      0,
    )
    const pixels = decode === 'original' ? size : decode
    if (previous && !shouldUpgradeSizedImage(longEdge(previous), pixels))
      return previous

    // The size of a new source can already have started the next load.
    abortVar.throwIfAborted()
    const { signal } = abortVar.require()
    const slot = await wrap(
      acquireBitmapDecodeSlot(
        signal,
        'current',
        megapixels(pixels.width, pixels.height),
      ),
    )
    slot.start()
    try {
      const decoding = decodeOrientedBitmap(blob, meta, {
        ignoreExifOrientation: ignoreOrientation,
        target: pixels,
        signal,
      })
      // An aborted decode still delivers its bitmap.
      decoding.then(
        ({ bitmap }) => signal.aborted && bitmap.close(),
        () => {},
      )
      const { bitmap } = await wrap(decoding)
      const { width, height } = bitmap
      renderer.load(bitmap)
      return { width, height }
    } finally {
      slot.release()
    }
  }, `${name}.loaded`).extend(withAsyncData())

  // Browsers send at most one input event per frame, so each one can draw.
  effect(() => {
    if (!loaded.data()) return
    const edits = (!comparing() && image.edits()) || noEdits
    const { width, height } = renderer.draw(edits, { wholeFrame: cropping() })
    if (element.width !== width) element.width = width
    if (element.height !== height) element.height = height
    screen.transferFromImageBitmap(renderer.canvas.transferToImageBitmap())
  }, `${name}._draw`)

  return {
    element,
    crop: reatomCrop(image, lightboxPhotoSize),
    ready: computed(() => !!loaded.data(), `${name}.ready`),
    error: loaded.error,
  }
}, 'editor.view').extend(withAbort())
