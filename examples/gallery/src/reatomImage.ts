import type { Atom, Computed } from '@reatom/core'
import {
  abortVar,
  action,
  atom,
  bind,
  computed,
  peek,
  reset,
  take,
  throwAbort,
  withAbort,
  withAsyncData,
  withChangeHook,
  withDisconnectHook,
  wrap,
} from '@reatom/core'

import type { ThumbnailOptions, ThumbnailResult } from './image-engine'
import {
  loadThumbnailWithMeta,
  parseImageMeta,
  parseImagePreviewMeta,
  revokeThumbnail,
} from './image-engine'
import { longEdge, megapixels } from './image-engine/decodePolicy'
import { extractRawPreview } from './image-engine/formats/raw'
import type { RawDevelopResult } from './image-engine/formats/rawDevelop'
import { developRawToJpegBlob } from './image-engine/formats/rawDevelop'
import { resolveImageOrientationStyle } from './image-engine/orientation'
import {
  clearCanvasElement,
  decodeBlobToCanvas,
} from './image-engine/resizeBitmap'
import {
  DEFAULT_MAX_SIZE,
  type ImageMeta,
  isRawImageFormat,
  type RawImageFormat,
} from './image-engine/types'
import type { BitmapDecodePriority } from './models/bitmapDecodeLane'
import { acquireBitmapDecodeSlot } from './models/bitmapDecodeLane'
import type { PreviewLoadPriority } from './models/contracts'
import { canBrowserDecodeImageType } from './models/formatCapability'
import { acquireImageDecodeSlot } from './models/imageDecodeConcurrency'
import {
  resolveOrientedMetaDimensions,
  resolveSizedDecodeTarget,
  shouldUpgradeSizedImage,
} from './models/lightboxDisplayTarget'
import { acquireThumbnailSlot } from './models/thumbnailConcurrency'
import type { ImageFileInfo } from './types'

export type DisplayTargetSize = {
  width: number
  height: number
  zoom: number
}

export type CachedThumbnail = {
  artifact: ThumbnailResult
  longEdge: number
  ignoreOrientation: boolean
  meta: ImageMeta | null
  fileInfo: ImageFileInfo
}

export type ReatomImageOptions = {
  initialThumbnail?: CachedThumbnail
  thumbnailOptions?: ThumbnailOptions
  filename?: string
  initialFileInfo?: ImageFileInfo
  onMetaChange?: (meta: ImageMeta | null | undefined) => void
  readIgnoreExifOrientation?: () => boolean
  readDevelopRaw?: () => boolean
  previewLoadPriority?: Atom<PreviewLoadPriority>
  thumbnailTargetSize?: Computed<number>
  readDisplayTarget?: () => DisplayTargetSize | null
  readSizedImageActive?: () => boolean
  readBitmapDecodePriority?: () => BitmapDecodePriority
  readPreloadCount?: () => number
  readDevelopMaxDimension?: () => number | undefined
  readHeicDecodeSupported?: () => boolean | null
}

function isRawImageMeta(meta: ImageMeta | null): meta is ImageMeta & {
  format: RawImageFormat
} {
  return isRawImageFormat(meta?.format)
}

function getBlobFileInfo(blob: Blob, fallbackName: string): ImageFileInfo {
  if (blob instanceof File) {
    return {
      name: blob.name,
      size: blob.size,
      type: blob.type,
      lastModified: blob.lastModified,
    }
  }

  return {
    name: fallbackName,
    size: blob.size,
    type: blob.type,
    lastModified: 0,
  }
}

function isImageDecodeError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'EncodingError'
}

function waitForImageLoad(image: HTMLImageElement): Promise<boolean> {
  if (image.complete) return Promise.resolve(image.naturalWidth > 0)
  return new Promise((resolve) => {
    image.addEventListener('load', () => resolve(image.naturalWidth > 0), {
      once: true,
    })
    image.addEventListener('error', () => resolve(false), { once: true })
  })
}

async function decodeImageFromUrl(
  url: string,
  meta: ImageMeta | null,
  ignoreExifOrientation: boolean,
): Promise<HTMLImageElement | null> {
  const signal = abortVar.require().signal
  if (signal.aborted) throwAbort()

  const decodeSlot = await wrap(acquireImageDecodeSlot(signal))
  decodeSlot.start()
  let image: HTMLImageElement | null = null
  const candidate = new Image()
  const releaseSource = () => {
    candidate.src = ''
  }
  abortVar.subscribe(releaseSource)
  try {
    candidate.decoding = 'async'
    candidate.src = url
    const decoding = candidate.decode()
    try {
      await wrap(decoding)
      image = candidate
    } catch (error) {
      if (signal.aborted) {
        await decoding.catch(() => null)
        throwAbort('image decode aborted')
      }
      if (!isImageDecodeError(error)) throw error
      image = (await wrap(waitForImageLoad(candidate))) ? candidate : null
    }
  } finally {
    if (!image || signal.aborted) releaseSource()
    decodeSlot.release()
  }
  if (!image) return null

  const orientationStyle = resolveImageOrientationStyle(
    meta?.exif,
    ignoreExifOrientation,
  )
  if (orientationStyle) {
    image.style.imageOrientation = orientationStyle
  }
  return image
}

function previewLongEdge(meta: ImageMeta | null): number {
  if (!meta?.embeddedPreview) return 0
  const previewWidth = meta.embeddedPreview.width ?? 0
  const previewHeight = meta.embeddedPreview.height ?? 0
  return Math.max(previewWidth, previewHeight)
}

async function resolveSizedImageSourceBlob(
  fileBlob: Blob,
  metaState: ImageMeta,
  developRawEnabled: boolean,
  developMaxDimension: number | undefined,
  targetLongEdge: number,
  ignoreOrientation: boolean,
  signal: AbortSignal,
): Promise<Blob> {
  if (!isRawImageMeta(metaState)) return fileBlob

  const embeddedPreview =
    metaState.embeddedPreview?.blob ??
    (await extractRawPreview(fileBlob, metaState.format, { signal }).catch(
      () => null,
    ))
  if (!embeddedPreview) return fileBlob

  const embeddedLongEdge = previewLongEdge(metaState)
  const needsDevelopedSource =
    developRawEnabled &&
    developMaxDimension !== undefined &&
    (embeddedLongEdge <= 0 || targetLongEdge > embeddedLongEdge * 1.1)

  if (!needsDevelopedSource) return embeddedPreview

  const developed = await developRawToJpegBlob(fileBlob, {
    exif: metaState.exif,
    ignoreOrientation,
    maxDimension: developMaxDimension,
    sourceLongEdge: Math.max(metaState.width, metaState.height),
    signal,
  })

  return developed?.blob ?? embeddedPreview
}

type Query = { abort(): void; reset(): void }

export function reatomImage(
  source: FileSystemFileHandle | Blob,
  name: string,
  options?: ReatomImageOptions,
) {
  const ignoreExifOrientation = () =>
    options?.readIgnoreExifOrientation?.() ?? false

  const active = atom(true, `${name}.active`)
  let disposed = false
  const interrupted = new Set<Query>()
  const pending = new Map<AbortController, Query>()
  const requested = new Set<Query>()
  const trackProducer = (query: Query) => {
    if (disposed) throwAbort('image disposed')
    // Completed file and preview queries survive a round trip through the cache.
    if (!peek(active)) {
      interrupted.add(query)
      throwAbort('image inactive')
    }
    requested.add(query)
    const controller = abortVar.require()
    pending.set(controller, query)
    return {
      [Symbol.dispose]() {
        pending.delete(controller)
      },
    }
  }

  const file = computed(async (): Promise<Blob> => {
    using _producer = trackProducer(file)
    if (source instanceof Blob) return source
    return await wrap(source.getFile())
  }, `${name}.file`).extend(withAsyncData())

  const cached = options?.initialThumbnail
  const fileInfo = computed(() => {
    const known = cached?.fileInfo ?? options?.initialFileInfo
    if (known) return known
    const blob = file.data()
    return blob ? getBlobFileInfo(blob, options?.filename ?? name) : null
  }, `${name}.fileInfo`)

  const thumbnailMeta = computed(async (): Promise<ImageMeta | null> => {
    using _producer = trackProducer(thumbnailMeta)
    if (cached) return cached.meta
    const blob = await wrap(file())
    return await wrap(
      parseImagePreviewMeta(blob, {
        filename: options?.filename,
        signal: abortVar.require().signal,
      }),
    )
  }, `${name}.thumbnailMeta`).extend(withAsyncData({ initState: cached?.meta }))

  // The grid only needs the preview metadata. The table, the inspector and
  // exports create the full query with their first read. The factory reads no
  // atoms, so it keeps one query for the lifetime of the image. Deactivation
  // and disposal abort that query together with the other producers.
  const details = computed(() => {
    const meta = computed(async (): Promise<ImageMeta | null> => {
      using _producer = trackProducer(meta)
      const blob = await wrap(file())
      return await wrap(
        parseImageMeta(blob, {
          filename: options?.filename,
          signal: abortVar.require().signal,
        }),
      )
    }, `${name}.meta`).extend(withAsyncData())
    if (options?.onMetaChange) {
      meta.data.extend(withChangeHook(options.onMetaChange))
    }
    return { meta }
  }, `${name}.details`)

  const thumbnailLongEdge = atom(
    cached?.longEdge ?? 0,
    `${name}.thumbnail.longEdge`,
  )
  const thumbnailArtifact = atom<ThumbnailResult | null>(
    cached?.artifact ?? null,
    `${name}.thumbnail.artifact`,
  )
  const thumbnailIgnoreOrientation = atom(
    cached?.ignoreOrientation ?? false,
    `${name}.thumbnail.ignoreOrientation`,
  )
  // A virtual row can leave the working set without losing its preview. Transfer
  // the URL before disposal, without retaining the file or embedded JPEG.
  const takeThumbnail = action((): CachedThumbnail | undefined => {
    const artifact = peek(thumbnailArtifact)
    if (!artifact) return
    const info = peek(fileInfo)
    if (!info) return
    const meta = cached ? cached.meta : peek(thumbnailMeta.data)
    thumbnailArtifact.set(null)
    return {
      artifact,
      longEdge: peek(thumbnailLongEdge),
      ignoreOrientation: peek(thumbnailIgnoreOrientation),
      meta: meta ? { ...meta, embeddedPreview: undefined } : null,
      fileInfo: info,
    }
  }, `${name}.takeThumbnail`)

  const clearThumbnail = () => {
    const artifact = peek(thumbnailArtifact)
    if (artifact) revokeThumbnail(artifact)
    thumbnailArtifact.set(null)
    thumbnailLongEdge.set(0)
    thumbnailIgnoreOrientation.set(false)
  }

  const readReusableThumbnail = (
    requestedMaxSize: number,
    ignoreOrientation: boolean,
  ) => {
    const existing = peek(thumbnailArtifact)
    if (
      existing !== null &&
      requestedMaxSize > 0 &&
      peek(thumbnailLongEdge) >= requestedMaxSize &&
      peek(thumbnailIgnoreOrientation) === ignoreOrientation
    ) {
      return existing
    }
    return null
  }

  const thumbnail = computed(async (): Promise<ThumbnailResult> => {
    using _producer = trackProducer(thumbnail)
    // Dependency tracking only covers reads before the first await, so every
    // reactive input must be captured synchronously here. Otherwise a late
    // thumbnail-target upgrade (e.g. the grid getting measured after mount)
    // would never re-decode the thumbnail.
    const thumbnailTargetSize = options?.thumbnailTargetSize
    let requestedMaxSize = thumbnailTargetSize?.() ?? DEFAULT_MAX_SIZE
    const ignoreOrientation = ignoreExifOrientation()
    const previewLoadPriority = options?.previewLoadPriority

    // Shrink / same-bucket resize: keep the already-decoded thumbnail.
    // Lifetime belongs to its cached folder scope, not the grid connection:
    // GridImage stops reading `.data()` when priority is off, which would
    // otherwise disconnect and wipe the cache.
    const reusable = readReusableThumbnail(requestedMaxSize, ignoreOrientation)
    if (reusable) return reusable

    if (previewLoadPriority) {
      while (peek(previewLoadPriority) === 'off') {
        await wrap(
          take(
            previewLoadPriority,
            (next) => (next !== 'off' ? next : throwAbort()),
            'thumbnail.priority',
          ),
        )
      }
    }

    if (requestedMaxSize === 0 && thumbnailTargetSize) {
      requestedMaxSize = await wrap(
        take(
          thumbnailTargetSize,
          (next) => next || throwAbort(),
          'thumbnail.targetMeasured',
        ),
      )
    }

    const reusableAfterMeasure = readReusableThumbnail(
      requestedMaxSize,
      ignoreOrientation,
    )
    if (reusableAfterMeasure) return reusableAfterMeasure

    const signal = abortVar.require().signal
    const readSlotPriority = bind(() =>
      previewLoadPriority && peek(previewLoadPriority) !== 'high'
        ? ('background' as const)
        : ('high' as const),
    )
    let thumbnailSlot = await wrap(
      acquireThumbnailSlot(signal, readSlotPriority),
    )
    // Demand can disappear while queued. Return the unstarted lease and wait
    // again rather than spending IO or decoder work on an off-priority image.
    while (previewLoadPriority && peek(previewLoadPriority) === 'off') {
      thumbnailSlot.release()
      await wrap(
        take(
          previewLoadPriority,
          (next) => (next !== 'off' ? next : throwAbort()),
          'thumbnail.priority',
        ),
      )
      thumbnailSlot = await wrap(acquireThumbnailSlot(signal, readSlotPriority))
    }
    thumbnailSlot.start()

    try {
      const [fileState, metaState] = await wrap(
        // Source is immutable; option dependencies were captured before the
        // first await. Start file IO only after measurement and queue admission.
        Promise.all([file(), thumbnailMeta()]),
      )
      // Monotonic decode size: never regenerate a smaller thumbnail than we
      // already produced; upgrades only go larger.
      const maxSize = Math.max(peek(thumbnailLongEdge), requestedMaxSize)
      const thumbnailOptions = {
        ...options?.thumbnailOptions,
        maxSize,
        ignoreExifOrientation: ignoreOrientation,
        signal,
        // bind lets an already-aborted producer dispose a late preview; wrap
        // would throw before the callback could release the transferred URL.
        onPreview: bind((preview: ThumbnailResult) => {
          if (signal.aborted) {
            revokeThumbnail(preview)
            return
          }
          const previous = peek(thumbnailArtifact)
          if (previous === preview) return
          const previewSize = Math.max(preview.width, preview.height)
          if (
            previous &&
            peek(thumbnailIgnoreOrientation) === ignoreOrientation &&
            peek(thumbnailLongEdge) >= previewSize
          ) {
            revokeThumbnail(preview)
            return
          }
          thumbnailArtifact.set(preview)
          thumbnailIgnoreOrientation.set(ignoreOrientation)
          thumbnailLongEdge.set(previewSize)
          thumbnail.data.set(preview)
          if (previous) revokeThumbnail(previous)
        }),
      }
      const thumbnailPromise = loadThumbnailWithMeta(
        fileState,
        metaState,
        thumbnailOptions,
      )
      let thumbnailResult: ThumbnailResult
      try {
        thumbnailResult = await wrap(thumbnailPromise)
      } catch (error) {
        if (!signal.aborted) throw error

        const lateThumbnailResult = await thumbnailPromise.catch(() => null)
        if (lateThumbnailResult) revokeThumbnail(lateThumbnailResult)
        throw error
      }
      if (signal.aborted) {
        revokeThumbnail(thumbnailResult)
        throwAbort('thumbnail request aborted')
      }

      const previousThumbnail = peek(thumbnailArtifact)
      if (previousThumbnail && previousThumbnail !== thumbnailResult) {
        revokeThumbnail(previousThumbnail)
      }
      thumbnailArtifact.set(thumbnailResult)
      thumbnailIgnoreOrientation.set(ignoreOrientation)
      if (maxSize > peek(thumbnailLongEdge)) {
        thumbnailLongEdge.set(maxSize)
      }
      // Ownership transferred to thumbnailArtifact. Replacement or disposal
      // revokes it, even when resetting this query also aborts its producer.
      return thumbnailResult
    } finally {
      thumbnailSlot.release()
    }
  }, `${name}.thumbnail`).extend(withAsyncData())

  // The grid needs file metadata and a thumbnail. Allocate the display queries
  // only for a viewer, a preload, or an export, and release them as one unit.
  const viewer = computed(() => {
    if (!active()) return null
    return reatomImageViewer(
      { file, fileInfo, meta: () => details().meta(), thumbnailMeta },
      name,
      options,
    )
  }, `${name}.viewer`).extend(
    withAbort(),
    withDisconnectHook((target) => {
      target.abort()
      reset(target)
    }),
  )

  function resetInterrupted(query: Query) {
    query.reset()
    const artifact = peek(thumbnailArtifact)
    if (query === thumbnail && artifact) thumbnail.data.set(artifact)
  }

  const deactivate = action(() => {
    if (!active()) return
    active.set(false)
    viewer()
    // Snapshot before abort, which can finish a producer synchronously.
    for (const query of pending.values()) interrupted.add(query)
    for (const controller of pending.keys()) controller.abort('image inactive')
    pending.clear()
    for (const query of interrupted) resetInterrupted(query)
  }, `${name}.deactivate`)

  const activate = action(() => {
    if (disposed || active()) return
    active.set(true)
    for (const query of interrupted) resetInterrupted(query)
    interrupted.clear()
  }, `${name}.activate`)

  const dispose = action(() => {
    if (disposed) return
    disposed = true
    deactivate()
    clearThumbnail()
    for (const query of requested) query.reset()
  }, `${name}.dispose`)

  return {
    file,
    fileInfo,
    thumbnailMeta,
    details,
    thumbnail,
    viewer,
    thumbnailArtifact,
    thumbnailLongEdge,
    takeThumbnail,
    activate,
    deactivate,
    dispose,
  }
}

export type ReatomImage = ReturnType<typeof reatomImage>

function reatomImageViewer(
  {
    file,
    fileInfo,
    meta,
    thumbnailMeta,
  }: {
    file(): Promise<Blob>
    fileInfo(): ImageFileInfo | null
    meta(): Promise<ImageMeta | null>
    thumbnailMeta(): Promise<ImageMeta | null>
  },
  name: string,
  options?: ReatomImageOptions,
) {
  const developRawEnabled = () => options?.readDevelopRaw?.() !== false
  const ignoreExifOrientation = () =>
    options?.readIgnoreExifOrientation?.() ?? false
  const signal = abortVar.require().signal
  const display = new Set<Query>()
  function reatomDisplayQuery<T>(read: () => Promise<T>, name: string) {
    const query = computed(async (): Promise<T> => {
      if (signal.aborted) throwAbort('viewer closed')
      display.add(query)
      return read()
    }, name).extend(withAsyncData())
    return query
  }

  const sizedImageLongEdge = atom(0, `${name}.sizedImage.longEdge`)
  const sizedImageSourceKey = atom('', `${name}.sizedImage.sourceKey`)
  const sizedImageArtifact = atom<HTMLCanvasElement | null>(
    null,
    `${name}.sizedImage.artifact`,
  )

  const clearSizedImage = () => {
    const artifact = peek(sizedImageArtifact)
    if (artifact) clearCanvasElement(artifact)
    sizedImageArtifact.set(null)
    sizedImageLongEdge.set(0)
    sizedImageSourceKey.set('')
  }

  const createTrackedObjectUrl = (blob: Blob) => {
    const url = URL.createObjectURL(blob)
    abortVar.subscribe(() => URL.revokeObjectURL(url))
    return url
  }

  const rawEmbeddedPreviewImage = reatomDisplayQuery(async () => {
    const ignoreOrientation = ignoreExifOrientation()
    const preview = await wrap(thumbnailMeta())
    if (!isRawImageMeta(preview)) return null

    const [blob, details] = await wrap(Promise.all([file(), meta()]))
    if (!isRawImageMeta(details)) return null
    const embedded =
      details.embeddedPreview?.blob ??
      (await wrap(
        extractRawPreview(blob, details.format, {
          signal: abortVar.require().signal,
        }),
      ))
    if (!embedded) return null
    return decodeImageFromUrl(
      createTrackedObjectUrl(embedded),
      preview,
      ignoreOrientation,
    )
  }, `${name}.rawEmbeddedPreviewImage`)

  async function develop(
    ignoreOrientation: boolean,
    maxDimension?: number,
  ): Promise<RawDevelopResult | null> {
    const [blob, details] = await wrap(Promise.all([file(), meta()]))
    if (!isRawImageMeta(details)) return null
    return wrap(
      developRawToJpegBlob(blob, {
        exif: details.exif,
        ignoreOrientation,
        maxDimension,
        sourceLongEdge: Math.max(details.width, details.height),
        signal: abortVar.require().signal,
      }),
    )
  }

  const rawDevelopedFullSize = reatomDisplayQuery(async () => {
    if (!developRawEnabled()) return null
    return develop(ignoreExifOrientation())
  }, `${name}.rawDevelopedFullSize`)

  const rawDevelopedImage = reatomDisplayQuery(async () => {
    if (!developRawEnabled()) return null
    const ignoreOrientation = ignoreExifOrientation()
    const preview = await wrap(thumbnailMeta())
    if (!isRawImageMeta(preview)) return null
    const developed = await wrap(
      develop(
        ignoreOrientation,
        peek(() => options?.readDevelopMaxDimension?.()),
      ),
    )
    if (!developed) return null
    return decodeImageFromUrl(
      createTrackedObjectUrl(developed.blob),
      preview,
      true,
    )
  }, `${name}.rawDevelopedImage`)

  const fullImageUrl = reatomDisplayQuery(async () => {
    const metaState = await wrap(thumbnailMeta())
    if (isRawImageMeta(metaState)) return null

    const blob = await wrap(file())
    return createTrackedObjectUrl(blob)
  }, `${name}.fullUrl`)

  const fullImage = reatomDisplayQuery(async () => {
    const ignoreOrientation = ignoreExifOrientation()
    const metaState = await wrap(thumbnailMeta())
    if (isRawImageMeta(metaState)) return null

    const url = await wrap(fullImageUrl())
    if (!url) return null

    return decodeImageFromUrl(url, metaState, ignoreOrientation)
  }, `${name}.fullImage`)

  const sizedImage = reatomDisplayQuery(async () => {
    if (!options?.readDisplayTarget || !options.readSizedImageActive) {
      return null
    }

    if (!options.readSizedImageActive()) {
      clearSizedImage()
      return null
    }

    const displayTarget = options.readDisplayTarget()
    if (!displayTarget) return null

    const fileInfoState = fileInfo()
    const heicSupported = options.readHeicDecodeSupported?.() ?? null
    const ignoreOrientation = ignoreExifOrientation()
    const developRaw = developRawEnabled()
    const developMaxDimension = options.readDevelopMaxDimension?.()
    const preloadCount = options.readPreloadCount?.() ?? 0
    const priority = peek(
      () => options.readBitmapDecodePriority?.() ?? 'current',
    )
    const sourceKey = `${ignoreOrientation}:${developRaw}`

    const metaState = await wrap(thumbnailMeta())
    // Native image decoding can support files our header parser cannot size.
    if (!metaState) return wrap(fullImage())

    if (
      fileInfoState &&
      !canBrowserDecodeImageType(fileInfoState.type, heicSupported)
    ) {
      return null
    }

    const oriented = resolveOrientedMetaDimensions(
      metaState.width,
      metaState.height,
      metaState.exif,
      ignoreOrientation,
    )
    const decodeTarget = resolveSizedDecodeTarget(
      oriented.width,
      oriented.height,
      displayTarget,
      displayTarget.zoom,
      preloadCount,
    )

    if (decodeTarget === 'original') {
      try {
        const original = await wrap(fullImage())
        clearSizedImage()
        return original
      } catch (error) {
        if (abortVar.require().signal.aborted) throw error
      }
      clearSizedImage()
      return null
    }

    const nextLongEdge = longEdge(decodeTarget)
    const currentLongEdge = peek(sizedImageLongEdge)
    const existingArtifact = peek(sizedImageArtifact)
    if (
      existingArtifact &&
      peek(sizedImageSourceKey) === sourceKey &&
      !shouldUpgradeSizedImage(currentLongEdge, decodeTarget)
    ) {
      return existingArtifact
    }

    const signal = abortVar.require().signal
    if (signal.aborted) throwAbort()

    const outputMegapixels = megapixels(decodeTarget.width, decodeTarget.height)
    const bitmapSlot = await wrap(
      acquireBitmapDecodeSlot(signal, priority, outputMegapixels),
    )
    bitmapSlot.start()

    try {
      const fileBlob = await wrap(file())
      const sourceBlob = await wrap(
        resolveSizedImageSourceBlob(
          fileBlob,
          metaState,
          developRaw,
          developMaxDimension,
          nextLongEdge,
          ignoreOrientation,
          signal,
        ),
      )

      const sourceMeta =
        isRawImageMeta(metaState) && sourceBlob !== fileBlob
          ? await wrap(parseImagePreviewMeta(sourceBlob))
          : metaState

      const canvasPromise = decodeBlobToCanvas(
        sourceBlob,
        decodeTarget,
        sourceMeta,
        ignoreOrientation,
        signal,
      )
      let canvas: HTMLCanvasElement
      try {
        canvas = await wrap(canvasPromise)
      } catch (error) {
        if (!signal.aborted) throw error

        const lateCanvas = await canvasPromise.catch(() => null)
        if (lateCanvas) clearCanvasElement(lateCanvas)
        throw error
      }

      if (signal.aborted) {
        clearCanvasElement(canvas)
        throwAbort('sized image decode aborted')
      }

      const previousArtifact = peek(sizedImageArtifact)
      if (previousArtifact && previousArtifact !== canvas) {
        clearCanvasElement(previousArtifact)
      }

      sizedImageLongEdge.set(nextLongEdge)
      sizedImageSourceKey.set(sourceKey)
      sizedImageArtifact.set(canvas)
      abortVar.subscribe(() => {
        if (peek(sizedImageArtifact) !== canvas) {
          clearCanvasElement(canvas)
        }
      })

      return canvas
    } finally {
      bitmapSlot.release()
    }
  }, `${name}.sizedImage`)

  abortVar.subscribe(() => {
    for (const query of display) {
      query.abort()
      query.reset()
    }
    clearSizedImage()
  })

  return {
    sizedImage,
    sizedImageLongEdge,
    sizedImageArtifact,
    fullImageUrl,
    fullImage,
    rawEmbeddedPreviewImage,
    rawDevelopedImage,
    rawDevelopedFullSize,
  }
}
