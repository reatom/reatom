import type { CapturedRecord } from '../records.ts'

export const EMPTY_RECORDS: readonly CapturedRecord[] = Object.freeze([])

/** Both capture models copy the retained array only when a reader asks for it. */
export const createRecordWindow = (limit: number) => {
  const items: CapturedRecord[] = []
  let snapshot: readonly CapturedRecord[] | undefined = EMPTY_RECORDS
  return {
    get size() {
      return items.length
    },
    push(record: CapturedRecord) {
      if (items.length === limit) items.shift()
      items.push(record)
      snapshot = undefined
    },
    read: () => (snapshot ??= Object.freeze(items.slice())),
    clear() {
      items.length = 0
      snapshot = EMPTY_RECORDS
    },
  }
}
