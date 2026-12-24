import { wrap } from '@reatom/core'
import type { Meta, StoryObj } from '@storybook/html'

import { createMockImage, mockEmptyFolder } from '../__fixtures__/mockData'
import { Button } from '../design-system'
import {
  bindBackgroundPreviewLoader,
  currentImages,
  folderTree,
  galleryRoute,
  includeSubfolders,
  openFolder,
  resetOpenedFolder,
  selectFolder,
  sortField,
  sortOrder,
  viewMode,
} from '../model'
import { bindGalleryRoute } from '../models/folderRoute'
import { activeGalleryScope } from '../models/galleryScope'
import { StoryWrapper } from '../shared/StoryWrapper'
import { loadGalleryState } from '../shared/testSetup'
import { createFolderActor } from '../testing/controlsFolders'
import {
  createColumnActor,
  createProgressiveActor,
} from '../testing/imagesProgressive'
import type { FolderNode, ViewMode } from '../types'
import { GalleryWorkspace } from './GalleryWorkspace'
import { ImageGrid } from './ImageGrid'

const meta: Meta = {
  title: 'Regression/ProgressiveImages',
}
export default meta

type Story = StoryObj

function image(name: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 32
  canvas.height = 24
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'teal'
  ctx.fillRect(0, 0, 32, 24)
  const bytes = Uint8Array.from(
    atob(canvas.toDataURL().split(',')[1]!),
    (char) => char.charCodeAt(0),
  )
  const file = new File([bytes], name, { type: 'image/png' })
  const fileHandle = {
    kind: 'file',
    name,
    getFile: () => Promise.resolve(file),
    isSameEntry: () => Promise.resolve(false),
  } as unknown as FileSystemFileHandle
  return createMockImage({ name, fileHandle, type: file.type, size: file.size })
}

function progressiveStory(mode: ViewMode): Story {
  return {
    render: () => {
      loadGalleryState({
        tree: { ...mockEmptyFolder, images: [image('b.png')], imageCount: 1 },
      })
      viewMode.set(mode)
      sortField.setName()
      sortOrder.setAsc()
      let batch = 0
      return (
        <StoryWrapper>
          <Button
            label="Parse next batch"
            onClick={() => {
              const scope = activeGalleryScope()!
              const tree = scope.source()!
              // The first append also changes the position of the existing image.
              const images = [
                ...tree.images,
                image(`${batch++ === 0 ? 'a' : 'c'}.png`),
              ]
              scope.source.set({ ...tree, images, imageCount: images.length })
            }}
          />
          <Button label="Reverse order" onClick={() => sortOrder.setDesc()} />
          <Button
            label="Upgrade image quality"
            onClick={() => {
              const canvas = document.createElement('canvas')
              canvas.width = 64
              canvas.height = 48
              const ctx = canvas.getContext('2d')!
              ctx.fillStyle = 'teal'
              ctx.fillRect(0, 0, 64, 48)
              const model = currentImages().find(
                (image) => image.source.name === 'b.png',
              )!
              model.media.thumbnail.data.set({
                url: canvas.toDataURL(),
                width: 64,
                height: 48,
                source: 'generated',
              })
            }}
          />
          <ImageGrid />
        </StoryWrapper>
      )
    },
    play: async (context) => {
      const I = createProgressiveActor(context)
      await I.rememberThumbnails('b.png')
      await I.publishNextBatch()
      await I.seeSameThumbnails('b.png')
      await I.seeFilesInOrder('a.png', 'b.png')
      await I.publishNextBatch()
      await I.seeSameThumbnails('b.png')
      await I.seeFilesInOrder('a.png', 'b.png', 'c.png')
      await I.reverseOrder()
      await I.seeSameThumbnails('b.png')
      await I.seeFilesInOrder('c.png', 'b.png', 'a.png')
      await I.upgradeQuality()
      await I.seeUpgradedThumbnail('b.png', 64)
    },
  }
}

export const GridKeepsDecodedImages = progressiveStory('grid')
export const ListKeepsDecodedImages = progressiveStory('list')
export const TableKeepsDecodedImages = progressiveStory('table')

export const GridKeepsScrollHeight: Story = {
  render: () => {
    const images = Array.from({ length: 320 }, (_, i) =>
      image(`photo-${100 + i}.png`),
    )
    loadGalleryState({
      tree: { ...mockEmptyFolder, images, imageCount: images.length },
    })
    return (
      <StoryWrapper pack="paper">
        <section
          ref={() => bindBackgroundPreviewLoader()}
          aria-label="Photos"
          css="width: 860px; height: 340px; overflow: auto;"
        >
          <ImageGrid />
        </section>
      </StoryWrapper>
    )
  },
  play: async (context) => {
    const I = createProgressiveActor(context)
    await I.rememberThumbnails('photo-100.png')
    await I.scrollToMiddle('photo-260.png')
    await I.scrollToBottom()
    await I.rememberThumbnails('photo-419.png')
    await I.seeSameScrollHeight()
    await I.scrollBackToTop('photo-100.png')
    await I.seeSameThumbnails('photo-100.png')
    await I.scrollToMiddle('photo-260.png')
    await I.scrollToBottom()
    await I.seeMountedCard('photo-419.png')
    await I.seeSameThumbnails('photo-419.png')
    await I.seeSameScrollHeight()
  },
}

function folderScopeStory(mode: ViewMode): Story {
  const folder = (
    path: string,
    names: string[],
    children: FolderNode[] = [],
  ): FolderNode => ({
    ...mockEmptyFolder,
    name: path.split('/').at(-1) || 'root',
    path,
    images: names.map((name) => ({ ...image(name), path })),
    children,
    imageCount: names.length,
  })
  const tree = folder(
    '',
    ['root.png'],
    [folder('sub', ['sub.png'], [folder('sub/deep', ['deep.png'])])],
  )
  const sub = tree.children[0]!
  const deep = sub.children[0]!
  return {
    render: () => {
      includeSubfolders.setTrue()
      loadGalleryState({ tree })
      viewMode.set(mode)
      return (
        <StoryWrapper>
          <Button
            ref={() => bindGalleryRoute()}
            label="Open root"
            onClick={() => selectFolder(tree)}
          />
          <Button label="Open sub" onClick={() => selectFolder(sub)} />
          <Button label="Open deep" onClick={() => selectFolder(deep)} />
          <Button
            label="Toggle subfolders"
            onClick={() => includeSubfolders.toggle()}
          />
          <ImageGrid />
        </StoryWrapper>
      )
    },
    play: async (context) => {
      const I = createProgressiveActor(context)
      await I.rememberThumbnails('root.png', 'sub.png', 'deep.png')
      await I.openFolder('sub')
      await I.seeFilesInOrder('sub.png', 'deep.png')
      await I.openFolder('deep')
      await I.seeFilesInOrder('deep.png')
      await I.openFolder('sub')
      await I.seeFilesInOrder('sub.png', 'deep.png')
      await I.toggleSubfolders()
      await I.seeFilesInOrder('sub.png')
      await I.openFolder('root')
      await I.seeFilesInOrder('root.png')
      await I.toggleSubfolders()
      await I.seeFilesInOrder('root.png', 'sub.png', 'deep.png')
      await I.seeSameThumbnails('root.png', 'sub.png', 'deep.png')
    },
  }
}

export const GridKeepsImagesAcrossFolderScopes = folderScopeStory('grid')
export const ListKeepsImagesAcrossFolderScopes = folderScopeStory('list')
export const TableKeepsImagesAcrossFolderScopes = folderScopeStory('table')

export const TableKeepsExifControlsAndCells: Story = {
  render: () => {
    loadGalleryState({
      tree: { ...mockEmptyFolder, images: [image('b.png')], imageCount: 1 },
    })
    viewMode.setTable()
    const setColumns = async (exif: Record<string, string>) => {
      const model = currentImages()[0]!
      await wrap(model.media.details().meta())
      model.media.details().meta.data.set({
        width: 32,
        height: 24,
        format: 'png',
        isProgressive: false,
        hasExifThumbnail: false,
        exif,
      })
    }
    return (
      <StoryWrapper>
        <Button
          label="Read artist column"
          onClick={() => setColumns({ Artist: 'Alice' })}
        />
        <Button
          label="Discover camera column"
          // Metadata arrives in the background. The fixture control must
          // not steal keyboard focus from the reader's column selection.
          ref={(button) => {
            button.onmousedown = (event) => event.preventDefault()
          }}
          onClick={() => setColumns({ Artist: 'Alice', Make: 'Camera' })}
        />
        <ImageGrid />
      </StoryWrapper>
    )
  },
  play: async (context) => {
    const I = createColumnActor(context)
    await I.readArtist()
    await I.focusColumn('Artist', 'Alice')
    await I.discoverCamera()
    await I.seeColumn('Make', 'Camera')
    await I.seeSameFocusedColumn('Artist')
    await I.seeSameCell('Alice')
    await I.toggleColumn('Make')
    await I.seeColumnHidden('Make')
    await I.seeSameCell('Alice')
    await I.toggleColumn('Make')
    await I.seeColumn('Make', 'Camera')
  },
}

export const OpenScannedSubfolder: Story = {
  render: () => {
    includeSubfolders.setTrue()
    loadGalleryState({ tree: mockEmptyFolder })
    const film = {
      ...mockEmptyFolder.handle,
      name: 'film',
      values: async function* () {
        yield image('frame.png').fileHandle
      },
    } as FileSystemDirectoryHandle
    const root = {
      ...mockEmptyFolder.handle,
      name: 'Photos',
      values: async function* () {
        yield image('cover.png').fileHandle
        yield film
      },
    } as FileSystemDirectoryHandle
    return (
      <StoryWrapper>
        <Button
          label="Open Photos"
          ref={() => {
            const stop = bindGalleryRoute()
            return () => {
              stop()
              resetOpenedFolder()
            }
          }}
          onClick={() => void openFolder(root)}
        />
        <GalleryWorkspace />
      </StoryWrapper>
    )
  },
  play: async (context) => {
    const grid = createProgressiveActor(context)
    const folders = createFolderActor(context)
    await grid.openFolder('Photos')
    await grid.rememberThumbnails('cover.png', 'frame.png')
    await folders.selectFolder('film, 1 image')
    await grid.seeFilesInOrder('frame.png')
    await grid.seeSameThumbnails('frame.png')
    await folders.seeFolder('Photos, 2 images')
  },
}

export const OpenParentWhileScanningSibling: Story = {
  render: () => {
    includeSubfolders.setTrue()
    loadGalleryState({ tree: mockEmptyFolder })
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const digital = {
      ...mockEmptyFolder.handle,
      name: 'digital photo',
      values: async function* () {
        yield image('known.png').fileHandle
      },
    } as FileSystemDirectoryHandle
    const film = {
      ...mockEmptyFolder.handle,
      name: 'film',
      values: async function* () {
        await gate
        yield image('new.png').fileHandle
      },
    } as FileSystemDirectoryHandle
    const root = {
      ...mockEmptyFolder.handle,
      name: 'Photos',
      getDirectoryHandle: async () => digital,
      values: async function* () {
        yield digital
        yield film
      },
    } as FileSystemDirectoryHandle
    return (
      <StoryWrapper>
        <Button
          label="Open digital photo"
          ref={() => {
            const stop = bindGalleryRoute()
            return () => {
              release()
              stop()
              resetOpenedFolder()
            }
          }}
          onClick={() => {
            galleryRoute.go({ folder: digital.name })
            void openFolder(root, 'restore')
          }}
        />
        <Button label="Continue parsing" onClick={release} />
        <GalleryWorkspace />
      </StoryWrapper>
    )
  },
  play: async (context) => {
    const grid = createProgressiveActor(context)
    const folders = createFolderActor(context)
    await grid.openFolder('digital photo')
    await grid.rememberThumbnails('known.png')
    await folders.seeFolder('Photos, not loaded')
    await folders.selectFolder('Photos, not loaded')
    await grid.seeSameThumbnails('known.png')
    await grid.releaseNextBatch()
    await grid.seeFilesInOrder('known.png', 'new.png')
    await grid.seeSameThumbnails('known.png')
    await folders.seeFolder('Photos, 2 images')
  },
}

export const FirstThumbnailWhileScanning1200Files: Story = {
  render: () => {
    loadGalleryState({ tree: mockEmptyFolder })
    const resume: Array<() => void> = []
    const gates = [0, 65, 129].map(
      () =>
        new Promise<void>((resolve) => {
          resume.push(resolve)
        }),
    )
    const first = image('b.png')
    const root = {
      ...mockEmptyFolder.handle,
      values: async function* () {
        await gates[0]
        yield first.fileHandle
        for (let index = 1; index < 1200; index++) {
          if (index === 65) await gates[1]
          if (index === 129) await gates[2]
          yield {
            ...first.fileHandle,
            name: `scan-${String(index).padStart(4, '0')}.png`,
          }
        }
      },
    } as FileSystemDirectoryHandle
    return (
      <StoryWrapper>
        <Button
          label="Open 1200 images"
          ref={() => () => {
            resetOpenedFolder()
            for (const release of resume) release()
          }}
          onClick={() => {
            void openFolder(root)
          }}
        />
        <Button label="Continue parsing" onClick={() => resume.shift()?.()} />
        <Button
          label="Stop parsing"
          onClick={() => {
            resetOpenedFolder()
            for (const release of resume.splice(0)) release()
          }}
        />
        <output aria-label="Scan state">
          {() => (openFolder.pending() ? 'Parsing' : 'Complete')}
        </output>
        <output aria-label="Parsed images">
          {() => folderTree()?.imageCount ?? 0}
        </output>
        <GalleryWorkspace />
      </StoryWrapper>
    )
  },
  play: async (context) => {
    const I = createProgressiveActor(context)
    await I.startScan()
    await I.seeScanStart()
    await I.releaseNextBatch()
    await I.rememberThumbnails('b.png')
    await I.seeStillScanningBetween(1, 65)
    await I.releaseNextBatch()
    await I.seeStillScanningBetween(66, 129)
    await I.seeSameThumbnails('b.png')
    await I.stopScan()
    await I.seeScanStopped()
  },
}
