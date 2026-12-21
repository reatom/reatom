import {
  abortVar,
  action,
  addCallHook,
  atom,
  effect,
  isAbort,
  peek,
  reatomRoute,
  withAbort,
  withAsync,
  withCache,
  withChangeHook,
  wrap,
} from '@reatom/core'

import { scanDirectoryRecursive } from '../filesystem'
import type { FolderNode } from '../types'
import { includeSubfolders } from './filters'
import {
  authorizedFolderHandle,
  currentFolder,
  folderTree,
  preloadedFolderTree,
} from './folder'
import { resetLightboxOnFolderChange } from './lightbox'
import {
  activeGalleryScope,
  galleryRootGeneration,
  reatomGalleryFolderScope,
  type GalleryFolderScope,
} from './galleryScope'

type FolderRouteData = {
  scope: GalleryFolderScope
  branch?: FolderNode
  root: FileSystemDirectoryHandle | null
  generation: symbol
  key: string
  all: boolean
  path: string
}
export type FolderLocation = { folder?: string; all?: string }

function normalizeLocation(input: FolderLocation): FolderLocation {
  const path = input.folder ?? ''
  // Directory names cannot contain slashes. Never resolve a path outside root.
  const valid = !path
    .split('/')
    .some((part) => part === '.' || part === '..' || part === '')
  return input.all === '1'
    ? { all: '1' }
    : { folder: path && valid ? path : undefined }
}

function shell(handle: FileSystemDirectoryHandle, path: string): FolderNode {
  return {
    name: handle.name,
    path,
    handle,
    images: [],
    children: [],
    imageCount: 0,
    loaded: false,
    childrenLoaded: false,
  }
}

/** Resolve ancestors directly; only list their immediate directory names. */
async function resolveFolder(root: FileSystemDirectoryHandle, path: string) {
  const tree = shell(root, '')
  let selected = tree
  for (const name of path.split('/').filter(Boolean)) {
    const handle = await wrap(selected.handle.getDirectoryHandle(name))
    const childPath = selected.path ? `${selected.path}/${name}` : name
    const iterator = selected.handle.values()
    while (true) {
      const { value: entry, done } = await wrap(iterator.next())
      if (done) break
      if (entry.kind === 'directory') {
        selected.children.push(
          shell(
            entry as FileSystemDirectoryHandle,
            selected.path ? `${selected.path}/${entry.name}` : entry.name,
          ),
        )
      }
    }
    selected.childrenLoaded = true
    let child = selected.children.find((child) => child.path === childPath)
    if (!child) {
      child = shell(handle, childPath)
      selected.children.push(child)
    }
    selected = child
  }
  return { tree, selected }
}

/**
 * Merge directory knowledge, never image files, across independently scoped
 * scans.
 */
function mergeDirectoryMetadata(
  previous: FolderNode,
  incoming: FolderNode,
): FolderNode {
  const children = incoming.children.map((child) => {
    const known = previous.children.find(
      (existing) => existing.path === child.path,
    )
    return known ? mergeDirectoryMetadata(known, child) : child
  })
  if (!incoming.childrenLoaded) {
    const seen = new Set(children.map((child) => child.path))
    children.push(...previous.children.filter((child) => !seen.has(child.path)))
  }
  const ownCount = (node: FolderNode) =>
    Math.max(
      0,
      node.imageCount -
        node.children.reduce((count, child) => count + child.imageCount, 0),
    )
  return {
    ...incoming,
    images: [],
    loaded: incoming.loaded !== false || previous.loaded !== false,
    childrenLoaded: incoming.childrenLoaded || previous.childrenLoaded,
    children,
    imageCount:
      ownCount(incoming.loaded === false ? previous : incoming) +
      children.reduce((count, child) => count + child.imageCount, 0),
  }
}

function replaceBranch(
  tree: FolderNode,
  selectedPath: string,
  branch: FolderNode,
): FolderNode {
  if (tree.path === selectedPath) return mergeDirectoryMetadata(tree, branch)
  const children = tree.children.map((child) =>
    selectedPath === child.path || selectedPath.startsWith(`${child.path}/`)
      ? replaceBranch(child, selectedPath, branch)
      : child,
  )
  return {
    ...tree,
    children,
    imageCount:
      Math.max(
        0,
        tree.imageCount -
          tree.children.reduce((count, child) => count + child.imageCount, 0),
      ) + children.reduce((count, child) => count + child.imageCount, 0),
  }
}

const desiredScope = atom<{ key: string; generation: symbol } | null>(
  null,
  'gallery.desiredScope',
)
function scopeKey(location: FolderLocation, recursive: boolean) {
  return JSON.stringify([
    location.folder ?? '',
    location.all === '1',
    recursive,
  ])
}
function directoryTree(tree: FolderNode): FolderNode {
  return {
    ...tree,
    loaded: tree.loaded !== false,
    childrenLoaded: tree.childrenLoaded ?? tree.loaded !== false,
    images: [],
    children: tree.children.map(directoryTree),
  }
}
function findFolder(tree: FolderNode, path: string): FolderNode | undefined {
  if (tree.path === path) return tree
  const child = tree.children.find(
    (child) => child.path === path || path.startsWith(child.path + '/'),
  )
  return child && findFolder(child, path)
}
// withCache can evict a completed entry when it inserts the pending route.
// Hold just the owners needed by the incoming branch until it becomes active.
const incomingOwners = atom<Set<GalleryFolderScope> | null>(
  null,
  'gallery.incomingOwners',
)

const beginScope = action((key: string, generation: symbol) => {
  const previous = desiredScope()
  desiredScope.set({ key, generation })
  if (previous?.key !== key || previous.generation !== generation)
    resetLightboxOnFolderChange()
}, 'gallery.beginScope')

const activateScope = action(
  (scope: GalleryFolderScope, key = scope.key, branch?: FolderNode) => {
    const desired = desiredScope()
    if (desired?.key !== key || desired.generation !== scope.generation) return
    scope.branch.set(branch ?? null)
    for (const owner of scopeOwners(scope)) owner.activate()
    activeGalleryScope.set(scope)
    incomingOwners.set(null)
  },
  'gallery.activateScope',
)

// The active scan can outlive its cache entry. Prefer it so moving within a
// large tree never deactivates and reactivates thousands of image models.
function* completedScans(generation: symbol) {
  const active = activeGalleryScope()
  const candidates = scopeOwners(active)
  for (const owner of incomingOwners() ?? []) candidates.add(owner)
  for (const scope of cachedScopes(galleryLoader.cacheAtom()))
    candidates.add(scope)
  for (const scope of candidates) {
    if (
      scope.generation !== generation ||
      !scope.recursive ||
      !scope.complete()
    )
      continue
    const tree = scope.source()
    if (!tree) continue
    yield { scope, tree }
  }
}

function findScannedBranch(
  path: string,
  recursive: boolean,
  generation: symbol,
) {
  for (const { scope, tree } of completedScans(generation)) {
    const folder = findFolder(tree, path)
    if (folder)
      return { scope, branch: recursive ? folder : { ...folder, children: [] } }
  }
}

// Join completed descendants through fresh shells. The scanner still lists
// each ancestor, so a deleted directory disappears from the final snapshot.
function seedParent(selected: FolderNode, generation: symbol) {
  const scans = new Map<
    string,
    { tree: FolderNode; scope: GalleryFolderScope }
  >()
  for (const scan of completedScans(generation)) {
    const path = scan.tree.path
    if (
      (!selected.path || path.startsWith(selected.path + '/')) &&
      !scans.has(path)
    )
      scans.set(path, scan)
  }
  if (!scans.size) return
  const children = new Map<string, GalleryFolderScope>()
  function visit(folder: FolderNode): FolderNode[] {
    const scan = scans.get(folder.path)
    if (scan) {
      children.set(folder.path, scan.scope)
      return [scan.tree]
    }
    const branches = folder.children.flatMap(visit)
    if (!branches.length) return []
    return [
      {
        ...shell(folder.handle, folder.path),
        children: branches,
        imageCount: branches.reduce((sum, child) => sum + child.imageCount, 0),
      },
    ]
  }
  const [seed] = visit(selected)
  if (seed) return { seed, children }
}

function scopeOwners(
  scope: GalleryFolderScope | null,
  result = new Set<GalleryFolderScope>(),
) {
  if (scope && !result.has(scope)) {
    result.add(scope)
    for (const child of scope.children.values()) scopeOwners(child, result)
  }
  return result
}

const planNavigation = action(
  (
    root: FileSystemDirectoryHandle,
    path: string,
    recursive: boolean,
    generation: symbol,
  ) => {
    const sidebar = folderTree()
    const known =
      sidebar?.handle === root ? findFolder(sidebar, path) : undefined
    const match = findScannedBranch(path, recursive, generation)
    const reuse =
      !match && known && recursive ? seedParent(known, generation) : undefined
    const owners = scopeOwners(match?.scope ?? null)
    for (const child of reuse?.children.values() ?? [])
      scopeOwners(child, owners)
    incomingOwners.set(owners)
    return { known, match, reuse, owners }
  },
  'gallery.planNavigation',
)

/**
 * Route cache owns completed scopes; the active scope pins a pending/evicted
 * one.
 */
export const galleryRoute = reatomRoute({
  search: {
    decode: (input: FolderLocation): FolderLocation => normalizeLocation(input),
    encode: (location: FolderLocation): FolderLocation =>
      normalizeLocation(location),
  },
  async loader(location): Promise<FolderRouteData | null> {
    const root = authorizedFolderHandle()
    const generation = galleryRootGeneration()
    const recursive = location.all === '1' || includeSubfolders()
    const preloaded = root ? null : preloadedFolderTree()
    const key = scopeKey(location, recursive)
    beginScope(key, generation)
    const path = location.folder ?? ''
    const plan = root
      ? planNavigation(root, path, recursive, generation)
      : undefined
    let ownedScope: GalleryFolderScope | undefined
    let completed = false
    try {
      // Key discovery runs even on cache hits. Delay filesystem work until the
      // cache has had a chance to cancel this speculative execution.
      await wrap(Promise.resolve())
      if (plan?.match) {
        completed = true
        return {
          ...plan.match,
          root,
          generation,
          key,
          path,
          all: location.all === '1',
        }
      }
      if (!root && !preloaded) {
        activeGalleryScope.set(null)
        currentFolder.set(null)
        return null
      }
      let selected = plan?.known
      if (!selected) {
        const resolved = root
          ? await wrap(resolveFolder(root, path))
          : {
              tree: preloaded!,
              selected: findFolder(preloaded!, path) ?? preloaded!,
            }
        selected = resolved.selected
        const sidebar = peek(folderTree)
        const incoming = directoryTree(resolved.tree)
        folderTree.set(
          sidebar?.handle === incoming.handle
            ? mergeDirectoryMetadata(sidebar, incoming)
            : incoming,
        )
      }
      const reuse = plan?.reuse
      const active = peek(activeGalleryScope)
      const scope =
        !root && active?.key === key && active.generation === generation
          ? active
          : reatomGalleryFolderScope(
              key,
              recursive,
              generation,
              reuse?.children,
            )
      ownedScope = scope
      activateScope(scope)
      const signal = abortVar.require().signal
      const publish = action(({ tree }: { tree: FolderNode }) => {
        if (signal.aborted || activeGalleryScope() !== scope) return
        scope.source.set(recursive ? tree : { ...tree, children: [] })
        const next = replaceBranch(folderTree()!, path, directoryTree(tree))
        folderTree.set(next)
        const selectedBranch = findFolder(next, path) ?? next
        currentFolder.set(location.all === '1' ? null : selectedBranch)
        return selectedBranch
      }, 'galleryRoute.publish')
      if (root) {
        const result = await wrap(
          scanDirectoryRecursive(selected.handle, {
            path,
            rootName: root.name,
            recursive,
            onBatch: publish,
            seed: reuse?.seed,
          }),
        )
        const published = publish(result)
        if (published) reconcileScannedChildren(published, reuse?.children)
        scope.complete.set(true)
      } else publish({ tree: selected })
      completed = true
      return {
        scope,
        root,
        generation,
        key,
        path,
        all: location.all === '1',
      }
    } catch (error) {
      if (
        !isAbort(error) &&
        error instanceof DOMException &&
        error.name === 'NotFoundError'
      ) {
        galleryRoute.go({}, true)
        return null
      }
      throw error
    } finally {
      if (!completed && plan && peek(incomingOwners) === plan.owners)
        incomingOwners.set(null)
      if (!completed && ownedScope) {
        if (peek(activeGalleryScope) === ownedScope)
          activeGalleryScope.set(null)
        ownedScope.dispose()
      }
    }
  },
})
export const galleryLoader = galleryRoute.loader.extend(withCache())
function cachedScopes(
  cache: ReturnType<typeof galleryLoader.cacheAtom> | undefined,
) {
  const scopes = new Set<GalleryFolderScope>()
  for (const record of cache?.values() ?? []) {
    if (record.value) scopeOwners(record.value.scope, scopes)
  }
  return scopes
}
function releaseOwners(previous: Iterable<GalleryFolderScope>) {
  const active = scopeOwners(activeGalleryScope())
  const cached = cachedScopes(galleryLoader.cacheAtom())
  const incoming = incomingOwners()
  for (const owner of previous) {
    if (active.has(owner) || incoming?.has(owner)) continue
    if (cached.has(owner)) owner.deactivate()
    else owner.dispose()
  }
}

function reconcileScannedChildren(
  tree: FolderNode,
  children?: Map<string, GalleryFolderScope>,
) {
  const removed = new Set<GalleryFolderScope>()
  if (children)
    for (const [path, owner] of children) {
      if (findFolder(tree, path)) continue
      children.delete(path)
      scopeOwners(owner, removed)
    }
  for (const [key, record] of galleryLoader.cacheAtom()) {
    const path = record.value?.path
    if (!path || (tree.path && !path.startsWith(tree.path + '/'))) continue
    if (!findFolder(tree, path)) {
      clearTimeout(record.clearTimeoutId)
      galleryLoader.cacheAtom.delete(key)
    }
  }
  releaseOwners(removed)
}

galleryLoader.cacheAtom.extend(
  withChangeHook((_, previous) => releaseOwners(cachedScopes(previous))),
)
incomingOwners.extend(
  withChangeHook((_, previous) => {
    if (previous) releaseOwners(previous)
  }),
)
activeGalleryScope.extend(
  withChangeHook((_, previous) => releaseOwners(scopeOwners(previous ?? null))),
)
addCallHook(galleryLoader.onFulfill, ({ payload }) => {
  if (!payload && !authorizedFolderHandle() && !preloadedFolderTree()) {
    for (const record of galleryLoader.cacheAtom().values())
      clearTimeout(record.clearTimeoutId)
    galleryLoader.cacheAtom.clear()
    return
  }
  if (
    !payload ||
    payload.key !== desiredScope()?.key ||
    payload.generation !== galleryRootGeneration() ||
    payload.root !== authorizedFolderHandle()
  )
    return
  activateScope(payload.scope, payload.key, payload.branch)
  const tree = folderTree()
  currentFolder.set(
    payload.all ? null : tree ? (findFolder(tree, payload.path) ?? null) : null,
  )
})
export const resetGallerySession = action(() => {
  // Directory discovery belongs to the whole root, across route changes.
  discoverFolderChildren.abort()
  desiredScope.set(null)
  incomingOwners.set(null)
  resetLightboxOnFolderChange()
  const previous = activeGalleryScope()
  activeGalleryScope.set(null)
  previous?.deactivate()
  galleryRootGeneration.set(Symbol('gallery root'))
  for (const record of galleryLoader.cacheAtom().values())
    clearTimeout(record.clearTimeoutId)
  galleryLoader.cacheAtom.clear()
}, 'gallery.resetSession')

/**
 * Explicit adapter for synchronous preloaded demos and isolated component
 * tests.
 */
export const installPreloadedGalleryScope = action(
  (tree: FolderNode, selectedPath = '') => {
    const recursive = includeSubfolders()
    const generation = galleryRootGeneration()
    const key = scopeKey({ folder: selectedPath || undefined }, recursive)
    beginScope(key, generation)
    const scope = reatomGalleryFolderScope(key, recursive, generation)
    const selected = findFolder(tree, selectedPath) ?? tree
    scope.source.set(recursive ? selected : { ...selected, children: [] })
    folderTree.set(directoryTree(tree))
    currentFolder.set(findFolder(folderTree()!, selectedPath) ?? folderTree())
    activateScope(scope)
  },
  'gallery.installPreloadedScope',
)

export const selectFolder = action(
  (folder: Pick<FolderNode, 'path'> | null) => {
    galleryRoute.go(
      folder ? { folder: folder.path || undefined } : { all: '1' },
    )
  },
  'gallery.selectFolder',
)

export const bindGalleryRoute = () => {
  const binding = effect(() => galleryRoute.loader.data(), 'gallery.bindRoute')
  return () => binding.unsubscribe()
}

/** Expanding a shell lists directories only, without creating any image models. */
export const discoverFolderChildren = action(async (node: FolderNode) => {
  const root = authorizedFolderHandle()
  if (!root || node.childrenLoaded) return
  const children: FolderNode[] = []
  const iterator = node.handle.values()
  while (true) {
    const { value: entry, done } = await wrap(iterator.next())
    if (done) break
    if (entry.kind === 'directory') {
      children.push(
        shell(
          entry as FileSystemDirectoryHandle,
          node.path ? `${node.path}/${entry.name}` : entry.name,
        ),
      )
    }
  }
  if (authorizedFolderHandle() !== root) return
  function update(tree: FolderNode): FolderNode {
    if (tree.path === node.path) {
      // Navigation can replace a shell while its listing is in flight.
      // Keep any completed scan and preserve known descendants by path.
      if (tree.childrenLoaded) return tree
      const known = new Map(tree.children.map((child) => [child.path, child]))
      return {
        ...tree,
        children: children.map((child) => known.get(child.path) ?? child),
        childrenLoaded: true,
      }
    }
    const nextChildren = tree.children.map((child) =>
      node.path === child.path || node.path.startsWith(child.path + '/')
        ? update(child)
        : child,
    )
    return nextChildren.every((child, index) => child === tree.children[index])
      ? tree
      : { ...tree, children: nextChildren }
  }
  const tree = folderTree()
  if (tree) folderTree.set(update(tree))
}, 'gallery.discoverFolderChildren').extend(withAsync(), withAbort('manual'))
