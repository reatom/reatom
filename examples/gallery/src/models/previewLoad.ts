import {
  abortVar,
  computed,
  effect,
  isAbort,
  take,
  throwAbort,
  wrap,
} from '@reatom/core'

import { yieldToBrowser } from '../yieldToBrowser'
import type { GalleryImageModel } from './contracts'
import { activeGalleryScope } from './galleryScope'
import { lightboxImage } from './lightboxState'

const PREFETCH = 64

export const bindBackgroundPreviewLoader = () => {
  const failed = new WeakSet<GalleryImageModel>()
  const loader = effect(async () => {
    const scope = activeGalleryScope()
    if (!scope) return
    const nearby = computed(() => {
      const { start, end } = scope.previewRange()
      const images = scope.filteredImages()
      const ordered = images.slice(start, end)
      // Warm the next rows in both directions before the far edges.
      for (let distance = 0; distance < PREFETCH; distance++) {
        const after = images[end + distance]
        const before = images[start - distance - 1]
        if (after) ordered.push(after)
        if (before) ordered.push(before)
      }
      return ordered
    }, 'gallery.nearbyImages')
    const eviction = effect(() => {
      const keep = new Set(nearby())
      const current = lightboxImage()
      if (current) keep.add(current)
      scope.trimCache(keep)
    }, 'gallery.evictDistantImages')
    abortVar.subscribe(() => eviction.unsubscribe())
    const demand = computed(() => {
      let first: GalleryImageModel | null = null
      for (const image of nearby()) {
        const priority = image.previewLoadPriority()
        if (priority === 'high' && image.thumbnail.pending() > 0) return null
        if (
          !first &&
          priority === 'off' &&
          !failed.has(image) &&
          image.thumbnailLongEdge() === 0
        )
          first = image
      }
      return first
    }, 'gallery.previewDemand')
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

      candidate.previewLoadPriority.set('background')
      try {
        // A disconnected foreground subscriber may leave an aborted cached
        // request. Background admission owns a fresh attempt for that image.
        await wrap(candidate.thumbnail.retry())
      } catch (error) {
        if (!isAbort(error)) {
          failed.add(candidate)
          console.error('Background preview load failed:', error)
        }
      } finally {
        if (candidate.previewLoadPriority() === 'background') {
          candidate.previewLoadPriority.set('off')
        }
      }
    }
  }, 'gallery._backgroundPreviewLoader')

  return () => loader.unsubscribe()
}

export function ensureGalleryImagePreviewHigh(image: GalleryImageModel) {
  image.previewLoadPriority.set('high')
}
