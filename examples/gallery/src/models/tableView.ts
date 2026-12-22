import { action, atom, computed } from '@reatom/core'

import { visibleImages } from './collection'
import { reatomImageAggregate } from './imageAggregate'
import { tablePreviewWidth } from './view'

export const hiddenExifColumns = atom(
  new Set<string>(),
  'imageTable.hiddenExifColumns',
)

const exifColumns = reatomImageAggregate(
  visibleImages,
  'imageTable.exifColumns',
  (group) => {
    const names = new Set<string>()
    for (const image of group) {
      for (const name of image.exifKeys()) names.add(name)
    }
    return names
  },
  (left, right) => new Set([...left, ...right]),
)

export const exifColumnNames = computed((previous: string[] = []) => {
  const names = exifColumns()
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
