import { computed } from '@reatom/core'

import {
  computeDisplayTarget,
  lightboxDebouncedDisplayTarget,
  createLightboxDisplayTargetDebouncer,
} from './lightboxDisplayTarget'
import { lightboxImage, lightboxZoom } from './lightboxState'

export { lightboxSizedImageWindow } from './lightboxWindow'

export const lightboxFitDisplayTarget = computed(() => {
  const model = lightboxImage()
  if (!model) return null
  return computeDisplayTarget(model.width(), model.height(), 1)
}, 'lightbox.fitDisplayTarget')

const lightboxImmediateDisplayTarget = computed(() => {
  const model = lightboxImage()
  if (!model) return null
  return computeDisplayTarget(model.width(), model.height(), lightboxZoom())
}, 'lightbox._immediateDisplayTarget')

export const lightboxDisplayTarget = computed(() => {
  const immediate = lightboxImmediateDisplayTarget()
  return lightboxDebouncedDisplayTarget() ?? immediate
}, 'lightbox.displayTarget')

export const bindLightboxDisplayTargetDebouncer = () => {
  return createLightboxDisplayTargetDebouncer(
    () => lightboxImmediateDisplayTarget(),
    () => lightboxImage()?.id,
  )
}

export {
  computeDisplayTarget,
  resetLightboxDisplayTargetDebouncer,
  resolveLightboxDisplayTargetForImage,
  resolveOrientedMetaDimensions,
  resolveSizedDecodeTarget,
  shouldUpgradeSizedImage,
} from './lightboxDisplayTarget'
