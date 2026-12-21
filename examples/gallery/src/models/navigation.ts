import { computed, isDeepEqual, reatomBoolean, withMemo } from '@reatom/core'

import { currentFolder, folderTree } from './folder'

export const folderTreeSidebarVisible = reatomBoolean(
  true,
  'folderTree.sidebarVisible',
)

export const hasOpenFolder = computed(
  () => folderTree() !== null,
  'navigation.hasOpenFolder',
)

export const folderBreadcrumbSegments = computed(() => {
  const root = folderTree()
  if (!root) return []
  let folder = root
  const segments = [{ name: folder.name, path: folder.path }]
  const target = currentFolder()?.path
  while (target && folder.path !== target) {
    const child = folder.children.find(
      ({ path }) => path === target || target.startsWith(path + '/'),
    )
    if (!child) return []
    segments.push({ name: child.name, path: child.path })
    folder = child
  }
  return segments
}, 'navigation.breadcrumbSegments').extend(withMemo(isDeepEqual))

export const folderTreeIsAllSelected = computed(
  () => currentFolder() === null,
  'folderTree.isAllSelected',
)
