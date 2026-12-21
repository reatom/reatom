import type { Computed } from '@reatom/core'
import { action, atom, computed } from '@reatom/core'
import type { FolderNode } from '../types'
import type { GalleryImageModel } from './contracts'
import { imageFilterCount, sortField, sortOrder } from './filters'
import { isGalleryImageModel, reatomGalleryImage } from './image'
import { reatomImageAggregate } from './imageAggregate'
import { thumbnailCacheMB } from './preferences'
import { createThumbnailCache } from './thumbnailCache'
import { maxParallelThumbnails } from './thumbnailConcurrency'

export type GalleryFolderModel = {
  source: FolderNode
  images: GalleryImageModel[]
  children: GalleryFolderModel[]
  sortedImages: Computed<GalleryImageModel[]>
}
export const galleryRootGeneration = atom(
  () => Symbol('gallery root'),
  'gallery.rootGeneration',
)
export const activeGalleryScope = atom<GalleryFolderScope | null>(
  null,
  'gallery.activeScope',
)
function reatomSortedImages(images: GalleryImageModel[], name: string) {
  // Start all reads, but only invalidate the sort once every group settles.
  // Keep the previous order while metadata arrives instead of moving rows
  // (and their preview demand) on each individual file read.
  const ready = computed(() => {
    const dimensions = sortField() === 'dimensions'
    return reatomImageAggregate(
      images,
      `${name}.ready`,
      (group) => {
        let settled = true
        for (const image of group) {
          const value = dimensions ? image.readArea() : image.readFileInfo()
          if (value === undefined) settled = false
        }
        return settled
      },
      (a, b) => a && b,
    )
  }, `${name}.groups`)

  return computed((previous = images) => {
    const field = sortField()
    const direction = sortOrder() === 'asc' ? 1 : -1
    if (field === 'name') {
      return [...images].sort(
        (a, b) => direction * a.source.name.localeCompare(b.source.name),
      )
    }
    if (!ready()()) return previous
    const keyed = images.map((image) => {
      if (field === 'dimensions') return { image, key: image.readArea() ?? 0 }
      const info = image.readFileInfo()
      const key =
        field === 'type'
          ? (info?.type ?? '')
          : field === 'date'
            ? (info?.lastModified ?? 0)
            : (info?.size ?? 0)
      return { image, key }
    })
    keyed.sort(
      (a, b) =>
        direction *
        (typeof a.key === 'string'
          ? a.key.localeCompare(String(b.key))
          : a.key - Number(b.key)),
    )
    return keyed.map(({ image }) => image)
  }, name)
}

/**
 * A scan owns the image models. Descendant routes only change the visible
 * branch.
 */
export function reatomGalleryFolderScope(
  key: string,
  recursive: boolean,
  generation: symbol,
  children: ReadonlyMap<string, GalleryFolderScope> = new Map(),
) {
  const source = atom<FolderNode | null>(null, `galleryScope.${key}.source`)
  const complete = atom(false, `galleryScope.${key}.complete`)
  const branch = atom<FolderNode | null>(null, `galleryScope.${key}.branch`)
  const models = new Map<string, GalleryImageModel>()
  const previews = createThumbnailCache()
  const stopCacheLimit = thumbnailCacheMB.subscribe((mb) =>
    previews.setBudget(mb * 1024 ** 2),
  )
  const resident = new Set<GalleryImageModel>()
  const trimCache = action((keep: Set<GalleryImageModel>) => {
    for (const child of children.values()) child.trimCache(keep)
    for (const image of resident) {
      if (!keep.has(image) && image.releaseMedia()) {
        resident.delete(image)
      }
    }
  }, `galleryScope.${key}.trimCache`)
  const folders = new Map<string, GalleryFolderModel>()
  let enabled = true
  let disposed = false
  function createFolder(folder: FolderNode): GalleryFolderModel {
    // A cached child keeps ownership of its media and sorted image models.
    for (const [path, child] of children) {
      if (folder.path === path || folder.path.startsWith(path + '/'))
        return child.createFolder(folder)
    }
    const previous = folders.get(folder.path)
    if (previous?.source === folder) return previous
    const images = folder.images.map((file) => {
      let model = models.get(file.id)
      if (!model) {
        model = isGalleryImageModel(file)
          ? file
          : reatomGalleryImage(file, (image) => resident.add(image), previews)
        models.set(file.id, model)
      }
      return model
    })
    const model = {
      source: folder,
      images,
      children: recursive ? folder.children.map(createFolder) : [],
      sortedImages: reatomSortedImages(
        images,
        `galleryScope.${key}.${folder.path}.sorted`,
      ),
    }
    folders.set(folder.path, model)
    return model
  }
  const modelTree = computed(() => {
    const tree = branch() ?? source()
    return tree ? createFolder(tree) : null
  }, `galleryScope.${key}.tree`)
  function collect(folder: GalleryFolderModel): GalleryImageModel[] {
    return [...folder.sortedImages(), ...folder.children.flatMap(collect)]
  }
  const images = computed(() => {
    const tree = modelTree()
    return tree ? collect(tree) : []
  }, `galleryScope.${key}.images`)
  // Start a bounded batch while the view is still measuring its first rows.
  const previewRange = atom(
    { start: 0, end: maxParallelThumbnails * 2 },
    `galleryScope.${key}.previewRange`,
  )
  const filteredImages = computed(
    () =>
      imageFilterCount()
        ? images().filter((image) => image.visible())
        : images(),
    `galleryScope.${key}.filtered`,
  )
  const deactivate = action(() => {
    if (!enabled) return
    enabled = false
    for (const image of models.values()) {
      image.previewLoadPriority.set('off')
      image.deactivate()
    }
  }, `galleryScope.${key}.deactivate`)
  const activate = action(() => {
    if (disposed || enabled) return
    enabled = true
    for (const image of models.values()) image.activate()
  }, `galleryScope.${key}.activate`)
  const dispose = action(() => {
    if (disposed) return
    disposed = true
    deactivate()
    for (const image of models.values()) image.dispose()
    stopCacheLimit()
    previews.clear()
    resident.clear()
    models.clear()
    folders.clear()
    branch.set(null)
    source.set(null)
  }, `galleryScope.${key}.dispose`)
  return {
    key,
    children,
    createFolder,
    recursive,
    generation,
    source,
    complete,
    branch,
    modelTree,
    images,
    filteredImages,
    previewRange,
    trimCache,
    activate,
    deactivate,
    dispose,
  }
}
export interface GalleryFolderScope extends ReturnType<
  typeof reatomGalleryFolderScope
> {}
