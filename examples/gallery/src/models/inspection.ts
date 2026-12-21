import { computed } from '@reatom/core'

import {
  buildCameraHudRows,
  formatExifDisplayValue,
  isPinnedExifDetailTag,
} from '../image-engine/exifDisplay'
import { EXIF_TAGS_WITH_CUSTOM_FORMAT } from '../image-engine/formats/exif'
import { lightboxImage, lightboxOpen } from './lightbox'
import { imageInfoPanelOpen } from './panels'

export const inspectedImage = computed(
  () => (imageInfoPanelOpen() && lightboxOpen() ? lightboxImage() : null),
  'inspection.inspectedImage',
)

export const inspectionCameraHudRows = computed(
  () => buildCameraHudRows(inspectedImage()?.meta.data()?.exif),
  'inspection.cameraHudRows',
)

export const inspectionExifRows = computed((): [string, string][] => {
  const exif = inspectedImage()?.meta.data()?.exif
  if (!exif) return []

  return Object.entries(exif)
    .filter(
      ([name]) =>
        !EXIF_TAGS_WITH_CUSTOM_FORMAT.has(name) && !isPinnedExifDetailTag(name),
    )
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([name, raw]) => [name, formatExifDisplayValue(name, raw, exif)])
}, 'inspection.exifRows')

export const imageInfoPanelExpanded = computed(
  () => inspectedImage() !== null,
  'inspection.panelExpanded',
)
