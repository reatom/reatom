import {
  type Atom,
  atom,
  type BooleanAtom,
  computed,
  isConnected,
  peek,
  reatomBoolean,
  reatomSet,
  type SetAtom,
  withChangeHook,
  withLocalStorage,
} from '@reatom/core'

import { hasGeometry } from '../image-engine/edits'
import { isRawImageFormat } from '../image-engine/types'
import { formatBytes, formatDate, formatDimensions } from '../imageFormat'
import {
  type CachedThumbnail,
  type ReatomImage,
  reatomImage,
} from '../reatomImage'
import type { ImageFile } from '../types'
import type { PreviewLoadPriority } from './contracts'
import { reatomEditHistory, reatomEdits } from './edits'
import { reatomImageMetadata } from './imageMetadata'
import {
  computeDisplayTarget,
  lightboxDisplayTarget,
  resolveOrientedMetaDimensions,
} from './lightboxDisplayTarget'
import { lightboxImage } from './lightboxState'
import {
  lightboxDisplayPreloadCount,
  lightboxSizedImageWindow,
} from './lightboxWindow'
import { loupeImage, loupeThumbnailTarget } from './loupe'
import { developRawFullSize, ignoreExifOrientation } from './preferences'
import type { createThumbnailCache } from './thumbnailCache'
import { activeThumbnailTarget } from './view'

type ImageMetadata = ReturnType<typeof reatomImageMetadata>
type ImageOwner = {
  onLoad: (image: GalleryImageModel) => void
  cache?: ReturnType<typeof createThumbnailCache>
  metadata?: ImageMetadata
}

export function reatomGalleryImage(
  source: ImageFile,
  owner?: ImageOwner,
  selection?: SetAtom<GalleryImage>,
) {
  return new GalleryImage(source, owner, selection)
}

export type GalleryImageModel = GalleryImage
export const visibleSlot = Symbol('gallery.slot')

// One active ordering owns the slot. Media can be evicted without
// replacing handles held by a cached folder, the grid or the lightbox.
class GalleryImage {
  [visibleSlot] = -1
  #priority?: Atom<PreviewLoadPriority>
  #favorite?: BooleanAtom
  #edits?: ReturnType<typeof reatomEdits>
  #editHistory?: ReturnType<typeof reatomEditHistory>
  #exifKeys?: Atom<string[]>
  #pipeline?: ReturnType<typeof reatomGalleryMedia>
  #state: 'active' | 'inactive' | 'disposed' = 'active'
  #info?: ReturnType<ImageMetadata['info']>
  #taken?: ReturnType<ImageMetadata['taken']>
  #area?: ReturnType<ImageMetadata['area']>
  readonly #metadata: ImageMetadata

  constructor(
    readonly source: ImageFile,
    private readonly owner?: ImageOwner,
    readonly selection = reatomSet<GalleryImage>(
      [],
      `selection#${source.relativePath}`,
    ),
  ) {
    this.#metadata = owner?.metadata ?? reatomImageMetadata(this.name)
  }

  selected() {
    return this.selection().has(this)
  }

  private get name() {
    return `image#${this.source.relativePath}`
  }

  get previewLoadPriority() {
    return (this.#priority ??= atom<PreviewLoadPriority>(
      'off',
      `${this.name}.previewLoadPriority`,
    ))
  }

  get favorite() {
    return (this.#favorite ??= reatomBoolean(
      false,
      `${this.name}.favorite`,
    ).extend(
      withLocalStorage(
        `gallery.favorite.${this.source.rootName ?? ''}/${this.source.relativePath}`,
      ),
    ))
  }

  get edits() {
    return (this.#edits ??= reatomEdits(
      `gallery.edits.${this.source.rootKey ?? this.source.rootName ?? ''}/${this.source.relativePath}`,
      `${this.name}.edits`,
    ))
  }

  get editHistory() {
    return (this.#editHistory ??= reatomEditHistory(
      this.edits,
      `${this.name}.editHistory`,
    ))
  }

  get exifKeys() {
    return (this.#exifKeys ??= atom<string[]>([], `${this.name}.exifKeys`))
  }

  get media() {
    if (!this.#pipeline) {
      this.#pipeline = reatomGalleryMedia(
        this,
        this.name,
        this.owner?.cache?.take(this.source),
      )
      this.#pipeline.meta.data.extend(
        withChangeHook((meta) => {
          if (meta?.exif) this.exifKeys.set(Object.keys(meta.exif))
        }),
      )
      if (this.#state === 'disposed') this.#pipeline.dispose()
      else {
        this.owner?.onLoad(this)
        // A dormant folder may have been left or resumed while this handle
        // had no media and was outside the resident set.
        if (this.owner?.metadata)
          this.#state = peek(this.#metadata.active) ? 'active' : 'inactive'
        if (this.#state === 'inactive') this.#pipeline.deactivate()
      }
    }
    return this.#pipeline
  }

  readFileInfo() {
    return (
      this.source.fileInfo ??
      (this.#info ??= this.#metadata.info(this.source))()
    )
  }
  readDateTaken() {
    return (this.#taken ??= this.#metadata.taken(this.source))()
  }
  readArea() {
    const area = (this.#area ??= this.#metadata.area(this.source))()
    return area === null ? 0 : area
  }

  releaseMedia() {
    const media = this.#pipeline
    if (!media) return true
    if (
      peek(this.previewLoadPriority) === 'background' ||
      isConnected(media.thumbnail.data) ||
      isConnected(media.display.thumbnail) ||
      isConnected(media.meta.data) ||
      isConnected(media.viewer)
    )
      return false
    if (this.owner?.cache) {
      const entry = media.takeThumbnail()
      if (entry) this.owner.cache.store(this.source, entry)
    }
    media.dispose()
    this.#pipeline = undefined
    this.previewLoadPriority.set('off')
    return true
  }

  activate() {
    if (this.#state !== 'inactive') return
    this.#state = 'active'
    if (!this.owner?.metadata) this.#metadata.active.set(true)
    this.#pipeline?.activate()
  }

  deactivate() {
    if (this.#state !== 'active') return
    this.#state = 'inactive'
    this.#priority?.set('off')
    if (!this.owner?.metadata) this.#metadata.deactivate()
    this.#pipeline?.deactivate()
  }

  dispose() {
    this.deactivate()
    this.#state = 'disposed'
    this.#pipeline?.dispose()
  }
}

function reatomGalleryMedia(
  image: GalleryImage,
  name: string,
  initialThumbnail?: CachedThumbnail,
) {
  const { source: imageSource, previewLoadPriority } = image
  const sizedImageActive = computed(
    () => lightboxSizedImageWindow().has(image),
    `${name}.sizedImageActive`,
  )

  const ignoreOrientation = computed(() => {
    const edits = image.edits()
    return edits && hasGeometry(edits)
      ? edits.ignoreExif
      : ignoreExifOrientation()
  }, `${name}.ignoreOrientation`)

  const dimensions = computed(() => {
    const meta = imageModel.thumbnailMeta.data()
    if (!meta) return { width: 0, height: 0 }
    return resolveOrientedMetaDimensions(
      meta.width,
      meta.height,
      meta.exif,
      ignoreOrientation(),
    )
  }, `${name}.dimensions`)

  const displayTargetSize = computed(() => {
    if (!sizedImageActive()) return null

    if (lightboxImage() === image) return lightboxDisplayTarget()
    const { width, height } = dimensions()
    return computeDisplayTarget(width, height, 1)
  }, `${name}.displayTargetSize`)

  const loupeThumbnailTargetSize = computed(() => {
    const activeTarget = activeThumbnailTarget()
    const target =
      loupeImage() === image
        ? Math.max(activeTarget, loupeThumbnailTarget())
        : activeTarget
    // The kept part must fill the card, so a crop needs a larger decode.
    const crop = image.edits()?.crop
    return crop
      ? Math.ceil(target / Math.max(0.25, Math.min(crop.width, crop.height)))
      : target
  }, `${name}.loupeThumbnailTargetSize`)

  const imageModel: ReatomImage = reatomImage(imageSource.fileHandle, name, {
    filename: imageSource.name,
    initialFileInfo: imageSource.fileInfo,
    initialThumbnail,
    readIgnoreExifOrientation: ignoreOrientation,
    readEdits: () => image.edits(),
    readDevelopRaw: developRawFullSize,
    previewLoadPriority,
    thumbnailTargetSize: loupeThumbnailTargetSize,
    readDisplayTarget: displayTargetSize,
    readSizedImageActive: sizedImageActive,
    readBitmapDecodePriority: () =>
      lightboxImage() === image ? 'current' : 'preload',
    readPreloadCount: lightboxDisplayPreloadCount,
  })

  const width = computed(() => dimensions().width, `${name}.width`)

  const height = computed(() => dimensions().height, `${name}.height`)

  const isRawPipeline = computed(() => {
    const preview = imageModel.thumbnailMeta.data()
    if (preview === undefined) return false
    return isRawImageFormat((preview ?? imageModel.meta.data())?.format)
  }, `${name}.display.isRawPipeline`)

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

  const sizeLabel = computed(() => {
    const fileInfo = imageModel.fileInfo()
    return fileInfo === null ? 'Size pending' : formatBytes(fileInfo.size)
  }, `${name}.display.sizeLabel`)

  const typeLabel = computed(() => {
    const fileInfo = imageModel.fileInfo()
    return fileInfo === null ? 'Type pending' : fileInfo.type || 'Unknown'
  }, `${name}.display.typeLabel`)

  const lastModifiedLabel = computed(() => {
    const fileInfo = imageModel.fileInfo()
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

  return {
    ...imageModel,
    ignoreOrientation,
    width,
    height,
    display: {
      thumbnail: thumbnailPreview,
      isRawPipeline,
      sizeLabel,
      typeLabel,
      lastModifiedLabel,
      dimensionsLabel,
      summaryLabel,
    },
  }
}
