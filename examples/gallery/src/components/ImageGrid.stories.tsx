import type { Meta, StoryObj } from '@storybook/html'

import {
  buildFixtureFolderTree,
  createFixtureFileHandle,
} from '../__fixtures__/fixtureLoader'
import {
  createMockImage,
  mockEmptyFolder,
  mockFolderTree,
} from '../__fixtures__/mockData'
import { App } from '../App'
import { Button } from '../design-system'
import { bindBackgroundPreviewLoader, gridColumns } from '../model'
import { StoryWrapper } from '../shared/StoryWrapper'
import { loadGalleryState } from '../shared/testSetup'
import { createGridActor } from '../testing/grid'
import {
  bindScrollport,
  createScrollingActor,
  loadLongFolder,
} from '../testing/gridScrolling'
import { ImageGrid } from './ImageGrid'
import { Toolbar } from './Toolbar'

function loadPhotos() {
  loadGalleryState({ tree: buildFixtureFolderTree('tier-a', 'exif') })
}

export default {
  title: 'Components/ImageGrid',
  render: () => {
    loadPhotos()
    return <App />
  },
} satisfies Meta

export const WithImages: StoryObj = {
  render: () => {
    loadPhotos()
    return (
      <StoryWrapper pack="terminal" mode="light">
        <ImageGrid />
      </StoryWrapper>
    )
  },
  play: async (context) => {
    const I = createGridActor(context)
    await I.seeThumbnail('Landscape_1.jpg')
    await I.seeThumbnail('Landscape_2.jpg')
  },
}

export const EmptyState: StoryObj = {
  render: () => {
    loadGalleryState({ tree: mockEmptyFolder })
    return (
      <StoryWrapper pack="terminal" mode="light">
        <ImageGrid />
      </StoryWrapper>
    )
  },
  play: async (context) => {
    const I = createGridActor(context)
    await I.seeEmptyGrid('No images found')
  },
}

export const SelectionCheckbox: StoryObj = {
  play: async (context) => {
    const I = createGridActor(context)
    await I.seeThumbnail('Landscape_2.jpg')
    await I.seeUnselectedPhoto('Landscape_2.jpg')
    await I.selectPhoto('Landscape_2.jpg')
    await I.seeSelectedPhoto('Landscape_2.jpg')
    await I.seeSelectionCount(1)
    await I.seeUnselectedPhoto('Landscape_1.jpg')
    await I.seeNoPreview()
  },
}

export const SpacesInFileNames: StoryObj = {
  render: () => {
    const fileHandle = createFixtureFileHandle('tier-a', 'png/basn2c08.png')
    // The caption splits before "calm.jpg" and before " low.jpg".
    const images = ['coast calm.jpg', 'mist low.jpg'].map((name) =>
      createMockImage({ name, fileHandle }),
    )
    loadGalleryState({
      tree: { ...mockFolderTree, images, children: [], imageCount: 2 },
    })
    return <App />
  },
  play: async (context) => {
    const I = createGridActor(context)
    await I.seeCaption('coast calm.jpg')
    await I.seeCaption('mist low.jpg')
  },
}

export const PhotoButton: StoryObj = {
  name: 'The photo button opens the preview and contains no other controls',
  play: async (context) => {
    const I = createGridActor(context)
    const file = 'Landscape_1.jpg'
    for (const view of ['grid', 'list'] as const) {
      if (view === 'list') await I.switchToList()
      await I.seeSeparateControls(file)
      for (const open of [
        () => I.pressPhotoButton(file),
        () => I.focusPhoto(file).then(I.pressEnter),
        () => I.focusPhoto(file).then(I.pressSpace),
        () => I.openPhoto(file),
      ]) {
        await open()
        await I.seePreviewOf(file)
        await I.closePreview(file)
        await I.seeNoPreview()
        await I.seeUnselectedPhoto(file)
      }
    }
  },
}

export const NestedControlKeyboard: StoryObj = {
  play: async (context) => {
    const I = createGridActor(context)
    await I.seeUnselectedPhoto('Landscape_1.jpg')
    await I.focusSelectionCheckbox('Landscape_1.jpg')
    await I.pressSpace()
    await I.seeSelectedPhoto('Landscape_1.jpg')
    await I.seeSelectionCount(1)
    await I.seeNoPreview()
  },
}

export const DenseGridKeyboardLoupe: StoryObj = {
  render: () => {
    loadPhotos()
    gridColumns.set(12)
    return (
      <StoryWrapper pack="terminal" mode="light">
        <div style="padding: 20px; width: 600px;">
          <Button label="Before grid" appearance="quiet" onClick={() => {}} />
          <ImageGrid />
        </div>
      </StoryWrapper>
    )
  },
  play: async (context) => {
    const I = createGridActor(context)
    await I.seeHiddenCaption('Landscape_1.jpg')
    await I.focusBeforeGrid()
    await I.pressTab()
    await I.seeFocusedPhoto('Landscape_1.jpg')
    await I.seeLoupeFor('Landscape_1.jpg')
  },
}

export const TerminalOverlayFocus: StoryObj = {
  render: () => {
    loadPhotos()
    return (
      <StoryWrapper pack="terminal" mode="dark">
        <ImageGrid />
      </StoryWrapper>
    )
  },
  play: async (context) => {
    const I = createGridActor(context)
    await I.seeHiddenControls('Landscape_2.jpg')
    await I.focusPhoto('Landscape_2.jpg')
    await I.seeVisibleControls('Landscape_2.jpg')
    await I.focusSelectionCheckbox('Landscape_2.jpg')
    await I.seeVisibleControls('Landscape_2.jpg')
  },
}

export const VirtualScrolling: StoryObj = {
  render: () => {
    loadLongFolder(403)
    return (
      <StoryWrapper pack="terminal" mode="light">
        <Toolbar />
        <div
          ref={bindScrollport}
          role="region"
          aria-label="Photos"
          style="width: 720px; height: 360px; overflow: auto; padding: 20px;"
        >
          <ImageGrid />
        </div>
      </StoryWrapper>
    )
  },
  play: async (context) => {
    const I = createScrollingActor(context)
    await I.seeFirstPhoto('photo-000.png')
    await I.seeFewerThanMountedPhotos(60)
    await I.setGridColumns(5)
    await I.scrollToMiddle()
    await I.seeMiddlePhoto('photo-201.png')
    await I.rememberFirstVisiblePhoto()
    await I.resizeGridAndKeepPhotoInPlace(640, 5)
    await I.resizeGridAndKeepPhotoInPlace(640, 4)
    await I.resizeGridAndKeepPhotoInPlace(560, 3)
    await I.resizeGridAndKeepPhotoInPlace(720, 5)
    await I.resizeGridAndKeepPhotoInPlace(560, 'auto')
    await I.dragGridAndKeepPhotoInPlace([580, 620, 660, 700, 740, 760])
    await I.resizeGridAndKeepPhotoInPlace(720, 5)
    await I.scrollToEnd()
    await I.seeLastPhoto('photo-402.png')
    await I.seeStableScrollHeight()
    await I.seePreviewPriority('photo-000.png', 'off')
    await I.seePreviewPriority('photo-402.png', 'high')
    await I.searchFor('photo-000')
    await I.seeOnlyPhoto('photo-000.png')
    await I.clearSearch()

    for (const view of ['list', 'table'] as const) {
      await I.switchTo(view)
      await I.seeFirstPhoto('photo-000.png')
      await I.seeFewerThanMountedPhotos(60)
      await I.scrollToMiddle()
      await I.seeMiddlePhoto('photo-201.png')
      await I.scrollToEnd()
      await I.seeLastPhoto('photo-402.png')
      await I.seeStableScrollHeight()
      await I.seePreviewPriority('photo-000.png', 'off')
      await I.seePreviewPriority('photo-402.png', 'high')
      await I.searchFor('photo-000')
      await I.seeOnlyPhoto('photo-000.png')
      await I.clearSearch()
    }
  },
}

export const DenseGridScrolling: StoryObj = {
  render: () => {
    loadLongFolder(8000)
    gridColumns.set(30)
    return (
      <StoryWrapper pack="terminal" mode="light">
        <div
          id="gallery-main"
          ref={(element) => {
            const unbind = bindScrollport(element)
            const stop = bindBackgroundPreviewLoader()
            return () => {
              stop()
              unbind()
            }
          }}
          role="region"
          aria-label="Photos"
          style="width: 1510px; height: 1000px; overflow: auto; padding: 20px;"
        >
          <ImageGrid />
        </div>
      </StoryWrapper>
    )
  },
  play: async (context) => {
    const I = createScrollingActor(context)
    await I.seeDenseGrid('photo-0000.png', 600)
    await I.dragAcrossFolder([0.3, 0.6, 0.9, 0.2, 1])
    await I.seeDenseGrid('photo-7999.png', 600)
    await I.seePreviewPriority('photo-0000.png', 'off')
    await I.seeFewerThanMountedPhotos(900)
    await I.dragAcrossFolder([0.7, 0.4, 0.1, 0])
    await I.seeDenseGrid('photo-0000.png', 600)
    await I.seePreviewPriority('photo-7999.png', 'off')
  },
}
