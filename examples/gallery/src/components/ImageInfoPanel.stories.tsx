import type { Meta, StoryObj } from '@storybook/html'

import { App } from '../App'
import { themePack } from '../model'
import { loadEmptyState, loadGalleryState } from '../shared/testSetup'
import { controlGallery, createControlsActor } from '../testing/controls'

export default {
  title: 'Components/ImageInfoPanel',
  render: () => {
    loadGalleryState({ tree: controlGallery() })
    return <App />
  },
} satisfies Meta

export const WithSelectedImage: StoryObj = {
  name: 'Selecting a file leaves image details closed',
  play: async (context) => {
    const I = createControlsActor(context)
    await I.selectFile('green.png')
    await I.seeSelectedFile('green.png')
    await I.seeDetailsClosed()
  },
}

export const NoImageSelected: StoryObj = {
  name: 'Image details stay closed without a selection',
  play: async (context) => {
    const I = createControlsActor(context)
    await I.seeFilesInOrder('apng.png', 'green.png', 'Landscape_1.jpg')
    await I.seeNoSelection()
    await I.seeDetailsClosed()
  },
}

export const WithLightboxImage: StoryObj = {
  name: 'Image details describe the preview even when another file is selected',
  play: async (context) => {
    const I = createControlsActor(context)
    await I.selectFile('green.png')
    await I.seeSelectedFile('green.png')
    await I.openPreview('Landscape_1.jpg')
    await I.showDetails('Landscape_1.jpg')
    await I.seeDetailsFor('Landscape_1.jpg')
  },
}

export const EmptyGallery: StoryObj = {
  name: 'An unopened gallery has no image details',
  render: () => {
    loadEmptyState()
    return <App />
  },
  play: async (context) => {
    const I = createControlsActor(context)
    await I.seeEmptyGallery()
    await I.seeDetailsClosed()
  },
}

export const GlassWithLongFolderList: StoryObj = {
  name: 'Glass keeps the scroll track and preview backdrop inside their frames',
  render: () => {
    const tree = controlGallery()
    tree.children = Array.from({ length: 60 }, (_, index) => ({
      ...tree,
      name: `Roll ${index}`,
      path: `roll-${index}`,
      images: [],
      imageCount: 0,
    }))
    loadGalleryState({ tree })
    themePack.setGlass()
    return <App />
  },
  play: async (context) => {
    const I = createControlsActor(context)
    await I.scrollInsideFolderFrame()
    await I.openPreview('Landscape_1.jpg')
    await I.showDetails('Landscape_1.jpg')
    await I.seeDetailsFor('Landscape_1.jpg')
    await I.seePreviewBehindDetails('Landscape_1.jpg')
  },
}
