import { type Computed, computed } from '@reatom/core'

import type { GalleryImageModel } from './contracts'

// Build once per collection. A change to one image invalidates only its small
// group and the aggregates on the path back to the root.
export function reatomImageAggregate<T>(
  readImages: () => readonly GalleryImageModel[],
  name: string,
  readGroup: (group: readonly GalleryImageModel[]) => T,
  combine: (left: T, right: T) => T,
): Computed<T> {
  const root = computed(() => {
    const images = readImages()
    function reatomGroup(start: number, end: number): Computed<T> {
      const label = `${name}.${start}-${end}`
      if (end - start <= 32) {
        const group = images.slice(start, end)
        return computed(() => readGroup(group), label)
      }
      const middle = Math.floor((start + end) / 2)
      const left = reatomGroup(start, middle)
      const right = reatomGroup(middle, end)
      return computed(() => combine(left(), right()), label)
    }
    return reatomGroup(0, images.length)
  }, `${name}.groups`)
  return computed(() => root()(), name)
}
