import {
  clearStack,
  context,
  isAbort,
  isConnected,
  urlAtom,
  wrap,
} from '@reatom/core'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { createMockDirHandle } from '../__fixtures__/fixtureLoader'
import { mockFolderTree } from '../__fixtures__/mockData'
import * as imageEngine from '../image-engine'
import { loadGalleryState } from '../shared/testSetup'
import {
  clearSelection,
  currentImages,
  selectedCount,
  selectImage,
  visibleImages,
} from './collection'
import { includeSubfolders, searchQuery, sortField } from './filters'
import { currentFolder, folderTree, selectedFolderHandle } from './folder'
import {
  openFolder,
  pendingFolderRestore,
  resetOpenedFolder,
  restoreSelectedFolder,
} from './folderOpen'
import {
  bindGalleryRoute,
  discoverFolderChildren,
  galleryLoader,
  galleryRoute,
} from './folderRoute'
import { folderTreeRoot } from './folderTree'
import { activeGalleryScope, galleryView } from './galleryScope'
import * as imageModels from './image'
import { bindBackgroundPreviewLoader } from './previewLoad'
import { listPreviewWidth, viewMode } from './view'

function directory(name: string, entries: FileSystemHandle[] = []) {
  return Object.assign(createMockDirHandle(name), {
    values: vi.fn(async function* () {
      yield* entries
    }),
    getDirectoryHandle: vi.fn(async (name: string) => {
      const entry = entries.find(
        (entry) => entry.kind === 'directory' && entry.name === name,
      )
      if (!entry) throw new DOMException('Directory removed', 'NotFoundError')
      return entry as FileSystemDirectoryHandle
    }),
  })
}
function image(name: string) {
  return {
    name,
    kind: 'file',
    getFile: vi.fn(),
  } as unknown as FileSystemFileHandle
}

const frameTimers = new Set<ReturnType<typeof setTimeout>>()
beforeEach(() => {
  clearStack()
  vi.stubGlobal('showDirectoryPicker', vi.fn())
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const timer = setTimeout(() => {
      frameTimers.delete(timer)
      callback(performance.now())
    }, 0)
    frameTimers.add(timer)
    return timer
  })
  vi.stubGlobal('cancelAnimationFrame', clearTimeout)
})
afterEach(() => {
  frameTimers.forEach(clearTimeout)
  frameTimers.clear()
  vi.unstubAllGlobals()
})

function location(search = '') {
  urlAtom.syncFromSource(new URL(`https://example.test/host/gallery/${search}`))
}

test('USB scans skip AppleDouble files and macOS system folders', () =>
  context.start(async () => {
    const system = ['.fseventsd', '.Spotlight-V100', '.Trashes'].map((name) =>
      directory(name, [image('removed.jpg')]),
    )
    const album = directory('Dan', [image('._photo.JPG'), image('photo.JPG')])
    const root = directory('USB', [...system, album, directory('.personal')])
    location('?folder=Dan')
    selectedFolderHandle.set(root)
    await wrap(restoreSelectedFolder())

    expect(folderTree()?.children.map((child) => child.name)).toEqual([
      'Dan',
      '.personal',
    ])
    expect(currentFolder()?.imageCount).toBe(1)
    expect(currentImages().map((item) => item.source.name)).toEqual([
      'photo.JPG',
    ])

    galleryRoute.go({ all: '1' })
    await wrap(galleryRoute.loader())
    for (const folder of system) expect(folder.values).not.toHaveBeenCalled()
    expect(folderTree()?.imageCount).toBe(1)
    resetOpenedFolder()
  }))

test('restore resolves an escaped deep link without scanning sibling images', () =>
  context.start(async () => {
    const target = directory('旅行 #100%', [image('target.jpg')])
    const album = directory('Albums 2026', [image('ancestor.jpg'), target])
    const unrelated = directory('Unrelated', [image('unrelated.jpg')])
    const root = directory('Root', [image('root.jpg'), album, unrelated])
    const path = 'Albums 2026/旅行 #100%'
    location(`?folder=${encodeURIComponent(path)}`)
    selectedFolderHandle.set(root)
    await wrap(restoreSelectedFolder())

    expect(currentFolder()?.path).toBe(path)
    expect(currentImages().map((image) => image.source.relativePath)).toEqual([
      `${path}/target.jpg`,
    ])
    expect(urlAtom().pathname).toBe('/host/gallery/')
    expect(urlAtom().searchParams.get('folder')).toBe(path)
    expect(root.getDirectoryHandle).toHaveBeenCalledWith('Albums 2026')
    expect(album.getDirectoryHandle).toHaveBeenCalledWith('旅行 #100%')
    expect(unrelated.values).not.toHaveBeenCalled()
    expect(folderTree()?.images).toEqual([])
    expect(
      folderTree()?.children.find((child) => child.name === 'Unrelated')
        ?.loaded,
    ).toBe(false)
    resetOpenedFolder()
  }))

test('restoring a nested folder reveals its selected row without scanning siblings', () =>
  context.start(async () => {
    const target = directory('20260511', [image('street.jpg')])
    const photos = directory('digital photo', [target])
    const sibling = directory('digital', [directory('other')])
    const root = directory('Root', [directory('yadisk', [sibling, photos])])
    location('?folder=yadisk%2Fdigital+photo%2F20260511')
    selectedFolderHandle.set(root)
    await wrap(restoreSelectedFolder())

    const disk = folderTreeRoot()!.children()[0]!
    const [other, parent] = disk.children()
    expect(disk.expanded()).toBe(true)
    expect(parent!.expanded()).toBe(true)
    expect(parent!.children()[0]!.isSelected()).toBe(true)
    expect(other!.expanded()).toBe(false)
    expect(sibling.values).not.toHaveBeenCalled()
    parent!.toggle()
    expect(parent!.expanded()).toBe(false)
    resetOpenedFolder()
  }))

test('shallow root stays separate and recursive root reuses the All folders scan', () =>
  context.start(async () => {
    const child = directory('child', [image('child.jpg')])
    const root = directory('Root', [image('root.jpg'), child])
    location()
    includeSubfolders.setFalse()
    const unbind = bindGalleryRoute()
    await wrap(openFolder(root))
    expect(currentImages().map((image) => image.source.name)).toEqual([
      'root.jpg',
    ])
    expect(child.values).not.toHaveBeenCalled()

    galleryRoute.go({ all: '1' })
    await wrap(galleryRoute.loader())
    expect(currentFolder()).toBeNull()
    expect(currentImages().map((image) => image.source.name)).toEqual([
      'root.jpg',
      'child.jpg',
    ])

    const rootScans = root.values.mock.calls.length
    const childScans = child.values.mock.calls.length
    galleryRoute.go({})
    await wrap(galleryRoute.loader())
    expect(currentImages()).toHaveLength(1)
    expect(root.values).toHaveBeenCalledTimes(rootScans)
    expect(child.values).toHaveBeenCalledTimes(childScans)
    includeSubfolders.setTrue()
    await wrap(galleryRoute.loader())
    expect(currentImages()).toHaveLength(2)
    expect(root.values).toHaveBeenCalledTimes(rootScans)
    expect(child.values).toHaveBeenCalledTimes(childScans)
    resetOpenedFolder()
    unbind()
  }))

test('a completed recursive scan serves descendants without emptying the grid or rescanning', () =>
  context.start(async () => {
    const roll = directory('roll', [image('frame.jpg')])
    const film = directory('film', [image('cover.jpg'), roll])
    const root = directory('Root', [image('root.jpg'), film])
    location()
    includeSubfolders.setTrue()
    const unbind = bindGalleryRoute()
    await wrap(openFolder(root))
    const sidebar = folderTree()
    const [first, cover, frame] = currentImages()
    const sizes: number[] = []
    const stop = currentImages.subscribe((images) => sizes.push(images.length))
    for (const dir of [root, film, roll]) dir.values.mockClear()

    galleryRoute.go({ folder: 'film' })
    await wrap(galleryLoader())
    expect(currentFolder()?.imageCount).toBe(2)
    expect(currentImages()).toEqual([cover, frame])
    includeSubfolders.setFalse()
    await wrap(galleryLoader())
    expect(currentImages()).toEqual([cover])
    galleryRoute.go({ folder: 'film/roll' })
    await wrap(galleryLoader())
    expect(currentImages()).toEqual([frame])
    includeSubfolders.setTrue()
    await wrap(galleryLoader())
    galleryRoute.go({})
    await wrap(galleryLoader())
    expect(currentImages()).toEqual([first, cover, frame])
    galleryRoute.go({ folder: 'film' })
    await wrap(galleryLoader())
    expect(currentImages()[0]).toBe(cover)
    expect(currentImages()[1]).toBe(frame)
    expect(sizes).not.toContain(0)
    expect(folderTree()).toBe(sidebar)
    for (const dir of [root, film, roll]) {
      expect(dir.values).not.toHaveBeenCalled()
      expect(dir.getDirectoryHandle).not.toHaveBeenCalled()
    }
    stop()
    resetOpenedFolder()
    unbind()
  }))

test('a new branch gets its own viewport while its scan and image handles stay warm', () =>
  context.start(async () => {
    location()
    const unbind = bindGalleryRoute()
    const child = directory('trip', [image('lake.jpg')])
    await wrap(openFolder(directory('Root', [image('cover.jpg'), child])))
    const scan = activeGalleryScope()
    const parent = galleryView()!
    const lake = currentImages()[1]!
    parent.previewRange.set({ start: 1, end: 2 })
    const cover = currentImages()[0]!
    selectImage(cover)
    selectImage(lake)
    expect(selectedCount()).toBe(2)
    searchQuery.set('lake')
    expect(visibleImages()).toEqual([lake])
    expect(galleryView()).toBe(parent)
    searchQuery.set('')

    galleryRoute.go({ folder: 'trip' })
    await wrap(galleryLoader())
    expect(activeGalleryScope()).toBe(scan)
    const trip = galleryView()!
    expect(trip).not.toBe(parent)
    expect(trip.previewRange().start).toBe(0)
    expect(visibleImages()[0]).toBe(lake)
    expect(lake.selected()).toBe(true)
    expect(selectedCount()).toBe(1)
    clearSelection()
    expect(lake.selected()).toBe(false)
    expect(cover.selected()).toBe(true)

    galleryRoute.go({})
    await wrap(galleryLoader())
    expect(galleryView()).not.toBe(parent)
    expect(galleryView()!.previewRange().start).toBe(0)
    expect(visibleImages()[1]).toBe(lake)
    expect(selectedCount()).toBe(1)
    resetOpenedFolder()
    expect(galleryView()).toBeNull()
    unbind()
  }))

test('changing branches cancels the previous background decode and releases its viewport', () =>
  context.start(async () => {
    location()
    viewMode.setList()
    const cover = image('cover.jpg')
    const lake = image('lake.jpg')
    for (const file of [cover, lake]) {
      vi.mocked(file.getFile).mockResolvedValue(new File(['jpeg'], file.name))
    }
    const late = Promise.withResolvers<imageEngine.ThumbnailResult>()
    const result = {
      url: 'blob:lake',
      width: 120,
      height: 80,
      source: 'generated',
    } as const
    const parse = vi
      .spyOn(imageEngine, 'parseImagePreviewMeta')
      .mockResolvedValue(null)
    const decode = vi
      .spyOn(imageEngine, 'loadThumbnailWithMeta')
      .mockReturnValueOnce(late.promise)
      .mockResolvedValue(result)
    const release = vi
      .spyOn(imageEngine, 'revokeThumbnail')
      .mockImplementation(() => {})
    const unbind = bindGalleryRoute()
    await wrap(
      openFolder(directory('Root', [cover, directory('trip', [lake])])),
    )
    const parent = galleryView()!
    const stop = bindBackgroundPreviewLoader()
    try {
      await wrap(vi.waitFor(() => expect(decode).toHaveBeenCalledOnce()))
      const signal = decode.mock.calls[0]![2]!.signal!
      expect(isConnected(parent.previewRange)).toBe(true)
      galleryRoute.go({ folder: 'trip' })
      await wrap(galleryLoader())
      await wrap(vi.waitFor(() => expect(decode).toHaveBeenCalledTimes(2)))
      expect(isConnected(parent.previewRange)).toBe(false)
      expect(signal.aborted).toBe(true)
      const stale = { ...result, url: 'blob:cover' }
      late.resolve(stale)
      await wrap(vi.waitFor(() => expect(release).toHaveBeenCalledWith(stale)))
      expect(currentImages()[0]!.media.thumbnailArtifact()).toBe(result)
      stop()
      expect(isConnected(galleryView()!.previewRange)).toBe(false)
    } finally {
      late.resolve(result)
      stop()
      resetOpenedFolder()
      unbind()
      parse.mockRestore()
      decode.mockRestore()
      release.mockRestore()
    }
  }))

test('opening a parent keeps completed children visible while a new sibling scans', () =>
  context.start(async () => {
    const photos = directory('digital photo', [image('known.jpg')])
    const film = directory('film')
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    film.values.mockImplementation(async function* () {
      await gate
      yield image('new.jpg')
    })
    const root = directory('Root', [photos, film])
    location('?folder=digital+photo')
    includeSubfolders.setTrue()
    selectedFolderHandle.set(root)
    const unbind = bindGalleryRoute()
    await wrap(restoreSelectedFolder())
    const original = currentImages()[0]!
    const dispose = vi.spyOn(original, 'dispose')
    const sizes: number[] = []
    const stop = currentImages.subscribe((images) => sizes.push(images.length))
    galleryRoute.go({})
    const opening = galleryLoader()
    await wrap(vi.waitFor(() => expect(film.values).toHaveBeenCalledOnce()))
    expect(currentFolder()?.path).toBe('')
    expect(currentImages()[0]).toBe(original)
    expect(folderTree()?.children[0]?.imageCount).toBe(1)
    release()
    await wrap(opening)
    expect(sizes).not.toContain(0)
    expect(photos.values).toHaveBeenCalledOnce()
    expect(currentImages()[0]).toBe(original)
    expect(currentImages()[1]?.source.name).toBe('new.jpg')
    expect(folderTree()?.imageCount).toBe(2)
    galleryLoader.cacheAtom.clear()
    expect(dispose).not.toHaveBeenCalled()
    galleryRoute.go({ folder: 'digital photo' })
    await wrap(galleryLoader())
    expect(currentImages()[0]).toBe(original)
    expect(photos.values).toHaveBeenCalledOnce()
    stop()
    resetOpenedFolder()
    await wrap(galleryLoader())
    expect(dispose).toHaveBeenCalledOnce()
    unbind()
  }))

test('a parent reuses multiple nested scans and drops a missing child', () =>
  context.start(async () => {
    const a = directory('a', [image('a.jpg')])
    const b = directory('b', [image('b.jpg')])
    const removed = directory('removed', [image('gone.jpg')])
    const entries = [a, b, removed]
    const album = directory('album', entries)
    const root = directory('Root', [image('root.jpg'), album])
    location('?folder=album%2Fa')
    includeSubfolders.setTrue()
    selectedFolderHandle.set(root)
    const unbind = bindGalleryRoute()
    await wrap(restoreSelectedFolder())
    const originalA = currentImages()[0]!
    galleryRoute.go({ folder: 'album/b' })
    await wrap(galleryLoader())
    const originalB = currentImages()[0]!
    galleryRoute.go({ folder: 'album/removed' })
    await wrap(galleryLoader())
    entries.pop()
    galleryRoute.go({})
    await wrap(galleryLoader())
    expect(currentImages()).toHaveLength(3)
    expect(currentImages()[1]).toBe(originalA)
    expect(currentImages()[2]).toBe(originalB)
    expect(folderTree()?.imageCount).toBe(3)
    expect(folderTree()?.children[0]?.imageCount).toBe(2)
    expect(
      [...galleryLoader.cacheAtom().values()].some(
        (record) => record.value?.path === 'album/removed',
      ),
    ).toBe(false)
    galleryLoader.cacheAtom.clear()
    galleryRoute.go({ folder: 'album/removed' })
    // The missing-path redirect supersedes this loader.
    await wrap(
      galleryLoader().catch((error) => {
        if (!isAbort(error)) throw error
      }),
    )
    await wrap(galleryLoader())
    expect(
      currentImages().some((image) => image.source.name === 'gone.jpg'),
    ).toBe(false)
    expect(currentFolder()?.path).toBe('')
    for (const child of [a, b, removed])
      expect(child.values).toHaveBeenCalledOnce()
    resetOpenedFolder()
    unbind()
  }))

test('a shared foreground thumbnail stays high priority after navigating up', () =>
  context.start(async () => {
    const file = image('known.jpg')
    vi.mocked(file.getFile).mockResolvedValue(new File(['known'], file.name))
    const meta = vi
      .spyOn(imageEngine, 'parseImagePreviewMeta')
      .mockResolvedValue({
        width: 1200,
        height: 800,
        format: 'jpeg',
        isProgressive: false,
        hasExifThumbnail: false,
      })
    const decode = vi
      .spyOn(imageEngine, 'loadThumbnailWithMeta')
      .mockResolvedValue({
        url: 'blob:known',
        width: 82,
        height: 54,
        source: 'generated',
      })
    viewMode.setList()
    location('?folder=known')
    selectedFolderHandle.set(directory('Root', [directory('known', [file])]))
    const unbind = bindGalleryRoute()
    const stop = visibleImages.subscribe()
    const stopBackground = bindBackgroundPreviewLoader()
    try {
      await wrap(restoreSelectedFolder())
      const original = currentImages()[0]!
      await wrap(original.media.thumbnail())
      galleryRoute.go({})
      await wrap(galleryLoader())
      expect(currentImages()[0]).toBe(original)
      expect(original.previewLoadPriority()).toBe('high')
      listPreviewWidth.set(400)
      await wrap(
        vi.waitFor(() => expect(decode.mock.calls.length).toBeGreaterThan(1)),
      )
      await wrap(
        vi.waitFor(
          wrap(() => expect(original.media.thumbnail.pending()).toBe(0)),
        ),
      )
    } finally {
      stopBackground()
      stop()
      resetOpenedFolder()
      unbind()
      meta.mockRestore()
      decode.mockRestore()
    }
  }))

test('opening a parent pins all five cached siblings before the pending route evicts one', () =>
  context.start(async () => {
    const children = Array.from({ length: 5 }, (_, i) =>
      directory(String(i), [image(i + '.jpg')]),
    )
    location('?folder=0')
    selectedFolderHandle.set(directory('Root', children))
    const unbind = bindGalleryRoute()
    await wrap(restoreSelectedFolder())
    const originals = [currentImages()[0]!]
    for (let i = 1; i < 5; i++) {
      galleryRoute.go({ folder: String(i) })
      await wrap(galleryLoader())
      originals.push(currentImages()[0]!)
    }
    galleryRoute.go({})
    await wrap(galleryLoader())
    expect(children.map((child) => child.values.mock.calls.length)).toEqual([
      1, 1, 1, 1, 1,
    ])
    expect(currentImages()).toEqual(originals)
    resetOpenedFolder()
    unbind()
  }))

test('moving up lists the parent without re-enumerating known ancestors', () =>
  context.start(async () => {
    const kid = directory('kid', [image('a.jpg')])
    const parent = directory('parent', [kid])
    const grand = directory('grand', [parent])
    const root = directory('Root', [grand])
    location('?folder=grand%2Fparent%2Fkid')
    selectedFolderHandle.set(root)
    const unbind = bindGalleryRoute()
    await wrap(restoreSelectedFolder())
    for (const dir of [root, grand, parent, kid]) dir.values.mockClear()
    galleryRoute.go({ folder: 'grand/parent' })
    await wrap(galleryLoader())
    expect(
      [root, grand, parent, kid].map((dir) => dir.values.mock.calls.length),
    ).toEqual([0, 0, 1, 0])
    resetOpenedFolder()
    unbind()
  }))

test('canceling a parent scan keeps the completed child usable', () =>
  context.start(async () => {
    const known = directory('known', [image('known.jpg')])
    const slow = directory('slow')
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    slow.values.mockImplementation(async function* () {
      await gate
      yield image('late.jpg')
    })
    location('?folder=known')
    includeSubfolders.setTrue()
    selectedFolderHandle.set(directory('Root', [known, slow]))
    const unbind = bindGalleryRoute()
    await wrap(restoreSelectedFolder())
    const original = currentImages()[0]!
    const dispose = vi.spyOn(original, 'dispose')
    // Simulate expiry of the completed child's cache entry while still active.
    galleryLoader.cacheAtom.clear()
    galleryRoute.go({})
    const scanning = galleryLoader().catch(() => null)
    await wrap(vi.waitFor(() => expect(slow.values).toHaveBeenCalledOnce()))
    galleryRoute.go({ folder: 'known' })
    await wrap(galleryLoader())
    release()
    await wrap(scanning)
    expect(currentImages()).toEqual([original])
    expect(known.values).toHaveBeenCalledOnce()
    expect(dispose).not.toHaveBeenCalled()
    resetOpenedFolder()
    unbind()
  }))

test('navigation retains cached scopes and same-handle reopen reloads root', () =>
  context.start(async () => {
    const a = directory('a', [image('a.jpg')])
    const b = directory('b', [image('b.jpg')])
    const root = directory('Root', [image('root.jpg'), a, b])
    location()
    const unbind = bindGalleryRoute()
    await wrap(openFolder(root))
    const previous = currentImages().map((image) => vi.spyOn(image, 'dispose'))
    galleryRoute.go({ folder: 'b' })
    await wrap(galleryRoute.loader())
    expect(previous.every((dispose) => dispose.mock.calls.length === 0)).toBe(
      true,
    )
    expect(currentImages().map((image) => image.source.name)).toEqual(['b.jpg'])
    await wrap(openFolder(root))
    expect(currentFolder()?.path).toBe('')
    expect(currentImages()).toHaveLength(3)
    await wrap(openFolder(root))
    expect(currentImages()).toHaveLength(3)
    resetOpenedFolder()
    unbind()
  }))

test('denied restore leaves its deep link intact without directory access', () =>
  context.start(async () => {
    const root = Object.assign(directory('Root'), {
      queryPermission: vi.fn(async () => 'prompt' as const),
    })
    location('?folder=private%2Fphotos')
    selectedFolderHandle.set(root)
    const unbind = bindGalleryRoute()
    await wrap(restoreSelectedFolder())
    expect(pendingFolderRestore()).toBe(root)
    expect(urlAtom().searchParams.get('folder')).toBe('private/photos')
    expect(root.values).not.toHaveBeenCalled()
    expect(root.getDirectoryHandle).not.toHaveBeenCalled()
    resetOpenedFolder()
    unbind()
  }))

test('a missing folder recovers to root and invalid traversal never resolves a directory', () =>
  context.start(async () => {
    const root = directory('Root', [image('root.jpg')])
    location('?folder=removed')
    selectedFolderHandle.set(root)
    const unbind = bindGalleryRoute()
    await wrap(restoreSelectedFolder())
    await wrap(galleryRoute.loader())
    expect(urlAtom().searchParams.has('folder')).toBe(false)
    expect(currentFolder()?.path).toBe('')
    root.getDirectoryHandle.mockClear()
    urlAtom.go('?folder=..%2Fprivate')
    await wrap(galleryRoute.loader())
    expect(currentImages()).toHaveLength(1)
    expect(root.getDirectoryHandle).not.toHaveBeenCalled()
    resetOpenedFolder()
    unbind()
  }))

test('expansion survives navigation to a sibling while the directory is loading', () =>
  context.start(async () => {
    const leaf = directory('nested')
    const a = directory('a', [leaf])
    const b = directory('b', [image('b.jpg')])
    location()
    includeSubfolders.setFalse()
    const unbind = bindGalleryRoute()
    await wrap(openFolder(directory('Root', [a, b])))
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    a.values.mockImplementationOnce(async function* () {
      await gate
      yield leaf
    })
    const row = folderTreeRoot()!.children()[0]!
    row.toggle()
    galleryRoute.go({ folder: 'b' })
    await wrap(galleryRoute.loader())
    release()
    await wrap(
      vi.waitFor(wrap(() => expect(discoverFolderChildren.pending()).toBe(0))),
    )
    expect(folderTreeRoot()!.children()[0]).toBe(row)
    expect(row.expanded()).toBe(true)
    expect(row.children().map((child) => child.path)).toEqual(['a/nested'])
    expect(currentFolder()?.path).toBe('b')
    resetOpenedFolder()
    unbind()
  }))

test('late shell expansion cannot erase a newly scanned selected subtree', () =>
  context.start(async () => {
    const leaf = directory('leaf', [image('leaf.jpg')])
    const child = directory('child', [leaf])
    const root = directory('Root', [child])
    location()
    includeSubfolders.setFalse()
    const unbind = bindGalleryRoute()
    await wrap(openFolder(root))
    const shell = folderTree()!.children[0]!
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    child.values.mockImplementationOnce(async function* () {
      await gate
      yield leaf
    })
    const discovery = discoverFolderChildren(shell).catch(() => null)
    galleryRoute.go({ folder: 'child' })
    includeSubfolders.setTrue()
    await wrap(galleryRoute.loader())
    release()
    await wrap(discovery)
    expect(currentImages().map((image) => image.source.name)).toEqual([
      'leaf.jpg',
    ])
    expect(folderTree()?.children[0]?.children[0]?.images).toHaveLength(0)
    resetOpenedFolder()
    unbind()
  }))

test('a superseded route scan cannot publish late image batches', () =>
  context.start(async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const a = directory('a', [image('a.jpg')])
    a.values.mockImplementation(async function* () {
      yield image('first.jpg')
      await gate
      yield image('late.jpg')
    })
    const b = directory('b', [image('b.jpg')])
    const root = directory('Root', [a, b])
    location('?folder=a')
    selectedFolderHandle.set(root)
    const unbind = bindGalleryRoute()
    const opening = restoreSelectedFolder().catch(() => null)
    await wrap(vi.waitFor(wrap(() => expect(currentFolder()?.path).toBe('a'))))
    galleryRoute.go({ folder: 'b' })
    await wrap(galleryRoute.loader())
    release()
    await wrap(opening)
    expect(currentFolder()?.path).toBe('b')
    expect(currentImages().map((image) => image.source.name)).toEqual(['b.jpg'])
    galleryRoute.go({ folder: 'a' })
    await wrap(galleryLoader())
    expect(a.values).toHaveBeenCalledTimes(2)
    expect(currentImages().map((image) => image.source.name)).toEqual([
      'first.jpg',
      'late.jpg',
    ])
    resetOpenedFolder()
    unbind()
  }))

test('replacing the authorized root drops old models even for identical file paths', () =>
  context.start(async () => {
    const firstHandle = image('same.jpg')
    const nextHandle = image('same.jpg')
    location()
    const unbind = bindGalleryRoute()
    await wrap(openFolder(directory('Root', [firstHandle])))
    const previous = currentImages()[0]!
    const dispose = vi.spyOn(previous, 'dispose')
    await wrap(openFolder(directory('Root', [nextHandle])))
    const next = currentImages()[0]!
    expect(next.source.id).toBe(previous.source.id)
    expect(next).not.toBe(previous)
    expect(next.source.fileHandle).toBe(nextHandle)
    expect(dispose).toHaveBeenCalledOnce()
    resetOpenedFolder()
    unbind()
  }))

test('independent concurrent shell expansions retain both discovered branches', () =>
  context.start(async () => {
    const aLeaf = directory('a-leaf')
    const bLeaf = directory('b-leaf')
    const a = directory('a', [aLeaf])
    const b = directory('b', [bLeaf])
    const root = directory('Root', [a, b])
    location()
    includeSubfolders.setFalse()
    const unbind = bindGalleryRoute()
    await wrap(openFolder(root))
    const [aShell, bShell] = folderTree()!.children
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    a.values.mockImplementationOnce(async function* () {
      await gate
      yield aLeaf
    })
    const first = discoverFolderChildren(aShell!)
    await wrap(discoverFolderChildren(bShell!))
    expect(folderTree()!.children[0]).toBe(aShell)
    release()
    await wrap(first)
    expect(
      folderTree()!.children.map((child) => child.children[0]?.name),
    ).toEqual(['a-leaf', 'b-leaf'])
    resetOpenedFolder()
    unbind()
  }))

test('progressive selected scan batches retain completed unrelated shell expansion', () =>
  context.start(async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const a = directory('a')
    a.values.mockImplementation(async function* () {
      yield image('first.jpg')
      await gate
      yield image('last.jpg')
    })
    const bLeaf = directory('nested')
    const b = directory('b', [bLeaf])
    const root = directory('Root', [a, b])
    location('?folder=a')
    selectedFolderHandle.set(root)
    const unbind = bindGalleryRoute()
    const opening = restoreSelectedFolder()
    await wrap(vi.waitFor(wrap(() => expect(currentFolder()?.path).toBe('a'))))
    const bShell = folderTree()!.children.find((child) => child.name === 'b')!
    await wrap(discoverFolderChildren(bShell))
    expect(
      folderTree()!.children.find((child) => child.name === 'b')!.children[0]
        ?.name,
    ).toBe('nested')
    release()
    await wrap(opening)
    expect(
      folderTree()!.children.find((child) => child.name === 'b')!.children[0]
        ?.name,
    ).toBe('nested')
    expect(currentImages()).toHaveLength(2)
    resetOpenedFolder()
    unbind()
  }))

test('expanding known deep-link ancestors preserves selected images without relisting', () =>
  context.start(async () => {
    const target = directory('target', [image('target.jpg')])
    const album = directory('album', [target])
    const root = directory('Root', [album])
    location('?folder=album%2Ftarget')
    selectedFolderHandle.set(root)
    const unbind = bindGalleryRoute()
    await wrap(restoreSelectedFolder())
    const selected = currentImages()[0]!
    const tree = folderTree()!
    const albumShell = tree.children[0]!
    expect(tree.childrenLoaded).toBe(true)
    expect(albumShell.childrenLoaded).toBe(true)
    root.values.mockClear()
    album.values.mockClear()
    await wrap(discoverFolderChildren(tree))
    await wrap(discoverFolderChildren(albumShell))
    expect(root.values).not.toHaveBeenCalled()
    expect(album.values).not.toHaveBeenCalled()
    expect(folderTree()).toBe(tree)
    expect(currentImages()).toEqual([selected])
    expect(currentFolder()?.path).toBe('album/target')
    resetOpenedFolder()
    unbind()
  }))

test('A to B to A reuses live scope models and completed thumbnails without IO', () =>
  context.start(async () => {
    viewMode.setList()
    const meta = vi
      .spyOn(imageEngine, 'parseImagePreviewMeta')
      .mockResolvedValue({
        width: 100,
        height: 100,
        format: 'jpeg',
        isProgressive: false,
        hasExifThumbnail: false,
      })
    const thumbnail = vi
      .spyOn(imageEngine, 'loadThumbnailWithMeta')
      .mockResolvedValue({
        url: 'blob:cache-test',
        width: 100,
        height: 100,
        source: 'generated',
      })
    const aFile = image('a.jpg')
    const bFile = image('b.jpg')
    const aBlob = new File(['a'], 'a.jpg')
    vi.mocked(aFile.getFile).mockResolvedValue(aBlob)
    vi.mocked(bFile.getFile).mockResolvedValue(new File(['b'], 'b.jpg'))
    const a = directory('a', [aFile])
    const b = directory('b', [bFile])
    const root = directory('Root', [a, b])
    location('?folder=a')
    selectedFolderHandle.set(root)
    const unbind = bindGalleryRoute()
    const stopDemand = visibleImages.subscribe(() => {})
    await wrap(restoreSelectedFolder())
    await wrap(currentImages()[0]!.media.thumbnail())
    const original = currentImages()[0]!
    const artifact = original.media.thumbnail.data()
    const aReads = vi.mocked(aFile.getFile).mock.calls.length
    const aParses = meta.mock.calls.filter(([blob]) => blob === aBlob).length
    const aDecodes = thumbnail.mock.calls.filter(
      ([blob]) => blob === aBlob,
    ).length
    const disposeOriginal = vi.spyOn(original, 'dispose')
    galleryRoute.go({ folder: 'b' })
    await wrap(galleryLoader())
    const bModel = currentImages()[0]!
    const disposeB = vi.spyOn(bModel, 'dispose')
    const stopOldPending = original.media.thumbnail.pending.subscribe(() => {})
    sortField.set('size')
    searchQuery.set('b')
    listPreviewWidth.set(150)
    await wrap(new Promise((resolve) => setTimeout(resolve, 20)))
    expect(aFile.getFile).toHaveBeenCalledTimes(aReads)
    expect(meta.mock.calls.filter(([blob]) => blob === aBlob)).toHaveLength(
      aParses,
    )
    expect(
      thumbnail.mock.calls.filter(([blob]) => blob === aBlob),
    ).toHaveLength(aDecodes)
    sortField.set('name')
    searchQuery.set('')
    listPreviewWidth.set(82)
    stopOldPending()
    const counts = [
      root.values.mock.calls.length,
      root.getDirectoryHandle.mock.calls.length,
      a.values.mock.calls.length,
    ]
    galleryRoute.go({ folder: 'a' })
    await wrap(galleryLoader())
    expect([
      root.values.mock.calls.length,
      root.getDirectoryHandle.mock.calls.length,
      a.values.mock.calls.length,
    ]).toEqual(counts)
    expect(currentFolder()?.path).toBe('a')
    expect(currentImages().map((image) => image.source.name)).toEqual(['a.jpg'])
    expect(currentImages()[0]).toBe(original)
    await wrap(original.media.thumbnail())
    expect(original.media.thumbnail.data()).toBe(artifact)
    expect(aFile.getFile).toHaveBeenCalledTimes(aReads)
    expect(meta.mock.calls.filter(([blob]) => blob === aBlob)).toHaveLength(
      aParses,
    )
    expect(
      thumbnail.mock.calls.filter(([blob]) => blob === aBlob),
    ).toHaveLength(aDecodes)
    expect(disposeOriginal).not.toHaveBeenCalled()
    expect(disposeB).not.toHaveBeenCalled()
    const bScans = b.values.mock.calls.length
    const rootScans = root.values.mock.calls.length
    const lookups = root.getDirectoryHandle.mock.calls.length
    galleryRoute.go({ folder: 'b' })
    await wrap(galleryLoader())
    expect(b.values).toHaveBeenCalledTimes(bScans)
    expect(root.values).toHaveBeenCalledTimes(rootScans)
    expect(root.getDirectoryHandle).toHaveBeenCalledTimes(lookups)
    expect(currentImages().map((image) => image.source.name)).toEqual(['b.jpg'])
    const active = currentImages()[0]!
    const disposeActive = vi.spyOn(active, 'dispose')
    await wrap(galleryLoader.retry())
    expect(currentImages()[0]).toBe(active)
    expect(disposeActive).not.toHaveBeenCalled()
    expect(b.values.mock.calls.length).toBe(bScans)
    resetOpenedFolder()
    await wrap(galleryLoader())
    expect(galleryLoader.cacheAtom().size).toBe(0)
    stopDemand()
    meta.mockRestore()
    thumbnail.mockRestore()
    unbind()
  }))

test('explicit same-handle reopen invalidates cached directory contents', () =>
  context.start(async () => {
    const entries: FileSystemHandle[] = [image('first.jpg')]
    const root = directory('Root', entries)
    location()
    const unbind = bindGalleryRoute()
    await wrap(openFolder(root))
    entries.push(image('added.jpg'))
    await wrap(galleryLoader.retry())
    expect(currentImages()).toHaveLength(1)
    await wrap(openFolder(root))
    expect(currentImages().map((image) => image.source.name)).toEqual([
      'added.jpg',
      'first.jpg',
    ])
    resetOpenedFolder()
    unbind()
  }))

test('preloaded selection creates models only for its selected subtree', () =>
  context.start(() => {
    const create = vi.spyOn(imageModels, 'reatomGalleryImage')
    loadGalleryState({
      tree: mockFolderTree,
      currentFolderNode: mockFolderTree.children[0],
    })
    expect(currentImages()).toHaveLength(2)
    expect(create).toHaveBeenCalledTimes(2)
    function empty(tree: NonNullable<ReturnType<typeof folderTree>>): boolean {
      return tree.images.length === 0 && tree.children.every(empty)
    }
    expect(empty(folderTree()!)).toBe(true)
    resetOpenedFolder()
    create.mockRestore()
  }))

test('length eviction disposes inactive scopes once and pins an evicted active scope until leaving', () =>
  context.start(async () => {
    const children = Array.from({ length: 7 }, (_, i) =>
      directory(String(i), [image(`${i}.jpg`)]),
    )
    const root = directory('Root', children)
    location('?folder=0')
    selectedFolderHandle.set(root)
    const unbind = bindGalleryRoute()
    await wrap(restoreSelectedFolder())
    const first = currentImages()[0]!
    const disposeFirst = vi.spyOn(first, 'dispose')
    for (let i = 1; i <= 5; i++) {
      galleryRoute.go({ folder: String(i) })
      await wrap(galleryLoader())
      currentImages()
    }
    expect(galleryLoader.cacheAtom().size).toBe(5)
    expect(disposeFirst).toHaveBeenCalledOnce()
    const active = currentImages()[0]!
    const disposeActive = vi.spyOn(active, 'dispose')
    const activeScope = activeGalleryScope()!
    galleryLoader.cacheAtom.clear()
    expect(currentImages()[0]).toBe(active)
    expect(disposeActive).not.toHaveBeenCalled()
    galleryRoute.go({ folder: '6' })
    await wrap(galleryLoader())
    expect(activeGalleryScope()).not.toBe(activeScope)
    expect(disposeActive).toHaveBeenCalledOnce()
    resetOpenedFolder()
    expect(disposeFirst).toHaveBeenCalledOnce()
    expect(disposeActive).toHaveBeenCalledOnce()
    unbind()
  }))

test('resetting one simultaneous Reatom context leaves the other warm scope intact', async () => {
  const first = context.start()
  const second = context.start()
  let other!: ReturnType<typeof currentImages>[number]
  let disposeOther!: ReturnType<typeof vi.spyOn>
  first.run(() => loadGalleryState({ tree: mockFolderTree }))
  second.run(() => {
    loadGalleryState({ tree: mockFolderTree })
    other = currentImages()[0]!
    disposeOther = vi.spyOn(other, 'dispose')
  })
  first.run(resetOpenedFolder)
  second.run(() => {
    expect(currentImages()[0]).toBe(other)
    expect(disposeOther).not.toHaveBeenCalled()
    resetOpenedFolder()
  })
  await Promise.resolve()
  await Promise.resolve()
  second.run(() => expect(disposeOther).toHaveBeenCalledOnce())
})

test('evicting a route releases its expiry timer together with the scan', async () => {
  vi.useFakeTimers()
  try {
    await context.start(async () => {
      const children = Array.from({ length: 8 }, (_, i) => directory(String(i)))
      location('?folder=0')
      selectedFolderHandle.set(directory('Root', children))
      const unbind = bindGalleryRoute()
      await wrap(restoreSelectedFolder())
      for (const child of children.slice(1)) {
        galleryRoute.go({ folder: child.name })
        await wrap(galleryLoader())
      }
      expect(galleryLoader.cacheAtom().size).toBe(5)
      expect(vi.getTimerCount()).toBe(5)
      resetOpenedFolder()
      await wrap(galleryLoader())
      expect(vi.getTimerCount()).toBe(0)
      unbind()
    })
  } finally {
    vi.useRealTimers()
  }
})

test('five-minute expiry disposes inactive scopes while the active scope stays pinned', async () => {
  vi.useFakeTimers()
  try {
    await context.start(async () => {
      const a = directory('a')
      const b = directory('b')
      const root = directory('Root', [a, b])
      location('?folder=a')
      selectedFolderHandle.set(root)
      const unbind = bindGalleryRoute()
      await wrap(restoreSelectedFolder())
      const aScope = activeGalleryScope()!
      const disposeA = vi.spyOn(aScope, 'dispose')
      galleryRoute.go({ folder: 'b' })
      await wrap(galleryLoader())
      const bScope = activeGalleryScope()!
      const disposeB = vi.spyOn(bScope, 'dispose')
      await wrap(vi.advanceTimersByTimeAsync(300_001))
      expect(galleryLoader.cacheAtom().size).toBe(0)
      expect(disposeA).toHaveBeenCalledOnce()
      expect(activeGalleryScope()).toBe(bScope)
      expect(disposeB).not.toHaveBeenCalled()
      galleryRoute.go({ folder: 'a' })
      await wrap(galleryLoader())
      expect(activeGalleryScope()).not.toBe(aScope)
      expect(disposeB).toHaveBeenCalledOnce()
      resetOpenedFolder()
      expect(disposeA).toHaveBeenCalledOnce()
      expect(disposeB).toHaveBeenCalledOnce()
      unbind()
    })
  } finally {
    vi.useRealTimers()
  }
})

test('an old pending observer cannot restart inactive scope IO and the cached model resumes on return', () =>
  context.start(async () => {
    viewMode.setList()
    const aBlob = new File(['a'], 'a.jpg')
    const bBlob = new File(['b'], 'b.jpg')
    const aFile = image('a.jpg')
    const bFile = image('b.jpg')
    vi.mocked(aFile.getFile).mockResolvedValue(aBlob)
    vi.mocked(bFile.getFile).mockResolvedValue(bBlob)
    const meta = vi
      .spyOn(imageEngine, 'parseImagePreviewMeta')
      .mockResolvedValue({
        width: 100,
        height: 100,
        format: 'jpeg',
        isProgressive: false,
        hasExifThumbnail: false,
      })
    let release!: (value: imageEngine.ThumbnailResult) => void
    let first = true
    const thumbnail = vi
      .spyOn(imageEngine, 'loadThumbnailWithMeta')
      .mockImplementation(async (blob) => {
        if (blob === aBlob && first) {
          first = false
          return new Promise((resolve) => {
            release = resolve
          })
        }
        return {
          url: blob === aBlob ? 'blob:a-resumed' : 'blob:b',
          width: 100,
          height: 100,
          source: 'generated',
        }
      })
    const root = directory('Root', [
      directory('a', [aFile]),
      directory('b', [bFile]),
    ])
    location('?folder=a')
    selectedFolderHandle.set(root)
    const unbind = bindGalleryRoute()
    const stopDemand = visibleImages.subscribe(() => {})
    await wrap(restoreSelectedFolder())
    const aModel = currentImages()[0]!
    const stopOldObserver = aModel.media.thumbnail.pending.subscribe(() => {})
    await wrap(vi.waitFor(() => expect(release).toBeTypeOf('function')))
    galleryRoute.go({ folder: 'b' })
    await wrap(galleryLoader())
    sortField.set('size')
    searchQuery.set('b')
    listPreviewWidth.set(150)
    await wrap(new Promise((resolve) => setTimeout(resolve, 20)))
    expect(aFile.getFile).toHaveBeenCalledOnce()
    expect(
      thumbnail.mock.calls.filter(([blob]) => blob === aBlob),
    ).toHaveLength(1)
    release({
      url: 'blob:a-cancelled',
      width: 100,
      height: 100,
      source: 'generated',
    })
    sortField.set('name')
    searchQuery.set('')
    listPreviewWidth.set(82)
    galleryRoute.go({ folder: 'a' })
    await wrap(galleryLoader())
    expect(currentImages()[0]).toBe(aModel)
    await wrap(aModel.media.thumbnail())
    expect(aModel.media.thumbnail.data()?.url).toBe('blob:a-resumed')
    expect(aFile.getFile).toHaveBeenCalledOnce()
    expect(
      thumbnail.mock.calls.filter(([blob]) => blob === aBlob),
    ).toHaveLength(2)
    stopOldObserver()
    stopDemand()
    resetOpenedFolder()
    unbind()
    meta.mockRestore()
    thumbnail.mockRestore()
  }))

test('scanning a child preserves already known direct image counts on its ancestors', () =>
  context.start(async () => {
    const child = directory('child', [
      image('a.jpg'),
      image('b.jpg'),
      image('c.jpg'),
    ])
    const root = directory('Root', [
      image('root-a.jpg'),
      image('root-b.jpg'),
      child,
    ])
    location()
    includeSubfolders.setTrue()
    const unbind = bindGalleryRoute()
    await wrap(openFolder(root))
    expect(folderTree()?.imageCount).toBe(5)
    expect(folderTree()?.children[0]?.imageCount).toBe(3)
    galleryRoute.go({ folder: 'child' })
    await wrap(galleryLoader())
    expect(currentImages()).toHaveLength(3)
    expect(folderTree()?.imageCount).toBe(5)
    expect(folderTree()?.children[0]?.imageCount).toBe(3)
    expect(folderTree()?.images).toEqual([])
    resetOpenedFolder()
    unbind()
  }))

test('shallow root scans preserve known deep directory metadata without importing descendant image models', () =>
  context.start(async () => {
    const target = directory('target', [image('target.jpg')])
    const album = directory('album', [target])
    const root = directory('Root', [image('root.jpg'), album])
    location('?folder=album%2Ftarget')
    includeSubfolders.setFalse()
    selectedFolderHandle.set(root)
    const unbind = bindGalleryRoute()
    await wrap(restoreSelectedFolder())
    const original = currentImages()[0]!
    expect(folderTree()?.children[0]?.children[0]?.imageCount).toBe(1)
    galleryRoute.go({})
    await wrap(galleryLoader())
    expect(currentImages().map((image) => image.source.name)).toEqual([
      'root.jpg',
    ])
    expect(folderTree()?.imageCount).toBe(2)
    expect(folderTree()?.children[0]?.childrenLoaded).toBe(true)
    expect(folderTree()?.children[0]?.children[0]?.imageCount).toBe(1)
    expect(folderTree()?.children[0]?.children[0]?.images).toEqual([])
    const calls = [
      root.values.mock.calls.length,
      album.values.mock.calls.length,
      target.values.mock.calls.length,
    ]
    galleryRoute.go({ folder: 'album/target' })
    await wrap(galleryLoader())
    expect(currentImages()).toEqual([original])
    expect([
      root.values.mock.calls.length,
      album.values.mock.calls.length,
      target.values.mock.calls.length,
    ]).toEqual(calls)
    resetOpenedFolder()
    unbind()
  }))

test('a completed shallow directory listing removes previously known directories that disappeared', () =>
  context.start(async () => {
    const target = directory('target', [image('target.jpg')])
    const album = directory('album', [target])
    const entries: FileSystemHandle[] = [album]
    const root = directory('Root', entries)
    location('?folder=album%2Ftarget')
    includeSubfolders.setFalse()
    selectedFolderHandle.set(root)
    const unbind = bindGalleryRoute()
    await wrap(restoreSelectedFolder())
    expect(folderTree()?.children).toHaveLength(1)
    entries.length = 0
    galleryRoute.go({})
    await wrap(galleryLoader())
    expect(folderTree()?.childrenLoaded).toBe(true)
    expect(folderTree()?.children).toEqual([])
    expect(folderTree()?.imageCount).toBe(0)
    expect(
      [...galleryLoader.cacheAtom().values()].some(
        (record) => record.value?.path === 'album/target',
      ),
    ).toBe(false)
    resetOpenedFolder()
    unbind()
  }))
