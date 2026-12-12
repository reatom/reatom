import { abortVar, effect, isAbort, take, throwAbort, wrap } from '@reatom/core'

import { yieldToBrowser } from '../yieldToBrowser'
import { collectAllGalleryImages, folderModelTree } from './collection'
import type { GalleryImageModel } from './contracts'
import { reatomImageAggregate } from './imageAggregate'

type PreviewDemand = 'busy' | GalleryImageModel | null

export const bindBackgroundPreviewLoader = () => {
  const failed = new WeakSet<GalleryImageModel>()
  const completed = new WeakSet<GalleryImageModel>()
  const loader = effect(async () => {
    // Synchronous dependency binds the entire loop to this folder's lifetime.
    const tree = folderModelTree()
    const images = tree ? collectAllGalleryImages(tree) : []
    const demand = reatomImageAggregate<PreviewDemand>(
      images,
      'gallery.previewDemand',
      (group) => {
        let first: GalleryImageModel | null = null
        for (const image of group) {
          const priority = image.previewLoadPriority()
          if (priority === 'high' && image.thumbnail.pending() > 0)
            return 'busy'
          if (
            !first &&
            priority === 'off' &&
            !completed.has(image) &&
            !failed.has(image) &&
            image.thumbnailLongEdge() === 0
          )
            first = image
        }
        return first
      },
      (left, right) => (right === 'busy' ? right : (left ?? right)),
    )
    // Keep group dependencies connected between jobs, including while yielding.
    abortVar.subscribe(demand.subscribe())
    while (true) {
      abortVar.throwIfAborted()
      await wrap(yieldToBrowser())
      const { candidate } = await wrap(
        take(
          demand,
          (next) =>
            next && next !== 'busy' ? { candidate: next } : throwAbort(),
          'nextPreview',
        ),
      )

      candidate.previewLoadPriority.set('background')
      try {
        // A disconnected foreground subscriber may leave an aborted cached
        // request. Background admission owns a fresh attempt for that image.
        await wrap(candidate.thumbnail.retry())
        completed.add(candidate)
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
