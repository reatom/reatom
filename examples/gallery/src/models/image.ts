import {
  type Atom,
  atom,
  computed,
  reatomBoolean,
  withLocalStorage,
  withChangeHook,
  isConnected,
  peek,
  withAsyncData,
  wrap,
  abortVar,
  throwAbort,
} from '@reatom/core'

import { parseImagePreviewMeta } from '../image-engine'
import { isRawImageFormat } from '../image-engine/types'
import { formatBytes, formatDate, formatDimensions } from '../imageFormat'
import {
  type CachedThumbnail,
  type ReatomImage,
  reatomImage,
} from '../reatomImage'
import type { ImageFile } from '../types'
import type { GalleryImageModel, GalleryImageProperties } from './contracts'
import {
  filterSizeMax,
  filterSizeMin,
  filterTypes,
  searchQuery,
} from './filters'
import { heicDecodeSupported } from './formatCapability'
import {
  computeDisplayTarget,
  lightboxDebouncedDisplayTarget,
  resolveLightboxDisplayTargetForImage,
  resolveOrientedMetaDimensions,
} from './lightboxDisplayTarget'
import { lightboxImage, lightboxOpen, lightboxZoom } from './lightboxState'
import {
  lightboxDisplayPreloadCount,
  lightboxSizedImageWindowIds,
} from './lightboxWindow'
import { loupeImageId, loupeThumbnailTarget } from './loupe'
import { developRawFullSize, ignoreExifOrientation } from './preferences'
import { acquireThumbnailSlot } from './thumbnailConcurrency'
import type { createThumbnailCache } from './thumbnailCache'
import { activeThumbnailTarget } from './view'

export function reatomGalleryImage(
  imageSource: ImageFile,
  onLoad?: (image: GalleryImageModel) => void,
  cache?: ReturnType<typeof createThumbnailCache>,
): GalleryImageModel {
  const name = `image#${imageSource.relativePath}`
  const previewLoadPriority = atom<'off' | 'high' | 'background'>(
    'off',
    `${name}.previewLoadPriority`,
  )

  const selected = atom(false, `${name}.selected`)
  const createFavorite = () =>
    reatomBoolean(false, `${name}.favorite`).extend(
      withLocalStorage(
        `gallery.favorite.${imageSource.rootName ?? ''}/${imageSource.relativePath}`,
      ),
    )

  const visible = computed(() => {
    const activeFilterTypes = filterTypes()
    const query = searchQuery().toLowerCase()
    const sizeMin = filterSizeMin()
    const sizeMax = filterSizeMax()

    if (activeFilterTypes.size > 0) {
      const dotIndex = imageSource.name.lastIndexOf('.')
      const extension =
        dotIndex >= 0 ? imageSource.name.slice(dotIndex + 1).toLowerCase() : ''
      if (!activeFilterTypes.has(extension === 'jpeg' ? 'jpg' : extension))
        return false
    }
    if (query && !imageSource.name.toLowerCase().includes(query)) return false
    if (sizeMin > 0 || sizeMax < Infinity) {
      const fileInfo = readFileInfo()
      if (!fileInfo) return false
      if (fileInfo.size < sizeMin || fileInfo.size > sizeMax) return false
    }
    return true
  }, `${name}.visible`)

  let favorite: ReturnType<typeof createFavorite> | undefined
  let pipeline: ReturnType<typeof createPipeline> | undefined
  let active = true
  let disposed = false
  const exifKeys = atom<string[]>([], `${name}.exifKeys`)
  function media() {
    if (!pipeline) {
      pipeline = createPipeline(
        imageSource,
        name,
        previewLoadPriority,
        cache?.take(imageSource.id),
      )
      pipeline.meta.data.extend(
        withChangeHook((meta) => {
          if (meta?.exif) exifKeys.set(Object.keys(meta.exif))
        }),
      )
      if (!disposed) onLoad?.(image)
      if (disposed) pipeline.dispose()
      else if (!active) pipeline.deactivate()
    }
    return pipeline
  }

  // Sorting may inspect every file. Keep only the scalar sort keys, without
  // retaining the file, parsed metadata or decoder graph for each entry.
  let sortSession: Atom<boolean> | undefined
  function sortKey<T>(
    key: string,
    read: (file: File, signal: AbortSignal) => Promise<T> | T,
  ) {
    const enabled = (sortSession ??= atom(
      active && !disposed,
      `${name}.sort.active`,
    ))
    return computed(async () => {
      if (!enabled()) throwAbort('inactive image')
      const signal = abortVar.require().signal
      const slot = await wrap(acquireThumbnailSlot(signal, 'background'))
      slot.start()
      try {
        const file = await wrap(imageSource.fileHandle.getFile())
        return await wrap(Promise.resolve(read(file, signal)))
      } finally {
        slot.release()
      }
    }, `${name}.sort.${key}`).extend(withAsyncData())
  }
  const createInfo = () =>
    sortKey('info', ({ name, size, type, lastModified }) => ({
      name,
      size,
      type,
      lastModified,
    }))
  const createArea = () =>
    sortKey('area', async (file, signal) => {
      const meta = await wrap(
        parseImagePreviewMeta(file, { filename: imageSource.name, signal }),
      )
      return meta ? meta.width * meta.height : 0
    })
  let info: ReturnType<typeof createInfo> | undefined
  let area: ReturnType<typeof createArea> | undefined
  function stopSortKeys() {
    sortSession?.set(false)
    info?.abort()
    area?.abort()
  }
  function readFileInfo() {
    if (imageSource.fileInfo) return imageSource.fileInfo
    const query = (info ??= createInfo())
    return query.data() ?? (query.pending() ? undefined : null)
  }
  function readArea() {
    const query = (area ??= createArea())
    return query.data() ?? (query.pending() ? undefined : 0)
  }

  // Keep the callable file reader and lazy properties on the same stable
  // record. Spreading the properties would evaluate every getter at scan time.
  const record = {
    id: imageSource.id,
    source: imageSource,
    selected,
    get favorite() {
      return (favorite ??= createFavorite())
    },
    visible,
    previewLoadPriority,
    exifKeys,
    readFileInfo,
    readArea,
    releaseMedia() {
      if (!pipeline) return true
      if (
        peek(previewLoadPriority) === 'background' ||
        isConnected(pipeline.thumbnail.data) ||
        isConnected(pipeline.display.thumbnail) ||
        isConnected(pipeline.meta.data) ||
        isConnected(pipeline.sizedImage.data)
      )
        return false
      if (cache) {
        const entry = pipeline.takeThumbnail()
        if (entry) cache.store(imageSource.id, entry)
      }
      pipeline.dispose()
      pipeline = undefined
      previewLoadPriority.set('off')
      return true
    },
    get fileInfo() {
      return media().fileInfo
    },
    get meta() {
      return media().meta
    },
    get thumbnailMeta() {
      return media().thumbnailMeta
    },
    get thumbnail() {
      return media().thumbnail
    },
    get thumbnailLongEdge() {
      return media().thumbnailLongEdge
    },
    get thumbnailArtifact() {
      return media().thumbnailArtifact
    },
    get sizedImage() {
      return media().sizedImage
    },
    get sizedImageArtifact() {
      return media().sizedImageArtifact
    },
    get rawDeveloped() {
      return media().rawDeveloped
    },
    get rawDevelopedFullSize() {
      return media().rawDevelopedFullSize
    },
    get rawEmbeddedPreviewImage() {
      return media().rawEmbeddedPreviewImage
    },
    get rawDevelopedImage() {
      return media().rawDevelopedImage
    },
    get fullImage() {
      return media().fullImage
    },
    get width() {
      return media().width
    },
    get height() {
      return media().height
    },
    get display() {
      return media().display
    },
    activate() {
      if (active || disposed) return
      active = true
      sortSession?.set(true)
      pipeline?.activate()
    },
    deactivate() {
      active = false
      stopSortKeys()
      pipeline?.deactivate()
    },
    dispose() {
      disposed = true
      stopSortKeys()
      pipeline?.dispose()
    },
  } satisfies GalleryImageProperties
  const image = Object.defineProperties(
    () => media()(),
    Object.getOwnPropertyDescriptors(record),
  ) as GalleryImageModel
  return image
}

function createPipeline(
  imageSource: ImageFile,
  name: string,
  previewLoadPriority: GalleryImageModel['previewLoadPriority'],
  initialThumbnail?: CachedThumbnail,
) {
  const sizedImageActive = computed(() => {
    if (!lightboxOpen()) return false
    return lightboxSizedImageWindowIds().has(imageSource.id)
  }, `${name}.sizedImageActive`)

  let imageModel!: ReatomImage

  const dimensions = computed(() => {
    const meta = imageModel.thumbnailMeta.data()
    if (!meta) return { width: 0, height: 0 }
    return resolveOrientedMetaDimensions(
      meta.width,
      meta.height,
      meta.exif,
      ignoreExifOrientation(),
    )
  }, `${name}.dimensions`)

  const displayTargetSize = computed(() => {
    if (!sizedImageActive()) return null

    const { width, height } = dimensions()
    const isCurrent = lightboxImage()?.id === imageSource.id
    if (isCurrent) {
      return (
        lightboxDebouncedDisplayTarget() ??
        computeDisplayTarget(width, height, lightboxZoom())
      )
    }

    return resolveLightboxDisplayTargetForImage(width, height, false)
  }, `${name}.displayTargetSize`)

  const bitmapDecodePriority = computed(() => {
    if (lightboxImage()?.id === imageSource.id) return 'current' as const
    return 'preload' as const
  }, `${name}.bitmapDecodePriority`)

  const developMaxDimension = computed(() => {
    const target = displayTargetSize()
    if (!target) return undefined
    return Math.max(target.width, target.height)
  }, `${name}.developMaxDimension`)

  const loupeThumbnailTargetSize = computed(() => {
    const activeTarget = activeThumbnailTarget()
    if (loupeImageId() !== imageSource.id) return activeTarget
    return Math.max(activeTarget, loupeThumbnailTarget())
  }, `${name}.loupeThumbnailTargetSize`)

  imageModel = reatomImage(imageSource.fileHandle, name, {
    filename: imageSource.name,
    initialFileInfo: imageSource.fileInfo,
    initialThumbnail,
    readIgnoreExifOrientation: () => ignoreExifOrientation(),
    readDevelopRaw: () => developRawFullSize(),
    previewLoadPriority,
    thumbnailTargetSize: loupeThumbnailTargetSize,
    readDisplayTarget: () => displayTargetSize(),
    readSizedImageActive: () => sizedImageActive(),
    readBitmapDecodePriority: () => bitmapDecodePriority(),
    readPreloadCount: () => lightboxDisplayPreloadCount(),
    readDevelopMaxDimension: () => developMaxDimension(),
    readHeicDecodeSupported: () => heicDecodeSupported(),
  })

  const width = computed(() => dimensions().width, `${name}.width`)

  const height = computed(() => dimensions().height, `${name}.height`)

  const displayStage = computed(() => {
    const sizedCanvas = imageModel.sizedImageArtifact()
    if (sizedCanvas && sizedCanvas.width > 0 && sizedCanvas.height > 0) {
      return 'developed'
    }
    if (imageModel.rawDevelopedImage.data()) return 'developed'
    if (imageModel.rawEmbeddedPreviewImage.data()) return 'embedded'
    return 'thumbnail'
  }, `${name}.display.stage`)

  const displaySource = computed(() => {
    const developedUrl = imageModel.developedImageUrl.data()
    if (developedUrl) return { url: developedUrl, orientationBaked: true }

    const embeddedUrl = imageModel.embeddedPreviewUrl.data()
    if (embeddedUrl) return { url: embeddedUrl, orientationBaked: false }

    return null
  }, `${name}.display.source`)

  const displayElement = computed(() => {
    imageModel.sizedImage.data()
    const sizedCanvas = imageModel.sizedImageArtifact()
    if (sizedCanvas && sizedCanvas.width > 0 && sizedCanvas.height > 0) {
      return sizedCanvas
    }
    return (
      imageModel.rawDevelopedImage.data() ??
      imageModel.rawEmbeddedPreviewImage.data() ??
      null
    )
  }, `${name}.display.element`)

  const isRawPipeline = computed(
    () =>
      isRawImageFormat(
        imageModel.thumbnailMeta.data()?.format ??
          imageModel.meta.data()?.format,
      ),
    `${name}.display.isRawPipeline`,
  )

  // Views keep their <img> across demand changes: a remounted element restarts
  // lazy loading and decoding of the same blob URL, which flashes every tile
  // when a folder scope is left and re-entered. Off-demand images read the
  // session cache without connecting (and so restarting) the thumbnail query.
  const thumbnailPreview = computed(
    () =>
      (previewLoadPriority() !== 'off' && imageModel.thumbnail.data()) ||
      imageModel.thumbnailArtifact(),
    `${name}.display.thumbnail`,
  )

  const preloadUrl = computed(() => {
    if (isRawPipeline()) {
      return (
        imageModel.rawEmbeddedPreviewImage.data()?.src ??
        imageModel.thumbnail.data()?.url ??
        ''
      )
    }
    // Lightbox preloading already runs sizedImage. A hidden full-resolution
    // <img> competes with that decode and pins a second, much larger image.
    return imageModel.thumbnail.data()?.url ?? ''
  }, `${name}.display.preloadUrl`)

  const sizeLabel = computed(() => {
    const fileInfo = imageModel.fileInfo.data()
    return fileInfo === null ? 'Size pending' : formatBytes(fileInfo.size)
  }, `${name}.display.sizeLabel`)

  const typeLabel = computed(() => {
    const fileInfo = imageModel.fileInfo.data()
    return fileInfo === null ? 'Type pending' : fileInfo.type || 'Unknown'
  }, `${name}.display.typeLabel`)

  const lastModifiedLabel = computed(() => {
    const fileInfo = imageModel.fileInfo.data()
    return fileInfo === null
      ? 'Modified pending'
      : formatDate(fileInfo.lastModified)
  }, `${name}.display.lastModifiedLabel`)

  const dimensionsLabel = computed(
    () => formatDimensions(width(), height(), 'Dimensions pending'),
    `${name}.display.dimensionsLabel`,
  )

  const summaryLabel = computed(
    () => `${sizeLabel()} | ${dimensionsLabel()} | ${lastModifiedLabel()}`,
    `${name}.display.summaryLabel`,
  )

  return imageModel.extend(() => ({
    width,
    height,
    display: {
      stage: displayStage,
      thumbnail: thumbnailPreview,
      source: displaySource,
      element: displayElement,
      preloadUrl,
      isRawPipeline,
      sizeLabel,
      typeLabel,
      lastModifiedLabel,
      dimensionsLabel,
      summaryLabel,
    },
  }))
}

export function isGalleryImageModel(
  value: ImageFile | GalleryImageModel,
): value is GalleryImageModel {
  return (
    'id' in value &&
    'source' in value &&
    'selected' in value &&
    'favorite' in value &&
    'previewLoadPriority' in value &&
    'visible' in value &&
    'width' in value &&
    'height' in value
  )
}
