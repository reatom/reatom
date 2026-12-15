import type { Meta, StoryObj } from '@storybook/html'

import { App } from '../App'
import { loadEmptyState, loadGalleryState } from '../shared/testSetup'
import { controlGallery, createControlsActor } from '../testing/controls'

export default {
  title: 'Components/Toolbar',
  render: () => {
    loadGalleryState({ tree: controlGallery() })
    return <App />
  },
} satisfies Meta

export const WithLoadedGallery: StoryObj = {
  name: 'An open gallery offers Open, Reset and search',
  play: async (context) => {
    const I = createControlsActor(context)
    await I.seeOpenFolderControl()
    await I.seeResetControl()
    await I.seeImageSearch()
    await I.seeFilesInOrder('apng.png', 'green.png', 'Landscape_1.jpg')
  },
}

export const EmptyState: StoryObj = {
  name: 'An empty gallery offers Open without Reset',
  render: () => {
    loadEmptyState()
    return <App />
  },
  play: async (context) => {
    const I = createControlsActor(context)
    await I.seeOpenFolderControl()
    await I.seeEmptyGallery()
  },
}

export const ResetOpenedFolder: StoryObj = {
  name: 'Reset removes the files and returns to Open Folder',
  play: async (context) => {
    const I = createControlsActor(context)
    await I.seeFilesInOrder('apng.png', 'green.png', 'Landscape_1.jpg')
    await I.resetOpenedFolder()
    await I.seeEmptyGallery()
  },
}

export const ViewModeToggle: StoryObj = {
  name: 'List view lays the images out in separate rows',
  play: async (context) => {
    const I = createControlsActor(context)
    await I.seeActiveView('grid')
    await I.switchView('list')
    await I.seeActiveView('list')
    await I.seeListRows('apng.png', 'green.png')
  },
}
