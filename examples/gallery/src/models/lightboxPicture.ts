import { computed } from '@reatom/core'

import type { Size } from '../image-engine/decodePolicy'
import { noEdits } from '../image-engine/edits'
import { editedSize, frameSize } from '../image-engine/geometry'
import { lightboxEditable, lightboxPhotoSize } from './editSource'
import {
  comparing,
  editorOpen,
  editorTab,
  lightboxImage,
} from './lightboxState'

/** The crop tab shows the whole photo around the frame. */
export const cropping = computed(
  () => editorOpen() && editorTab() === 'crop' && !comparing(),
  'editor.cropping',
)

/** A recipe does not count for a file that cannot be edited. */
const lightboxEdits = () =>
  lightboxEditable() === false ? null : lightboxImage()?.edits()

/** Size of the edited photo, which a copy or a file gets. */
export const lightboxResultSize = computed((): Size => {
  const photo = lightboxPhotoSize()
  const edits = lightboxEdits()
  return edits && photo.width ? editedSize(edits, photo) : photo
}, 'lightbox.resultSize')

/** Size of what the preview shows now. */
export const lightboxPictureSize = computed((previous?: Size): Size => {
  const photo = lightboxPhotoSize()
  const edits = lightboxEdits()
  const next = comparing()
    ? photo
    : cropping()
      ? frameSize(edits ?? noEdits, photo)
      : lightboxResultSize()
  // Light edits keep the size. A new object would restart the decode.
  return previous?.width === next.width && previous.height === next.height
    ? previous
    : next
}, 'lightbox.pictureSize')
