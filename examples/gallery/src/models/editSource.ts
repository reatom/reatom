import { computed, withAsyncData, wrap } from '@reatom/core'

import { readEditSource } from '../editExport'
import type { Size } from '../image-engine/decodePolicy'
import { supportsEditing } from '../image-engine/editRenderer'
import { resolveDisplayDimensions } from '../image-engine/orientation'
import { canEditFile } from '../image-engine/still'
import { editorOpen, lightboxImage } from './lightboxState'
import { developRawFullSize } from './preferences'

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

/** The open photo, if it is drawn with edits. */
export const editedImage = computed(() => {
  const image = lightboxImage()
  return image && (editorOpen() || image.edits()) && lightboxEditable()
    ? image
    : null
}, 'editor.image')

export const lightboxEditSource = computed(async () => {
  const image = editedImage()
  if (!image) return null
  developRawFullSize()
  const ignoreOrientation = image.media.ignoreOrientation()
  const { blob, meta } = await wrap(readEditSource(image))
  if (!meta) throw new Error('Unknown picture format')
  const size = resolveDisplayDimensions(
    meta.width,
    meta.height,
    meta.exif,
    ignoreOrientation,
  )
  return { image, blob, meta, size }
}, 'editor.source').extend(withAsyncData({ initState: null }))

/**
 * Size of the pixels that the edits apply to. A developed RAW photo can have
 * another shape than its metadata says.
 */
export const lightboxPhotoSize = computed((): Size => {
  const image = lightboxImage()
  const source = lightboxEditSource.data()
  return image && source?.image === image
    ? source.size
    : {
        width: image?.media.width() ?? 0,
        height: image?.media.height() ?? 0,
      }
}, 'lightbox.photoSize')
