import {
  abortVar,
  computed,
  effect,
  isAbort,
  reset,
  take,
  throwAbort,
  wrap,
} from '@reatom/core'

import { yieldToBrowser } from '../yieldToBrowser'
import type { GalleryImageModel } from './contracts'
import { galleryView } from './galleryScope'
import { lightboxImage } from './lightboxState'

const PREFETCH = 64

export const bindBackgroundPreviewLoader = () => {
  const loader = effect(async () => {
    const view = galleryView()
    if (!view) return
    const signal = abortVar.require().signal
    const failed = new WeakSet<GalleryImageModel>()
    const nearby = computed(() => {
      const { start, end } = view.previewRange()
      const images = view.filteredImages()
      const ordered = images.slice(start, end)
      // Warm the next rows in both directions before the far edges.
      for (let distance = 0; distance < PREFETCH; distance++) {
        const after = images[end + distance]
        const before = images[start - distance - 1]
        if (after) ordered.push(after)
        if (before) ordered.push(before)
      }
      return ordered
    }, `${view.name}.nearbyImages`)
    effect(() => {
      const keep = new Set(nearby())
      const current = lightboxImage()
      if (current) keep.add(current)
      view.trimCache(keep)
    }, `${view.name}.evictDistantImages`)
    const demand = computed(() => {
      let first: GalleryImageModel | null = null
      for (const image of nearby()) {
        const priority = image.previewLoadPriority()
        if (priority === 'high' && image.media.thumbnail.pending() > 0)
          return null
        if (
          !first &&
          priority === 'off' &&
          !failed.has(image) &&
          image.media.thumbnailLongEdge() === 0
        )
          first = image
      }
      return first
    }, `${view.name}.previewDemand`)
    abortVar.subscribe(demand.subscribe())
    while (true) {
      abortVar.throwIfAborted()
      await wrap(yieldToBrowser())
      const { candidate } = await wrap(
        take(
          demand,
          (next) => (next ? { candidate: next } : throwAbort()),
          'nextPreview',
        ),
      )

      // The grid may have claimed the photo while this loop was waiting.
      if (candidate.previewLoadPriority() !== 'off') continue
      const { thumbnail } = candidate.media
      candidate.previewLoadPriority.set('background')
      try {
        // A disconnected foreground subscriber may leave an aborted cached
        // request. Background admission owns a fresh attempt for that image.
        await wrap(thumbnail.retry())
      } catch (error) {
        if (!isAbort(error)) {
          failed.add(candidate)
          console.error('Background preview load failed:', error)
        }
      } finally {
        if (candidate.previewLoadPriority() === 'background') {
          candidate.previewLoadPriority.set('off')
          // A promoted request belongs to the foreground. Cancel only work
          // this branch still owns, leaving a progressive preview intact.
          if (signal.aborted) {
            thumbnail.abort()
            reset(thumbnail)
          }
        }
      }
    }
  }, 'gallery._backgroundPreviewLoader')

  return () => loader.unsubscribe()
}
