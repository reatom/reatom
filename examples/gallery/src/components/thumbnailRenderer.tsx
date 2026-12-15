import { computed } from '@reatom/core'
import type { JSX } from '@reatom/jsx'

import type { ThumbnailResult } from '../image-engine'
import { resolveImageOrientationStyle } from '../image-engine/orientation'
import { ignoreExifOrientation, type ImageModel } from '../model'
import type { ViewMode } from '../types'

export type ThumbnailRenderer = ReturnType<typeof createThumbnailRenderer>

export function createThumbnailRenderer(mode: ViewMode) {
  // Virtual rows only survive consecutive windows. Keep the decoded node
  // local to this view and let media eviction drop its weak cache key.
  const nodes = new WeakMap<ThumbnailResult, JSX.Element>()
  return (image: ImageModel) =>
    computed((previous?: JSX.Element | null) => {
      const thumbnail = image.display.thumbnail()
      if (!thumbnail) return null
      // An in-place resolution upgrade should also keep the current node.
      const node = previous ?? nodes.get(thumbnail) ?? (
        <img
          ref={(element) => {
            const unsubscribe = image.display.thumbnail.subscribe((preview) => {
              // Reconnecting a cached node must not restart its image request.
              if (preview && element.getAttribute('src') !== preview.url) {
                element.src = preview.url
              }
            })
            return () => {
              unsubscribe()
              // Don't retain the discarded virtual row through parentNode.
              if (!element.isConnected) element.remove()
            }
          }}
          alt={image.source.name}
          loading="lazy"
          decoding={mode === 'grid' ? 'async' : undefined}
          style:image-orientation={
            mode === 'list'
              ? undefined
              : () =>
                  resolveImageOrientationStyle(
                    (mode === 'table' ? image.meta : image.thumbnailMeta).data()
                      ?.exif,
                    ignoreExifOrientation(),
                    image.display.thumbnail()?.orientationBaked ||
                      image.display.isRawPipeline(),
                  )
          }
        />
      )
      nodes.set(thumbnail, node)
      return node
    }, `${mode}Image.${image.id}.thumbnail`)
}
