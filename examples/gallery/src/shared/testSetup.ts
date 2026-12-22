import { filterPanelOpen, settingsPanelOpen } from '../components/panelState'
import {
  currentFolder,
  currentImages,
  folderTree,
  galleryRoute,
  keepLightboxView,
  preloadedFolderTree,
  resetGallerySession,
  showLightboxScrubber,
  viewMode,
  wrapFolderNavigation,
} from '../model'
import { installPreloadedGalleryScope } from '../models/folderRoute'
import type { FolderNode, ImageFile } from '../types'

function cloneImage(img: ImageFile): ImageFile {
  return { ...img }
}

function cloneFolder(folder: FolderNode): FolderNode {
  return {
    ...folder,
    images: folder.images.map(cloneImage),
    children: folder.children.map(cloneFolder),
  }
}

function findFolderByPath(folder: FolderNode, path: string): FolderNode | null {
  if (folder.path === path) return folder

  for (const child of folder.children) {
    const found = findFolderByPath(child, path)
    if (found) return found
  }

  return null
}

export type LoadGalleryStateOptions = {
  tree: FolderNode
  currentFolderNode?: FolderNode
}

export function loadGalleryState(options: LoadGalleryStateOptions): void {
  resetGallerySession()
  const tree = cloneFolder(options.tree)
  const currentFolderNode = options.currentFolderNode
    ? findFolderByPath(tree, options.currentFolderNode.path)
    : undefined
  preloadedFolderTree.set(tree)
  galleryRoute.go({ folder: currentFolderNode?.path || undefined }, true)
  installPreloadedGalleryScope(tree, currentFolderNode?.path)
  galleryRoute.loader()
  currentImages()
  wrapFolderNavigation.setTrue()
  keepLightboxView.setFalse()
  showLightboxScrubber.setTrue()
  viewMode.setGrid()
  filterPanelOpen.set(false)
  settingsPanelOpen.set(false)
}

export function loadEmptyState(): void {
  resetGallerySession()
  preloadedFolderTree.set(null)
  galleryRoute.go({}, true)
  folderTree.set(null)
  currentFolder.set(null)
  currentImages()
  wrapFolderNavigation.setTrue()
  keepLightboxView.setFalse()
  showLightboxScrubber.setTrue()
  viewMode.setGrid()
  filterPanelOpen.set(false)
  settingsPanelOpen.set(false)
}
