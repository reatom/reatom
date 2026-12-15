import type { Meta, StoryObj } from '@storybook/html'

import { App } from '../App'
import { loadGalleryState } from '../shared/testSetup'
import { controlGallery, createControlsActor } from '../testing/controls'

export default {
  title: 'Components/FilterPanel',
  render: () => {
    loadGalleryState({ tree: controlGallery() })
    return <App />
  },
} satisfies Meta

export const OpenNoFilters: StoryObj = {
  name: 'Filters start with an empty search and all types',
  play: async (context) => {
    const I = createControlsActor(context)
    await I.openFilters()
    await I.seeFilenameSearch('')
    await I.seeTypeChoice('All types')
  },
}

export const ToggleTypeFilter: StoryObj = {
  name: 'Choosing JPG removes both PNG files',
  play: async (context) => {
    const I = createControlsActor(context)
    await I.seeFilesInOrder('apng.png', 'green.png', 'Landscape_1.jpg')
    await I.openFilters()
    await I.toggleFileType('JPG')
    await I.seeCheckedType('JPG')
    await I.closeFilters()
    await I.seeFilesInOrder('Landscape_1.jpg')
  },
}
