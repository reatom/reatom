import {
  action,
  atom,
  computed,
  sleep,
  withAbort,
  withAsync,
  wrap,
} from '@reatom/core'

import {
  type Adjustment,
  ADJUSTMENTS,
  type Edits,
  noEdits,
} from '../image-engine/edits'
import { parseImagePreviewMeta } from '../image-engine/header'
import { canEditFile } from '../image-engine/still'
import { createTaskLimit } from '../image-engine/taskLimit'
import { selectedImages } from './collection'
import type { GalleryImageModel } from './contracts'
import { galleryRootGeneration } from './galleryScope'
import { lightboxImage } from './lightboxState'

/** Light and colour. A crop belongs to the composition of one photo. */
type Look = Pick<Edits, Adjustment>

const lookOf = (image: GalleryImageModel) => {
  const edits = image.edits() ?? noEdits
  return Object.fromEntries(
    ADJUSTMENTS.map((name) => [name, edits[name]]),
  ) as Look
}
const sameLook = (a: Look, b: Look) =>
  ADJUSTMENTS.every((name) => a[name] === b[name])

/** The open photo, or the selected photos of the grid. */
const targets = () => {
  const open = lightboxImage()
  return open ? [open] : selectedImages()
}

const limitReads = createTaskLimit(8)
const isEditable = ({ source }: GalleryImageModel) =>
  limitReads(async () => {
    const file = await source.fileHandle.getFile()
    const meta = await parseImagePreviewMeta(file, { filename: source.name })
    return canEditFile(file, meta)
  }).catch(() => false)

export const copiedLook = atom<Look | null>(null, 'copiedLook')

export const copyEdits = action(() => {
  const [image, ...others] = targets()
  if (image && !others.length) copiedLook.set(lookOf(image))
}, 'copyEdits')

/** The last paste belongs to one opened folder. Another folder starts clean. */
const pasteSession = computed(() => {
  galleryRootGeneration()
  const last = atom<{
    look: Look
    before: Map<GalleryImageModel, Look>
  } | null>(null, 'pasteEdits.last')
  const status = atom('', 'pasteEdits.status')
  return { last, status }
}, 'pasteEdits.session')

export const canUndoPaste = computed(
  () => pasteSession().last() !== null,
  'pasteEdits.canUndo',
)
export const pasteStatus = computed(
  () => pasteSession().status(),
  'pasteEdits.shownStatus',
)

const showStatus = action(async (text: string) => {
  const { status } = pasteSession()
  status.set(text)
  await wrap(sleep(4000))
  status.set('')
}, 'pasteEdits.showStatus').extend(withAbort())

export const pasteEdits = action(async () => {
  const look = copiedLook()
  const images = targets()
  const session = pasteSession()
  if (!look || !images.length) return

  const looks = images.map(lookOf)
  const editable = await wrap(Promise.all(images.map(isEditable)))
  if (pasteSession() !== session) return
  // Reading the files takes time. A photo that was edited meanwhile keeps it.
  const targeted = images.filter(
    (image, index) => editable[index] && sameLook(lookOf(image), looks[index]!),
  )
  const before = new Map<GalleryImageModel, Look>()
  for (const image of targeted) {
    const previous = lookOf(image)
    if (sameLook(previous, look)) continue
    before.set(image, previous)
    image.editHistory.apply(look)
  }
  // A paste that changed nothing keeps the undo of the one before.
  if (before.size) session.last.set({ look, before })

  const skipped = images.length - targeted.length
  showStatus(
    `Pasted to ${targeted.length}${skipped ? `, skipped ${skipped}` : ''}`,
  ).catch(() => {})
}, 'pasteEdits').extend(withAsync(), withAbort())

export const undoPaste = action(() => {
  const { last } = pasteSession()
  for (const [image, look] of last()?.before ?? []) {
    // A photo that was changed after the paste keeps its newer look.
    if (sameLook(lookOf(image), last()!.look)) image.editHistory.apply(look)
  }
  last.set(null)
  showStatus('Paste undone').catch(() => {})
}, 'undoPaste')
