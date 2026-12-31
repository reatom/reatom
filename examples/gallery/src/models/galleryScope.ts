import { action, atom, type Computed, computed, peek } from '@reatom/core'

import type { FolderNode, ImageFile } from '../types'
import type { GalleryImageModel } from './contracts'
import {
  filterExtension,
  filterSizeMax,
  filterSizeMin,
  filterTypes,
  groupByFolder,
  searchQuery,
  sortField,
  sortOrder,
} from './filters'
import { compareFolders } from './folder'
import { reatomGalleryImage } from './image'
import { reatomImageAggregate } from './imageAggregate'
import { reatomImageMetadata } from './imageMetadata'
import { thumbnailCacheMB } from './preferences'
import { createThumbnailCache } from './thumbnailCache'
import { maxParallelThumbnails } from './thumbnailConcurrency'

export const galleryRootGeneration = atom(
  () => Symbol('gallery root'),
  'gallery.rootGeneration',
)
export const activeGalleryScope = atom<GalleryFolderScope | null>(
  null,
  'gallery.activeScope',
)

function reatomSortedImages(images: GalleryImageModel[], name: string) {
  // Start all reads, but move rows only after the last batch settles.
  const ready = reatomImageAggregate(
    () => images,
    `${name}.ready`,
    (group) => {
      const field = sortField()
      let settled = true
      for (const image of group) {
        const value =
          field === 'dimensions'
            ? image.readArea()
            : field === 'taken'
              ? image.readDateTaken()
              : image.readFileInfo()
        if (value === undefined) settled = false
      }
      return settled
    },
    (left, right) => left && right,
  )

  return computed((previous = images) => {
    const field = sortField()
    const direction = sortOrder() === 'asc' ? 1 : -1
    if (field === 'name') {
      return [...images].sort(
        (a, b) => direction * a.source.name.localeCompare(b.source.name),
      )
    }
    if (!ready()) return previous
    const keyed = images.map((image) => {
      if (field === 'dimensions') return { image, key: image.readArea() ?? 0 }
      if (field === 'taken')
        return {
          image,
          key:
            image.readDateTaken() ?? image.source.fileInfo?.lastModified ?? 0,
        }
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
            : a.key - Number(b.key)) ||
        (field === 'taken'
          ? a.image.source.relativePath.localeCompare(
              b.image.source.relativePath,
            )
          : 0),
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
  type FolderImages = {
    files: ImageFile[]
    images: GalleryImageModel[]
    sorted: Computed<GalleryImageModel[]>
  }
  const folders = new Map<string, FolderImages>()
  const metadata = reatomImageMetadata(`galleryScope.${key}`)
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
  const owner = {
    metadata,
    cache: previews,
    onLoad: (image: GalleryImageModel) => resident.add(image),
  }
  let disposed = false

  function folderImages(folder: FolderNode): FolderImages {
    // A completed child scan keeps ownership when its parent is opened.
    for (const [path, child] of children) {
      if (folder.path === path || folder.path.startsWith(path + '/'))
        return child.folderImages(folder)
    }
    const previous = folders.get(folder.path)
    if (previous?.files === folder.images) return previous

    // Within this scan files only append. Never mutate a published array.
    const images = previous?.images.slice() ?? []
    for (let i = images.length; i < folder.images.length; i++) {
      // Each selection group stays within one directory across scan batches.
      const group = i % 256 ? images[i - 1]!.selection : undefined
      images.push(reatomGalleryImage(folder.images[i]!, owner, group))
    }
    const sorted = reatomSortedImages(
      images,
      `galleryScope.${key}.${folder.path}.sorted`,
    )
    const entry = { files: folder.images, images, sorted }
    folders.set(folder.path, entry)
    return entry
  }

  const deactivate = action(() => {
    if (!peek(metadata.active)) return
    metadata.deactivate()
    for (const image of resident) image.deactivate()
  }, `galleryScope.${key}.deactivate`)
  const activate = action(() => {
    if (disposed || peek(metadata.active)) return
    metadata.active.set(true)
    for (const image of resident) image.activate()
  }, `galleryScope.${key}.activate`)
  const dispose = action(() => {
    if (disposed) return
    disposed = true
    deactivate()
    for (const folder of folders.values()) {
      for (const image of folder.images) image.dispose()
    }
    stopCacheLimit()
    previews.clear()
    resident.clear()
    folders.clear()
    branch.set(null)
    source.set(null)
  }, `galleryScope.${key}.dispose`)
  return {
    key,
    children,
    folderImages,
    recursive,
    generation,
    source,
    complete,
    branch,
    trimCache,
    activate,
    deactivate,
    dispose,
  }
}
export interface GalleryFolderScope extends ReturnType<
  typeof reatomGalleryFolderScope
> {}

// A cached scan can serve several routes. Each branch gets a fresh viewport,
// while batches, sorting and filtering update the existing view in place.
export const galleryView = computed(() => {
  const scope = activeGalleryScope()
  if (!scope) return null
  const branch = scope.branch()
  const name = `gallery.view#${scope.key}.${branch?.path ?? ''}`
  const previewRange = atom(
    { start: 0, end: maxParallelThumbnails * 2 },
    `${name}._previewRange`,
  )
  const projection = computed(() => {
    const root = branch ?? scope.source()
    if (!root) return () => []
    if (!root.children.length) return scope.folderImages(root).sorted

    const folders = [scope.folderImages(root)]
    const visit = (folder: FolderNode) => {
      for (const child of folder.children.toSorted(compareFolders)) {
        folders.push(scope.folderImages(child))
        visit(child)
      }
    }
    visit(root)
    if (groupByFolder()) {
      return () => folders.flatMap((folder) => folder.sorted())
    }
    return reatomSortedImages(
      folders.flatMap((folder) => folder.images),
      `${name}.globalSort`,
    )
  }, `${name}.projection`)
  const images = computed(() => projection()(), `${name}.images`)

  const matchingNames = computed(() => {
    const all = images()
    const types = filterTypes()
    const query = searchQuery().toLowerCase()
    if (!query && !types.size) return all

    return all.filter(({ source: { name } }) => {
      if (query && !name.toLowerCase().includes(query)) return false
      if (!types.size) return true
      return types.has(filterExtension(name))
    })
  }, `${name}.matchingNames`)

  // File sizes arrive asynchronously. Only revisit groups with new data.
  const matchingSizes = reatomImageAggregate(
    matchingNames,
    `${name}.matchingSizes`,
    (group) => {
      const min = filterSizeMin()
      const max = filterSizeMax()
      return group.filter((image) => {
        const info = image.readFileInfo()
        return !!info && info.size >= min && info.size <= max
      })
    },
    (left, right) => left.concat(right),
  )
  const filteredImages = computed(
    () =>
      filterSizeMin() > 0 || filterSizeMax() < Infinity
        ? matchingSizes()
        : matchingNames(),
    `${name}.filtered`,
  )

  return {
    name,
    images,
    filteredImages,
    previewRange,
    trimCache: scope.trimCache,
  }
}, 'gallery.view')
