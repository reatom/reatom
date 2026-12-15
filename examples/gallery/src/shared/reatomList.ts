import {
  action,
  effect,
  getListPrev,
  reatomLinkedList,
  withConnectHook,
} from '@reatom/core'

/** Preserve rows that remain in a derived sequence, including reordered rows. */
export const reatomList = <T>(read: () => readonly T[], name: string) => {
  const rows = reatomLinkedList((value: T) => ({ value }), name)
  const byValue = new Map<T, ReturnType<typeof rows.create>>()
  const sync = action((next: readonly T[]) => {
    const present = new Set(next)
    for (const [value, row] of byValue) {
      if (present.has(value)) continue
      rows.remove(row)
      byValue.delete(value)
    }
    let previous: ReturnType<typeof rows.create> | null = null
    for (const value of next) {
      let row = byValue.get(value)
      if (!row) {
        row = rows.insertMany([{ value }], previous)[0]!
        byValue.set(value, row)
      } else if (getListPrev(rows, row) !== previous) {
        rows.move(row, previous)
      }
      previous = row
    }
  }, `${name}.sync`)

  return rows.extend(
    withConnectHook(() => {
      const watcher = effect(() => sync(read()), `${name}.watch`)
      return () => watcher.unsubscribe()
    }),
  )
}
