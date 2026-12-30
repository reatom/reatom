import {
  action,
  type BooleanAtom,
  type Computed,
  computed,
  peek,
  reatomBoolean,
  withComputed,
  withMemo,
} from '@reatom/core'

import { formatImageCount } from '../imageFormat'
import type { FolderNode } from '../types'
import { compareFolders, currentFolder, folderTree } from './folder'
import { discoverFolderChildren, selectFolder } from './folderRoute'
import { galleryRootGeneration } from './galleryScope'

const selectedPath = computed(
  () => currentFolder()?.path,
  'folderTree.selectedPath',
)
const rootPath = computed(() => folderTree()?.path, 'folderTree.rootPath')

export type FolderRow = {
  path: string
  name: Computed<string>
  label: Computed<string>
  count: Computed<string | number>
  expanded: BooleanAtom
  isSelected: Computed<boolean>
  hasChildren: Computed<boolean>
  children: Computed<FolderRow[]>
  select: () => void
  toggle: () => void
}

function reatomFolderRow(
  read: () => FolderNode | null | undefined,
  depth: number,
): FolderRow {
  const initial = peek(read)!
  const { path } = initial
  const id = `folderTree.${path}`
  // A row may still be connected while its parent removes it.
  const node = computed(
    (previous?: FolderNode) => read() ?? previous ?? initial,
    `${id}.node`,
  )
  const expanded = reatomBoolean(
    depth === 0 ||
      (depth === 1 &&
        (initial.loaded !== false || initial.children.length > 0)),
    `${id}.expanded`,
  ).extend(
    // The route can finish restoring after the sidebar rows already exist.
    // Track the path alone so scan updates don't undo a manual collapse.
    withComputed((previous) => {
      const selected = selectedPath()
      return (
        (selected?.startsWith(path ? path + '/' : '') && selected !== path) ||
        previous
      )
    }),
  )
  const childNodes = computed(() => node().children, `${id}.childNodes`)
  const byPath = computed(
    () => new Map(childNodes().map((child) => [child.path, child])),
    `${id}.byPath`,
  )
  // Counts change on every scan batch. Only structural edits need a new list.
  const paths = computed(
    () => Array.from(byPath().keys()),
    `${id}.paths`,
  ).extend(withMemo())
  const children = computed((previous: FolderRow[] = []) => {
    const rows = new Map(previous.map((row) => [row.path, row]))
    const nodes = peek(byPath)
    return paths()
      .map(
        (key) =>
          rows.get(key) ?? reatomFolderRow(() => byPath().get(key), depth + 1),
      )
      .sort((a, b) => compareFolders(nodes.get(a.path)!, nodes.get(b.path)!))
  }, `${id}.children`)

  const name = computed(() => node().name, `${id}.name`)
  const count = computed(
    () => (node().loaded === false ? '…' : node().imageCount),
    `${id}.count`,
  )
  return {
    path,
    name,
    count,
    children,
    expanded,
    label: computed(() => {
      const value = count()
      return `${name()}, ${typeof value === 'number' ? formatImageCount(value) : 'not loaded'}`
    }, `${id}.label`),
    isSelected: computed(() => selectedPath() === path, `${id}.isSelected`),
    hasChildren: computed(
      () => childNodes().length > 0 || node().childrenLoaded === false,
      `${id}.hasChildren`,
    ),
    select: action(() => selectFolder(node()), `${id}.select`),
    toggle: action(() => {
      expanded.toggle()
      if (expanded()) discoverFolderChildren(node())
    }, `${id}.toggle`),
  }
}

export const folderTreeRoot = computed(() => {
  galleryRootGeneration()
  return rootPath() === undefined ? null : reatomFolderRow(folderTree, 0)
}, 'folderTree.root')
