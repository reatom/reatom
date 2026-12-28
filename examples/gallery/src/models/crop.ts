import { action, atom, computed } from '@reatom/core'

import type { Size } from '../image-engine/decodePolicy'
import {
  type Aspect,
  type Edits,
  hasGeometry,
  noEdits,
} from '../image-engine/edits'
import { effectiveCrop, frameSize } from '../image-engine/geometry'
import type { GalleryImageModel } from './contracts'
import { ignoreExifOrientation } from './preferences'

export type CropModel = ReturnType<typeof reatomCrop>

/** Create once inside the editor for this photo. */
export function reatomCrop(
  image: Pick<GalleryImageModel, 'edits' | 'editHistory'>,
  sourceSize: () => Size,
) {
  const name = image.edits.name + '.crop'
  // A lock on the full frame changes no pixels, so it has no stored recipe.
  const fullFrameLock = atom<Aspect>('Free', name + '.fullFrameLock')
  const edits = computed(() => {
    const current = image.edits() ?? noEdits
    if (current.crop) return current
    const aspect = fullFrameLock()
    if (aspect === 'Free') return current
    const { width, height } = frameSize(current, sourceSize())
    return {
      ...current,
      aspect,
      swapped: aspect !== 'Original' && width < height,
    }
  }, name + '._edits')
  const bounds = computed(
    () => effectiveCrop(edits(), sourceSize()),
    name + '._bounds',
  )
  const change = action((next: Edits) => {
    if (!next.crop || (next.crop.width === 1 && next.crop.height === 1)) {
      fullFrameLock.set(next.aspect)
    }
    // Later changes of the setting must not put the crop on other content.
    const { ignoreExif } = hasGeometry(edits())
      ? edits()
      : { ignoreExif: ignoreExifOrientation() }
    // Only the geometry. The light in `next` can be older than a change that
    // came from another tab during a drag.
    const { turns, flip, angle, crop, aspect, swapped } = next
    image.editHistory.change({
      turns,
      flip,
      angle,
      crop,
      aspect,
      swapped,
      ignoreExif,
    })
  }, name + '._change')
  const apply = action((next: Edits) => {
    change(next)
    image.editHistory.commit()
  }, name + '.apply')
  return {
    name,
    edits,
    bounds,
    sourceSize,
    change,
    commit: () => image.editHistory.commit(),
    apply,
  }
}
