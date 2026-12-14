import { _enqueue, action, reatomObservable } from '@reatom/core'

import type { TelemetrySink } from '../kernel/reatomTelemetry.ts'
import { observe } from '../observation.ts'
import { reatomReadonlyView } from '../readonlyView.ts'
import type { CapturedRecord } from '../records.ts'
import { createRecordWindow } from './window.ts'
export const reatomRecordSink = (limit = 1000, name = 'otel.records') => {
  if (!Number.isSafeInteger(limit) || limit < 1)
    throw new RangeError('record limit')
  const history = createRecordWindow(limit)
  const listeners = new Set<(records: readonly CapturedRecord[]) => void>()
  let disposed = false
  const getState = history.read
  let queued = false
  const publish = () => {
    if (queued || !listeners.size) return
    queued = true
    _enqueue(() => {
      queued = false
      const current = getState()
      for (const listener of listeners) observe(() => listener(current))
    }, 'hook')
  }
  const records = reatomObservable(
    {
      getState,
      subscribe(listener) {
        if (disposed) return
        listeners.add(listener)
        listener(getState())
        return () => listeners.delete(listener)
      },
    },
    name,
  )
  const clear = action(() => {
    history.clear()
    publish()
  }, `${name}.clear`)
  const sink: TelemetrySink = {
    reserve() {
      if (disposed) return
      let released = false
      return {
        commit(record) {
          if (released || disposed) return
          released = true
          history.push(record)
          publish()
        },
        release() {
          released = true
        },
      }
    },
    dispose() {
      if (disposed) return
      disposed = true
      clear()
      const current = getState()
      for (const listener of listeners) observe(() => listener(current))
      listeners.clear()
    },
  }
  return reatomReadonlyView(records, `${name}.readonly`).extend(() => ({
    sink,
    clear,
  }))
}
