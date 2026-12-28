import {
  abortVar,
  action,
  atom,
  computed,
  effect,
  onEvent,
  peek,
  reatomBoolean,
  withAbort,
  withAsyncData,
  wrap,
} from '@reatom/core'

import { readEditSource } from '../editExport'
import {
  longEdge,
  MAX_CANVAS_AXIS,
  type Size,
} from '../image-engine/decodePolicy'
import {
  createEditRenderer,
  supportsEditing,
} from '../image-engine/editRenderer'
import { noEdits } from '../image-engine/edits'
import { decodeOrientedBitmap } from '../image-engine/resizeBitmap'
import { canEditFile } from '../image-engine/still'
import { acquireBitmapDecodeSlot } from './bitmapDecodeLane'
import {
  lightboxDisplayTarget,
  resolveOrientedMetaDimensions,
  resolveSizedDecodeTarget,
  shouldUpgradeSizedImage,
} from './lightboxDisplayTarget'
import { lightboxSession } from './lightboxSession'
import { editorOpen, lightboxImage } from './lightboxState'
import { imageInfoPanelOpen } from './panels'
import { developRawFullSize, ignoreExifOrientation } from './preferences'

export const toggleEditor = action(() => {
  if (!lightboxImage()) return
  editorOpen.toggle()
  if (!editorOpen()) return
  imageInfoPanelOpen.setFalse()
  lightboxSession()?.playing.setFalse()
}, 'editor.toggle')

const checkedFile = computed(async () => {
  const image = lightboxImage()
  if (!image || !supportsEditing()) return null
  const meta = await wrap(image.media.thumbnailMeta())
  const file = await wrap(image.media.file())
  return { image, editable: await wrap(canEditFile(file, meta)) }
}, 'lightbox.checkedFile').extend(withAsyncData({ initState: null }))

/** Undefined while the file of the open photo is being checked. */
export const lightboxEditable = computed(() => {
  if (!supportsEditing() || checkedFile.error()) return false
  const checked = checkedFile.data()
  return checked?.image === lightboxImage() ? checked?.editable : undefined
}, 'lightbox.editable')

const imageToRender = computed(() => {
  const image = lightboxImage()
  return image && (editorOpen() || image.edits()) && lightboxEditable()
    ? image
    : null
}, 'editor.image')

const lostContexts = atom(0, 'editor.lostContexts')

/** Draws the open photo with its edits. Other photos keep the plain viewer. */
export const editedView = computed(() => {
  const image = imageToRender()
  if (!image) return null
  lostContexts()
  // Another tab can switch how a RAW photo is developed.
  developRawFullSize()
  const ignoreOrientation = ignoreExifOrientation()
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
    const previous = peek(loaded.data)
    if (!target) return previous

    const { blob, meta } = await wrap(readEditSource(image))
    let size
    if (meta) {
      const { width, height } = resolveOrientedMetaDimensions(
        meta.width,
        meta.height,
        meta.exif,
        ignoreOrientation,
      )
      const decode = resolveSizedDecodeTarget(
        width,
        height,
        target,
        target.zoom,
        0,
      )
      size = decode === 'original' ? { width, height } : decode
      if (previous && !shouldUpgradeSizedImage(longEdge(previous), size))
        return previous
    }

    const { signal } = abortVar.require()
    const slot = await wrap(
      acquireBitmapDecodeSlot(
        signal,
        'current',
        size ? (size.width * size.height) / 1e6 : 0,
      ),
    )
    slot.start()
    try {
      const decoding = decodeOrientedBitmap(blob, meta, {
        ignoreExifOrientation: ignoreOrientation,
        target: size,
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

  const comparing = reatomBoolean(false, `${name}.comparing`)

  // Browsers send at most one input event per frame, so each one can draw.
  effect(() => {
    if (!loaded.data()) return
    const edits = (!comparing() && image.edits()) || noEdits
    const { width, height } = renderer.draw(edits)
    if (element.width !== width) element.width = width
    if (element.height !== height) element.height = height
    screen.transferFromImageBitmap(renderer.canvas.transferToImageBitmap())
  }, `${name}._draw`)

  return {
    image,
    element,
    comparing,
    ready: computed(() => !!loaded.data(), `${name}.ready`),
    error: loaded.error,
  }
}, 'editor.view').extend(withAbort())
