import type { Meta, StoryObj } from '@storybook/html'

import { buildLargeFixtureFolderTree } from './__fixtures__/fixtureLoader'
import { App } from './App'
import { currentImages, openLightbox, themeMode, themePack } from './model'
import { loadGalleryState } from './shared/testSetup'
import { createReferenceActor } from './testing/imagesReference'

function loadReferenceGallery() {
  loadGalleryState({ tree: buildLargeFixtureFolderTree() })
  themePack.setPaper()
  themeMode.setLight()
}

export default {
  title: 'Regression/VisualReference',
  parameters: { layout: 'fullscreen' },
} satisfies Meta

export const GalleryGridReference: StoryObj = {
  render: () => {
    loadReferenceGallery()
    return <App />
  },
  play: async (context) => {
    const I = createReferenceActor(context)
    // At 1200 × 900 the cells exceed 192px. Check this before resizing
    // for the existing reference, where the smaller bucket is sufficient.
    await I.seeSharpThumbnails(4, 256)
    if (import.meta.env.TEST)
      await I.matchScreenshotAt('large-fixtures-grid', 960, 720)
  },
}

export const LightboxReference: StoryObj = {
  render: () => {
    loadReferenceGallery()
    openLightbox(currentImages()[0]!)
    return <App />
  },
  play: async (context) => {
    const I = createReferenceActor(context)
    await I.seePreviewOf('large-01.jpg')
    await I.seeSharpFit('large-01.jpg')
    await I.zoomToMaximum()
    await I.seeOriginalResolution('large-01.jpg')
    await I.resetZoom()
    await I.seeFittedPhotoFocused('large-01.jpg')
    await I.seeSharpFit('large-01.jpg')
    await I.focusResetZoom()
    if (import.meta.env.TEST)
      await I.matchScreenshotAt('large-fixtures-lightbox', 960, 720)
  },
}
