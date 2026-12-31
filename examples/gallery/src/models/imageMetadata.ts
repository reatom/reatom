import {
  abortVar,
  atom,
  computed,
  throwAbort,
  withAsyncData,
  wrap,
} from '@reatom/core'

import { parseImagePreviewMeta } from '../image-engine'
import { readCaptureTime } from '../image-engine/captureTime'
import type { ImageFile } from '../types'
import { acquireThumbnailSlot } from './thumbnailConcurrency'

// A sort asks for many scalar keys in the same turn. Share a query per small
// batch, without opening files excluded by a filename or type filter.
export function reatomImageMetadata(name: string) {
  const active = atom(true, `${name}.metadata.active`)
  const pending = new Set<AbortController>()

  function reatomReader<T>(
    key: string,
    read: (
      file: File,
      source: ImageFile,
      signal: AbortSignal,
    ) => T | Promise<T>,
  ) {
    let batch: ReturnType<typeof reatomBatch> | undefined

    function reatomBatch(first: ImageFile) {
      const files: ImageFile[] = []
      // Keys are immutable for this scan. Only interrupted batches restart.
      type Values = Array<T | null | undefined>
      let completed: Values | undefined
      const query = computed(async (): Promise<Values> => {
        if (completed) return completed
        if (!active()) throwAbort('inactive folder')
        const controller = abortVar.require()
        const { signal } = controller
        pending.add(controller)
        const values: Values = []
        let timer: ReturnType<typeof setTimeout> | undefined

        // Fast batches publish once. A slow file must not hide ready neighbors.
        function publish() {
          timer = undefined
          if (!signal.aborted) query.data.set(values.slice())
        }

        async function readKey(source: ImageFile, index: number) {
          const slot = await wrap(acquireThumbnailSlot(signal, 'background'))
          slot.start()
          try {
            const file = await wrap(source.fileHandle.getFile())
            const value = read(file, source, signal)
            values[index] = value instanceof Promise ? await wrap(value) : value
          } catch (error) {
            if (signal.aborted) throw error
            values[index] = null
          } finally {
            slot.release()
          }
          if (!signal.aborted) timer ??= setTimeout(wrap(publish), 16)
        }

        try {
          // Collect synchronous reads before starting any file IO.
          await wrap(Promise.resolve())
          if (batch?.files === files) batch = undefined
          await wrap(Promise.all(files.map(readKey)))
          if (signal.aborted) throwAbort()
          return (completed = values)
        } finally {
          clearTimeout(timer)
          pending.delete(controller)
        }
      }, `${name}.metadata.${key}#${first.relativePath}`).extend(
        withAsyncData(),
      )
      return { files, query }
    }

    return (source: ImageFile) => {
      const { files, query } = (batch ??= reatomBatch(source))
      const index = files.push(source) - 1
      if (files.length === 32) batch = undefined
      return () => query.data()?.[index]
    }
  }

  return {
    info: reatomReader('info', ({ name, size, type, lastModified }) => ({
      name,
      size,
      type,
      lastModified,
    })),
    taken: reatomReader('taken', async (file, _source, signal) => {
      try {
        return await readCaptureTime(file, signal)
      } catch (error) {
        if (signal.aborted) throw error
        return file.lastModified
      }
    }),
    area: reatomReader('area', async (file, source, signal) => {
      const meta = await parseImagePreviewMeta(file, {
        filename: source.name,
        signal,
      })
      return meta ? meta.width * meta.height : 0
    }),
    active,
    deactivate() {
      active.set(false)
      for (const controller of pending) controller.abort('inactive folder')
      pending.clear()
    },
  }
}
