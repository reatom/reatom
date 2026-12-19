import type { Meta, StoryObj } from '@storybook/html'

import { buildFixtureFolderTree } from './__fixtures__/fixtureLoader'
import { fixtureFolderTree } from './__fixtures__/mockData'
import { App } from './App'
import { loadEmptyState, loadGalleryState } from './shared/testSetup'
import { bindGalleryViewport, createGridActor } from './testing/grid'

export default {
  title: 'Integration/Gallery',
  parameters: { layout: 'fullscreen' },
  render: () => {
    loadGalleryState({ tree: buildFixtureFolderTree('tier-a', 'exif') })
    return <App />
  },
} satisfies Meta

export const EmptyState: StoryObj = {
  render: () => {
    loadEmptyState()
    return <App />
  },
  play: async (context) => {
    const I = createGridActor(context)
    await I.seeWelcome('Your images, polished fast')
    await I.seeFolderClosed()
  },
}

export const GalleryLoaded: StoryObj = {
  play: async (context) => {
    const I = createGridActor(context)
    await I.seeImageCount(16)
    await I.seeResetButton()
    await I.seeThumbnail('Landscape_1.jpg')
  },
}

export const GalleryWithFixtures: StoryObj = {
  render: () => {
    loadGalleryState({ tree: fixtureFolderTree })
    return <App />
  },
  play: async (context) => {
    const I = createGridActor(context)
    await I.seeImageCount(43)
    await I.seeResetButton()
    await I.seeThumbnail('Landscape_1.jpg')
  },
}

export const LightboxFlow: StoryObj = {
  play: async (context) => {
    const I = createGridActor(context)
    await I.openPhoto('Landscape_2.jpg')
    await I.seePreviewOf('Landscape_2.jpg')
  },
}

export const ResetOpenedFolder: StoryObj = {
  play: async (context) => {
    const I = createGridActor(context)
    await I.seeImageCount(16)
    await I.seeThumbnail('Landscape_1.jpg')
    await I.resetOpenedFolder()
    await I.seeWelcome('Your images, polished fast')
    await I.seeFolderClosed()
  },
}

export const SvgThumbnail: StoryObj = {
  name: 'An SVG with physical dimensions gets a thumbnail',
  render: () => {
    loadGalleryState({ tree: buildFixtureFolderTree('tier-a', 'svg') })
    return <App />
  },
  play: async (context) => {
    const I = createGridActor(context)
    await I.seeThumbnail('shapes_and_text.svg')
    await I.seeArtworkOnTransparentBackground('shapes_and_text.svg')
  },
}

export const ResponsiveGallery: StoryObj = {
  name: 'Folders, sorting and toolbar controls fit the available screen',
  render: () => {
    loadGalleryState({ tree: buildFixtureFolderTree('tier-a', 'exif') })
    return (
      <div data-viewport-test="" ref={bindGalleryViewport}>
        <App />
      </div>
    )
  },
  play: async (context) => {
    const I = createGridActor(context)
    await I.seeImageCount(16)
    if (import.meta.env.TEST) await I.checkGalleryViewports()
  },
}
