import type { Meta, StoryObj } from '@storybook/html'

import { buildFixtureFolderTree } from './__fixtures__/fixtureLoader'
import { App } from './App'
import { loadGalleryState } from './shared/testSetup'
import { createGridActor } from './testing/grid'

export default {
  title: 'Integration/KeyboardShortcuts',
  parameters: { layout: 'fullscreen' },
  render: () => {
    loadGalleryState({ tree: buildFixtureFolderTree('tier-a', 'exif') })
    return <App />
  },
} satisfies Meta

export const CloseLightbox: StoryObj = {
  play: async (context) => {
    const I = createGridActor(context)
    await I.openPhoto('Landscape_2.jpg')
    await I.seePreviewOf('Landscape_2.jpg')
    await I.closePreview('Landscape_2.jpg')
    await I.seeNoPreview()
    await I.seeThumbnail('Landscape_2.jpg')
  },
}

export const FullAppWithShortcuts: StoryObj = {
  play: async (context) => {
    const I = createGridActor(context)
    await I.seeImageCount(16)
    await I.openPhoto('Landscape_1.jpg')
    await I.seePreviewOf('Landscape_1.jpg')
    await I.press('{ArrowRight}')
    await I.seePreviewOf('Landscape_2.jpg')
    await I.press('{ArrowLeft}')
    await I.seePreviewOf('Landscape_1.jpg')
    await I.press('{Escape}')
    await I.seeNoPreview()
    await I.seeThumbnail('Landscape_1.jpg')
  },
}

export const TableRowSpaceDoesNotStartSlideshow: StoryObj = {
  play: async (context) => {
    const I = createGridActor(context)
    await I.seeImageCount(16)
    await I.switchToTable()
    await I.focusRow('Landscape_1.jpg')
    await I.pressSpace()
    await I.seePreviewOf('Landscape_1.jpg')
    await I.seeSlideshowPaused('Landscape_1.jpg')
  },
}
