import { revokeThumbnail } from '../image-engine'
import { rgbaBytes } from '../image-engine/decodePolicy'
import type { CachedThumbnail } from '../reatomImage'
import type { ImageFile } from '../types'
import { thumbnailCacheLimits } from './preferences'

// Only off-screen previews live here. The renderer may still hold their decoded
// <img> nodes, so budget for pixels rather than just the compressed blob.
export function createThumbnailCache(
  budget = thumbnailCacheLimits.default * 1024 ** 2,
) {
  const entries = new Map<ImageFile, CachedThumbnail>()
  let bytes = 0

  function cost({ artifact }: CachedThumbnail) {
    return rgbaBytes(artifact.width, artifact.height)
  }

  function take(file: ImageFile) {
    const entry = entries.get(file)
    if (entry) {
      entries.delete(file)
      bytes -= cost(entry)
    }
    return entry
  }

  function trim() {
    for (const key of entries.keys()) {
      if (bytes <= budget) break
      revokeThumbnail(take(key)!.artifact)
    }
  }

  return {
    take,
    setBudget(bytes: number) {
      budget = bytes
      trim()
    },
    store(file: ImageFile, entry: CachedThumbnail) {
      const previous = take(file)
      if (previous && previous.artifact !== entry.artifact) {
        revokeThumbnail(previous.artifact)
      }
      entries.set(file, entry)
      bytes += cost(entry)
      trim()
    },
    clear() {
      for (const entry of entries.values()) revokeThumbnail(entry.artifact)
      entries.clear()
      bytes = 0
    },
  }
}
