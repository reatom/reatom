import {
  action,
  computed,
  effect,
  type Unsubscribe,
  withConnectHook,
} from '@reatom/core'

import type { GalleryImageModel } from './contracts'
import { filterExtension } from './filters'
import { galleryView } from './galleryScope'
import { visibleSlot } from './image'
import {
  lightboxImage,
  lightboxNavigationDirection,
  wrapFolderNavigation,
} from './lightboxState'

export { resetGallerySession } from './folderRoute'

export const currentImages = computed(
  () => galleryView()?.images() ?? [],
  'currentImages',
)

export const imageTypeOptions = computed(() => {
  const extensions = new Set<string>()
  for (const { source } of currentImages()) {
    const ext = filterExtension(source.name)
    if (ext) extensions.add(ext)
  }
  return [...extensions]
    .sort()
    .map((ext) => ({ ext, label: ext === 'webp' ? 'WebP' : ext.toUpperCase() }))
}, 'gallery.imageTypeOptions')

// A count does not need an index. Only stamp positions when a row,
// selection or navigation actually needs to look up a handle.
const readVisible = () => galleryView()?.filteredImages() ?? []
const rows = computed(() => {
  const images = readVisible()
  for (let i = 0; i < images.length; i++) images[i]![visibleSlot] = i
  return images
}, 'gallery.rows')

function positionIn(images: GalleryImageModel[], image: GalleryImageModel) {
  const index = image[visibleSlot]
  return images[index] === image ? index : undefined
}

function position(image: GalleryImageModel) {
  return positionIn(rows(), image)
}

// Preload and foreground demand read the pure projection. If the connection
// hook subscribed to its own public list it would keep itself alive on unmount.
export const lightboxPreloadTarget = computed(() => {
  const image = lightboxImage()
  if (!image) return null
  const index = position(image)
  if (index === undefined) return null
  const images = rows()
  const direction = lightboxNavigationDirection()
  const neighbor = images[index + direction]
  if (neighbor) return neighbor
  if (!wrapFolderNavigation() || images.length <= 1) return null
  return direction === 1 ? images[0]! : images.at(-1)!
}, 'lightbox.preloadTarget')

export const visibleImages = computed(readVisible, 'visibleImages').extend(
  () => ({ position }),
  withConnectHook(() => {
    // One viewport owns foreground demand, even when two routes share images.
    const demands = new Map<GalleryImageModel, Unsubscribe>()
    const sync = action((next: Set<GalleryImageModel>) => {
      for (const [image, stop] of demands) {
        if (next.has(image)) continue
        stop()
        demands.delete(image)
        image.previewLoadPriority.set('off')
      }
      for (const image of next) {
        if (demands.has(image)) continue
        image.previewLoadPriority.set('high')
        demands.set(image, image.media.thumbnail.data.subscribe())
      }
    }, 'gallery.syncForegroundPreviews')
    effect(() => {
      const view = galleryView()
      const range = view?.previewRange()
      const next = new Set(
        view?.filteredImages().slice(range?.start, range?.end),
      )
      const current = lightboxImage()
      const preload = lightboxPreloadTarget()
      if (current) next.add(current)
      if (preload) next.add(preload)
      sync(next)
    }, 'gallery.foregroundPreviews')
    return () => sync(new Set())
  }),
)

// Keep membership independent of filtering and sorting. A toolbar subscription
// only reads one set per group. Mounted controls read membership directly.
const selectionGroups = computed(() => {
  const groups = new Set<GalleryImageModel['selection']>()
  for (const image of currentImages()) groups.add(image.selection)
  return groups
}, 'gallery.selectionGroups')

const totalSelected = computed(() => {
  let count = 0
  for (const group of selectionGroups()) count += group().size
  return count
}, 'gallery.totalSelected')

// Filter changes can reuse the selected handles, including hidden ones.
const selection = computed(() => {
  const selected: GalleryImageModel[] = []
  for (const group of selectionGroups()) selected.push(...group())
  return selected
}, 'gallery.selection')

const visibleSelection = computed(() => {
  const images = rows()
  return selection().filter((item) => positionIn(images, item) !== undefined)
}, 'gallery.visibleSelection')

export const selectedCount = computed(() => {
  const count = totalSelected()
  if (!count || visibleImages() === currentImages()) return count
  if (count === currentImages().length) return visibleImages().length
  return visibleSelection().length
}, 'selectedCount')

// Only commands that consume the images need them in the current display order.
export const selectedImages = computed(() => {
  const count = totalSelected()
  if (!count) return []
  if (count === currentImages().length) return visibleImages()
  return visibleSelection().toSorted((a, b) => a[visibleSlot] - b[visibleSlot])
}, 'selectedImages')

export const favoriteImages = computed(() => {
  return currentImages()
    .filter((model) => model.favorite())
    .map((model) => model.source)
}, 'favoriteImages')

export const favoritesCount = computed(
  () => favoriteImages().length,
  'favoritesCount',
)

export const selectImage = action((model: GalleryImageModel) => {
  model.selection.toggle(model)
}, 'selectImage')

export const selectAllImages = action(() => {
  for (const [group, images] of Map.groupBy(
    visibleImages(),
    (image) => image.selection,
  )) {
    const next = new Set(group())
    for (const image of images) next.add(image)
    if (next.size !== group().size) group.set(next)
  }
}, 'selectAllImages')

export const clearSelection = action(() => {
  // Include selected photos hidden by the active filters.
  for (const group of selectionGroups()) if (group().size) group.clear()
}, 'clearSelection')
