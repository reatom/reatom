import type { Meta, StoryObj } from '@storybook/html'

import { App } from '../App'
import { loadGalleryState } from '../shared/testSetup'
import { createControlsActor, nestedGallery } from '../testing/controls'

export default {
  title: 'Components/BreadcrumbNav',
  render: () => {
    const tree = nestedGallery()
    loadGalleryState({ tree, currentFolderNode: tree.children[0] })
    return <App />
  },
} satisfies Meta

export const RootFolder: StoryObj = {
  name: 'The root path shows only the gallery',
  render: () => {
    loadGalleryState({ tree: nestedGallery() })
    return <App />
  },
  play: async (context) => {
    const I = createControlsActor(context)
    await I.seeFolderPath('Gallery')
  },
}

export const NestedFolder: StoryObj = {
  name: 'The path includes the parent and current folder',
  play: async (context) => {
    const I = createControlsActor(context)
    await I.seeFolderPath('Gallery/subfolder')
  },
}

export const ClickBreadcrumb: StoryObj = {
  name: 'Following the parent breadcrumb restores the root files',
  play: async (context) => {
    const I = createControlsActor(context)
    await I.seeFolderPath('Gallery/subfolder')
    await I.seeFilesInOrder('Landscape_1.jpg')
    await I.followBreadcrumb('Gallery')
    await I.seeFolderPath('Gallery')
    await I.seeFilesInOrder('apng.png', 'green.png', 'Landscape_1.jpg')
  },
}
