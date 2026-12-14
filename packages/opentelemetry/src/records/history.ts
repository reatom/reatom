import { _enqueue, action, reatomObservable, STACK, top } from '@reatom/core'

import { internalName } from '../internalName.ts'
import { observe } from '../observation.ts'
import { reatomReadonlyView } from '../readonlyView.ts'
import type { CapturedRecord } from '../records.ts'
import { createRecordWindow, EMPTY_RECORDS } from './window.ts'

/** Admin sees aggregate history. Isolated readers see their initiating root. */
export const createRecordHistory = (
  name: string,
  limit: number,
  changed: () => void,
) => {
  const aggregate = createRecordWindow(limit)
  let roots = new WeakMap<object, typeof aggregate>()
  const listeners = new Set<() => void>()
  let pending = false
  const publish = () => {
    changed()
    if (pending || !listeners.size) return
    pending = true
    _enqueue(() => {
      pending = false
      for (const listener of listeners) observe(listener)
    }, 'hook')
  }
  const records = reatomObservable<readonly CapturedRecord[]>(
    () => {
      const root = top().root
      const getState =
        STACK.length && root !== STACK[0]!.root
          ? () => roots.get(root)?.read() ?? EMPTY_RECORDS
          : aggregate.read
      return {
        getState,
        subscribe(listener) {
          const update = () => listener(getState())
          listeners.add(update)
          update()
          return () => listeners.delete(update)
        },
      }
    },
    internalName(name, 'records'),
  )
  return {
    records: reatomReadonlyView(
      records,
      internalName(name, 'records', 'readonly'),
    ),
    get size() {
      return aggregate.size
    },
    retain(record: CapturedRecord, root: object) {
      aggregate.push(record)
      let window = roots.get(root)
      if (!window) roots.set(root, (window = createRecordWindow(limit)))
      window.push(record)
      publish()
    },
    clear: action(
      () => {
        aggregate.clear()
        roots.delete(top().root)
        publish()
      },
      internalName(name, 'clearRecords'),
    ),
    dispose() {
      aggregate.clear()
      roots = new WeakMap()
      publish()
    },
  }
}
