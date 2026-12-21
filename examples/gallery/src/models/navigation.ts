import { computed, reatomBoolean } from '@reatom/core'

import type { FolderNode } from '../types'
import { currentFolder, folderTree } from './folder'

export const folderTreeSidebarVisible = reatomBoolean(
  true,
  'folderTree.sidebarVisible',
)

const findPathToFolder = (
  root: FolderNode,
  target: FolderNode,
): FolderNode[] => {
  if (root.path === target.path) return [root]
  for (const child of root.children) {
    const pathToTarget = findPathToFolder(child, target)
    if (pathToTarget.length > 0) return [root, ...pathToTarget]
  }
  return []
}

export const folderBreadcrumbSegments = computed(() => {
  const root = folderTree()
  const current = currentFolder()
  if (!root) return []
  if (!current) return [root]
  return findPathToFolder(root, current)
}, 'navigation.breadcrumbSegments')

export const folderTreeIsAllSelected = computed(
  () => currentFolder() === null,
  'folderTree.isAllSelected',
)
