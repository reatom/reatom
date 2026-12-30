import { action, atom, computed, reatomBoolean, reatomEnum } from '@reatom/core'

import { imageExtension } from '../types'

export function filterExtension(name: string) {
  const ext = imageExtension(name)
  if (ext === 'jpeg') return 'jpg'
  if (ext === 'tif') return 'tiff'
  return ext
}

export const sortField = reatomEnum(
  ['name', 'size', 'date', 'taken', 'type', 'dimensions'],
  'sortField',
)

export const groupByFolder = reatomBoolean(true, 'groupByFolder')
export const sortOrder = reatomEnum(['asc', 'desc'], 'sortOrder')

export const filterTypes = atom(new Set<string>(), 'filterTypes')
export const searchQuery = atom('', 'searchQuery')
export const includeSubfolders = reatomBoolean(true, 'includeSubfolders')
export const filterSizeMin = atom(0, 'filterSizeMin')
export const filterSizeMax = atom(Infinity, 'filterSizeMax')

export const imageFilterCount = computed(() => {
  let count = 0
  if (filterTypes().size > 0) count++
  if (filterSizeMin() > 0) count++
  if (filterSizeMax() < Infinity) count++
  if (searchQuery() !== '') count++
  return count
}, 'filters.imageCount')

export const activeFilterCount = computed(
  () => imageFilterCount() + Number(!includeSubfolders()),
  'filters.activeCount',
)

export const filterSizeMinKb = computed(() => {
  const value = filterSizeMin()
  return value > 0 ? String(Math.round(value / 1024)) : ''
}, 'filters.sizeMinKb')

export const filterSizeMaxKb = computed(() => {
  const value = filterSizeMax()
  return value < Infinity ? String(Math.round(value / 1024)) : ''
}, 'filters.sizeMaxKb')

export const toggleFilterType = action((extension: string) => {
  filterTypes.set((previousTypes) => {
    const nextTypes = new Set(previousTypes)
    if (nextTypes.has(extension)) {
      nextTypes.delete(extension)
    } else {
      nextTypes.add(extension)
    }
    return nextTypes
  })
}, 'filters.toggleType')

export const clearFilterTypes = action(() => {
  filterTypes.set(new Set<string>())
}, 'filters.clearTypes')

export const clearFilters = action(() => {
  filterTypes.set(new Set<string>())
  filterSizeMin.set(0)
  filterSizeMax.set(Infinity)
  searchQuery.set('')
  includeSubfolders.setTrue()
}, 'filters.clear')

export const setFilterSizeMinKb = action((kilobytes: number) => {
  if (!Number.isNaN(kilobytes)) {
    filterSizeMin.set(kilobytes * 1024)
  }
}, 'filters.setSizeMinKb')

export const setFilterSizeMaxKb = action((kilobytes: number | null) => {
  if (kilobytes === null) {
    filterSizeMax.set(Infinity)
    return
  }
  if (!Number.isNaN(kilobytes) && kilobytes > 0) {
    filterSizeMax.set(kilobytes * 1024)
  }
}, 'filters.setSizeMaxKb')

export const toggleSortOrder = action(() => {
  sortOrder.set((order) => (order === 'asc' ? 'desc' : 'asc'))
}, 'filters.toggleSortOrder')
