import { atom, type Computed, reatomListView } from '@reatom/core'

const all = {
  offset: atom(0, 'gallery.list.offset'),
  limit: atom(Infinity, 'gallery.list.limit'),
}

// Let reatomListMap reconcile the items of a full view by identity, just as
// it does for the virtual grid. No separate row objects or watcher.
export const reatomList = <T>(items: Computed<readonly T[]>, name: string) =>
  reatomListView(items, all, name)
