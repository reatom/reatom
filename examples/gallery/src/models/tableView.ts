import { action, atom, computed } from '@reatom/core'

import { currentImages } from './collection'
import { imageFilterCount } from './filters'
import { reatomImageAggregate } from './imageAggregate'
import { tablePreviewWidth } from './view'

export const hiddenExifColumns = atom(
  new Set<string>(),
  'imageTable.hiddenExifColumns',
)

const exifColumnsByGroup = computed(
  () =>
    reatomImageAggregate(
      currentImages(),
      'imageTable.exifColumns',
      (group) => {
        const names = new Set<string>()
        const filtering = imageFilterCount() > 0
        for (const image of group) {
          if (filtering && !image.visible()) continue
          for (const name of image.exifKeys()) names.add(name)
        }
        return names
      },
      (left, right) => new Set([...left, ...right]),
    ),
  'imageTable.exifColumnsByGroup',
)

export const exifColumnNames = computed((previous: string[] = []) => {
  const names = exifColumnsByGroup()()
  if (
    names.size === previous.length &&
    previous.every((name) => names.has(name))
  ) {
    return previous
  }
  return [...names].sort((left, right) => left.localeCompare(right))
}, 'imageTable.exifColumnNames')

export const visibleExifColumnNames = computed((previous: string[] = []) => {
  const hiddenColumns = hiddenExifColumns()
  const next = exifColumnNames().filter(
    (columnName) => !hiddenColumns.has(columnName),
  )
  return next.length === previous.length &&
    next.every((name, index) => name === previous[index])
    ? previous
    : next
}, 'imageTable.visibleExifColumnNames')

export const showAllExifColumns = action(() => {
  hiddenExifColumns.set(new Set<string>())
}, 'imageTable.showAllExifColumns')

export const hideAllExifColumns = action(() => {
  hiddenExifColumns.set(new Set(exifColumnNames()))
}, 'imageTable.hideAllExifColumns')

export const toggleExifColumn = action((columnName: string) => {
  hiddenExifColumns.set((hiddenColumns) => {
    const nextHiddenColumns = new Set(hiddenColumns)

    if (nextHiddenColumns.has(columnName)) {
      nextHiddenColumns.delete(columnName)
    } else {
      nextHiddenColumns.add(columnName)
    }

    return nextHiddenColumns
  })
}, 'imageTable.toggleExifColumn')

const staticTableColumnsWidth = 68 + 260 + 90 + 120 + 126 + 94 + 116 + 82 + 20

export const tableMinWidth = computed(
  () =>
    staticTableColumnsWidth +
    tablePreviewWidth() +
    visibleExifColumnNames().length * 160,
  'imageTable.minWidth',
)
