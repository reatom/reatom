import { abortVar, rAF, take, throwAbort, wrap } from '@reatom/core'

import type { FolderScanResult } from './models/contracts'
import type { FolderNode, ImageFile } from './types'
import { IMAGE_EXTENSIONS } from './types'

const DIRECTORY_SCAN_BUDGET_MS = 16
const DIRECTORY_SCAN_BATCH_IMAGES = 64

export function isFileSystemAccessSupported(): boolean {
  return 'showDirectoryPicker' in globalThis
}

declare function showDirectoryPicker(options?: {
  mode?: string
}): Promise<FileSystemDirectoryHandle>

export async function pickDirectory(): Promise<FileSystemDirectoryHandle> {
  return await wrap(showDirectoryPicker({ mode: 'read' }))
}

const folderNames = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
})
/** The file system lists directories in no particular order. */
export const compareFolders = (
  left: { name: string },
  right: { name: string },
) => folderNames.compare(left.name, right.name)

function getFileExtension(filename: string): string {
  const dotIndex = filename.lastIndexOf('.')
  if (dotIndex === -1) return ''
  return filename.slice(dotIndex).toLowerCase()
}

function isFileHandle(entry: FileSystemHandle): entry is FileSystemFileHandle {
  return entry.kind === 'file'
}

function isDirectoryHandle(
  entry: FileSystemHandle,
): entry is FileSystemDirectoryHandle {
  return entry.kind === 'directory'
}

export type ScanDirectoryOptions = {
  onBatch?: (result: FolderScanResult) => void
  path?: string
  rootName?: string
  recursive?: boolean
  /** Completed descendants connected by unscanned directory shells. */
  seed?: FolderNode
}

export async function scanDirectoryRecursive(
  rootHandle: FileSystemDirectoryHandle,
  options?: ScanDirectoryOptions,
): Promise<FolderScanResult> {
  let batchImages = 0
  let firstImagePublished = false
  let batchStarted = performance.now()
  const dirtyFolders = new Set<FolderNode>()
  const snapshots = new WeakMap<FolderNode, FolderNode>()

  function createFolder(
    handle: FileSystemDirectoryHandle,
    path: string,
  ): FolderNode {
    const folder: FolderNode = {
      name: handle.name,
      path,
      handle,
      images: [],
      children: [],
      imageCount: 0,
      loaded: false,
      childrenLoaded: false,
    }
    dirtyFolders.add(folder)
    return folder
  }

  // Published arrays must stay immutable; unchanged branches keep their models.
  function snapshot(folder: FolderNode): FolderNode {
    const previous = snapshots.get(folder)
    if (!dirtyFolders.delete(folder)) return previous ?? folder
    const next = {
      ...folder,
      // Files are append-only. A descendant can change the count on its own.
      images:
        previous?.images.length === folder.images.length
          ? previous.images
          : [...folder.images],
      children: folder.children.map(snapshot),
    }
    snapshots.set(folder, next)
    return next
  }

  // Copy only the shells the scanner will mutate. Completed branches keep
  // their snapshot identity, including in the first batch.
  function prepare(folder: FolderNode): FolderNode {
    if (folder.loaded) return folder
    const draft = createFolder(folder.handle, folder.path)
    draft.children = folder.children.map(prepare)
    draft.imageCount = folder.imageCount
    return draft
  }

  const root = options?.seed
    ? prepare(options.seed)
    : createFolder(rootHandle, options?.path ?? '')
  if (options?.seed) {
    options.onBatch?.({ tree: options.seed })
    firstImagePublished = root.imageCount > 0
  }

  async function walkTree(
    folderNode: FolderNode,
    ancestors: FolderNode[],
  ): Promise<void> {
    if (folderNode.loaded) return
    folderNode.loaded = true
    const currentPath = folderNode.path
    const branch = [...ancestors, folderNode]
    for (const folder of branch) dirtyFolders.add(folder)
    const subdirectoryHandles: FileSystemDirectoryHandle[] = []

    const iterator = folderNode.handle.values()
    while (true) {
      if (abortVar.require().signal.aborted) throwAbort()
      const { value: entry, done } = await wrap(iterator.next())
      if (done) break
      if (isFileHandle(entry)) {
        const extension = getFileExtension(entry.name)
        if (IMAGE_EXTENSIONS.includes(extension)) {
          const image: ImageFile = {
            id: `${currentPath}/${entry.name}#${folderNode.images.length}`,
            name: entry.name,
            path: currentPath,
            relativePath: currentPath
              ? `${currentPath}/${entry.name}`
              : entry.name,
            rootName: options?.rootName ?? rootHandle.name,
            fileHandle: entry,
          }
          folderNode.images.push(image)
          batchImages++
          for (const folder of branch) {
            folder.imageCount++
            dirtyFolders.add(folder)
          }
        }
      } else if (isDirectoryHandle(entry)) {
        subdirectoryHandles.push(entry)
      }

      if (
        (!firstImagePublished && root.imageCount > 0) ||
        batchImages >= DIRECTORY_SCAN_BATCH_IMAGES ||
        performance.now() - batchStarted >= DIRECTORY_SCAN_BUDGET_MS
      ) {
        options?.onBatch?.({ tree: snapshot(root) })
        firstImagePublished = root.imageCount > 0
        batchImages = 0
        // Start the first preview immediately and bound downstream model/DOM work
        // even when directory iteration itself is cheap. A single rAF resumes
        // in a pre-paint microtask; the second leaves a frame for layout/paint
        // and concurrent thumbnail work before the next scanning burst.
        await wrap(take(rAF, 'renderBatch'))
        const frame = await wrap(take(rAF, 'resumeScan'))
        batchStarted = frame.timestamp
      }
    }

    const seeded = new Map(
      folderNode.children.map((child) => [child.path, child]),
    )
    folderNode.children = []
    // The grid shows folders in scan order, so later batches only append.
    subdirectoryHandles.sort(compareFolders)
    for (const subDirHandle of subdirectoryHandles) {
      const childPath = currentPath
        ? `${currentPath}/${subDirHandle.name}`
        : subDirHandle.name
      const known = seeded.get(childPath)
      folderNode.children.push(known ?? createFolder(subDirHandle, childPath))
      seeded.delete(childPath)
    }
    for (const missing of seeded.values()) {
      for (const folder of branch) folder.imageCount -= missing.imageCount
    }
    folderNode.childrenLoaded = true
    for (const folder of branch) dirtyFolders.add(folder)
    if (options?.recursive !== false) {
      for (const childNode of folderNode.children)
        await wrap(walkTree(childNode, branch))
    }
  }

  await wrap(walkTree(root, []))

  return { tree: snapshot(root) }
}
