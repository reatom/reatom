import type { Meta, StoryObj } from '@storybook/html'
import { waitFor } from 'storybook/test'

import { buildFixtureFolderTree } from '../__fixtures__/fixtureLoader'
import { App } from '../App'
import { loadGalleryState } from '../shared/testSetup'
import { controlGallery, createControlsActor } from '../testing/controls'

export default {
  title: 'Components/SortPanel',
  render: () => {
    loadGalleryState({ tree: controlGallery() })
    return <App />
  },
} satisfies Meta

export const Default: StoryObj = {
  name: 'Files start in ascending name order',
  play: async (context) => {
    const I = createControlsActor(context)
    await I.seeSortField('Name')
    await I.seeSortOrder('ascending')
    await I.seeFilesInOrder('apng.png', 'green.png', 'Landscape_1.jpg')
  },
}

export const ClickSortField: StoryObj = {
  name: 'Sorting by size puts the smallest image first',
  play: async (context) => {
    const I = createControlsActor(context)
    await I.seeFilesInOrder('apng.png', 'green.png', 'Landscape_1.jpg')
    await I.sortBy('Size')
    await I.seeSortField('Size')
    await I.seeFilesInOrder('green.png', 'apng.png', 'Landscape_1.jpg')
  },
}

export const ToggleOrder: StoryObj = {
  name: 'Reversing name order reverses the files',
  play: async (context) => {
    const I = createControlsActor(context)
    await I.seeFilesInOrder('apng.png', 'green.png', 'Landscape_1.jpg')
    await I.reverseSortOrder()
    await I.seeSortOrder('descending')
    await I.seeFilesInOrder('Landscape_1.jpg', 'green.png', 'apng.png')
  },
}

export const CaptureOrder: StoryObj = {
  name: 'Capture dates distinguish photos copied at the same time',
  render: () => {
    loadGalleryState({ tree: buildFixtureFolderTree('tier-a', 'metadata') })
    return <App />
  },
  play: async (context) => {
    const I = createControlsActor(context)
    await I.sortBy('Modified')
    await I.seeSortField('Modified')
    await I.sortBy('Date taken')
    await I.seeSortField('Date taken')
    await waitFor(() => I.seeFilesInOrder('ExifTool.jpg', 'XMP.jpg', 'GPS.jpg'))
  },
}
