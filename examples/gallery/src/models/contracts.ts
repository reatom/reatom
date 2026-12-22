import type { FolderNode } from '../types'

export type { GalleryImageModel } from './image'

export type PreviewLoadPriority = 'off' | 'high' | 'background'

export type FolderScanResult = {
  tree: FolderNode
}
