import { action, atom, withIndexedDb } from '@reatom/core'

import type { FolderNode } from '../types'

const names = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
})

export function compareFolders(a: FolderNode, b: FolderNode) {
  return names.compare(a.name, b.name)
}

// A persisted handle is not usable until the permission workflow authorizes it.
export const authorizedFolderHandle = atom<FileSystemDirectoryHandle | null>(
  null,
  'authorizedFolderHandle',
)

export const folderTree = atom<FolderNode | null>(null, 'folderTree')
export const preloadedFolderTree = atom<FolderNode | null>(
  null,
  'preloadedFolderTree',
)
export const currentFolder = atom<FolderNode | null>(null, 'currentFolder')

declare global {
  /** Desktop only: a stored handle there is plain data without methods. */
  var reviveDirectoryHandle:
    | undefined
    | ((handle: FileSystemDirectoryHandle) => FileSystemDirectoryHandle)
}

const selectedFolderHandlePersistKey = 'gallery.selectedFolderHandle'

export const selectedFolderHandle = atom<FileSystemDirectoryHandle | null>(
  null,
  'selectedFolderHandle',
).extend(
  withIndexedDb({
    key: selectedFolderHandlePersistKey,
    fromSnapshot: (handle: FileSystemDirectoryHandle | null) =>
      handle && (globalThis.reviveDirectoryHandle?.(handle) ?? handle),
  }),
)

export async function hasPersistedSelectedFolderHandle(): Promise<boolean> {
  try {
    const { createStore, get } = await import('idb-keyval')
    const store = createStore('reatom_default', 'atoms')
    const rec: unknown = await get(selectedFolderHandlePersistKey, store)
    if (rec === null || rec === undefined || typeof rec !== 'object') {
      return false
    }
    if (!('data' in rec)) return false
    return rec.data != null
  } catch {
    return false
  }
}

export const resetFolderState = action(() => {
  folderTree.set(null)
  currentFolder.set(null)
  preloadedFolderTree.set(null)
  authorizedFolderHandle.set(null)
  selectedFolderHandle.set(null)
}, 'folder.resetState')

export const publishFolderScan = action((result: { tree: FolderNode }) => {
  preloadedFolderTree.set(result.tree)
  if (folderTree() === null) {
    currentFolder.set(result.tree)
  } else {
    const selected = currentFolder()
    if (selected) {
      const next = selected.path
        .split('/')
        .filter(Boolean)
        .reduce<FolderNode | undefined>(
          (folder, name) =>
            folder?.children.find((child) => child.name === name),
          result.tree,
        )
      currentFolder.set(next ?? result.tree)
    }
  }
  folderTree.set(result.tree)
}, 'folder.publishScan')
