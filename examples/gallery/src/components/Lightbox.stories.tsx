import type { Meta, StoryObj } from '@storybook/html'
import type { StoryContext } from 'kahraman'

import {
  buildFixtureFolderTree,
  buildLargeFixtureFolderTree,
} from '../__fixtures__/fixtureLoader'
import { App } from '../App'
import { currentImages, openLightbox } from '../model'
import { StoryWrapper } from '../shared/StoryWrapper'
import { loadGalleryState } from '../shared/testSetup'
import { createImageActor } from '../testing/images'
import { Lightbox } from './Lightbox'

function renderPreview(file: string, cartoon?: 'light' | 'dark') {
  loadGalleryState({
    tree: file.startsWith('large-')
      ? buildLargeFixtureFolderTree()
      : buildFixtureFolderTree('tier-a', 'exif'),
  })
  const photo = currentImages().find((image) => image.source.name === file)
  if (!photo) throw new Error(`Missing ${file}`)
  openLightbox(photo)
  return (
    <StoryWrapper pack={cartoon && 'cartoon'} mode={cartoon}>
      <Lightbox />
    </StoryWrapper>
  )
}

export default {
  title: 'Components/Lightbox',
  render: () => renderPreview('Landscape_1.jpg'),
} satisfies Meta

export const OpenWithImages: StoryObj = {
  play: async (context) => {
    const I = createImageActor(context)
    await I.seePreviewOf('Landscape_1.jpg')
    await I.seeSharpFit('Landscape_1.jpg')
  },
}

export const CopyResizedImage: StoryObj = {
  render: () => renderPreview('large-01.jpg'),
  play: async (context) => {
    const I = createImageActor(context)
    await I.seePreviewOf('large-01.jpg')
    await I.seeCopySizes()
  },
}

export const KeepsFilmstripButtonsAcrossNavigation: StoryObj = {
  play: async (context) => {
    const I = createImageActor(context)
    await I.seePreviewOf('Landscape_1.jpg')
    await I.rememberSelectedThumbnail('Landscape_1.jpg')
    await I.nextPhoto()
    await I.seePreviewOf('Landscape_2.jpg')
    await I.seeSameThumbnailUnselected('Landscape_1.jpg')
    await I.seeSelectedThumbnail('Landscape_2.jpg')
  },
}

async function playCartoonLightboxControls(context: StoryContext) {
  const I = createImageActor(context)
  await I.seePreviewOf('Landscape_1.jpg')
  if (import.meta.env.TEST) {
    await I.seeHoverFeedback('Close preview')
    await I.seeHoverFeedback('Next image')
  }
}

export const CartoonLightControlStates: StoryObj = {
  render: () => renderPreview('Landscape_1.jpg', 'light'),
  play: playCartoonLightboxControls,
}

export const CartoonDarkControlStates: StoryObj = {
  render: () => renderPreview('Landscape_1.jpg', 'dark'),
  play: playCartoonLightboxControls,
}

// Each navigation resets zoom. A display-sized canvas is correct at fit,
// but stopping there would miss a failed original decode on a preloaded photo.
export const FullResolutionAcrossNavigation: StoryObj = {
  render: () => renderPreview('large-01.jpg'),
  play: async (context) => {
    const I = createImageActor(context)
    await I.seePreviewOf('large-01.jpg')
    await I.seeSharpFit('large-01.jpg')
    await I.zoomToMaximum()
    await I.seeOriginalResolution('large-01.jpg')
    await I.nextPhoto()
    await I.seeSharpFit('large-02.jpg')
    await I.zoomToMaximum()
    await I.seeOriginalResolution('large-02.jpg')
    await I.nextPhoto()
    await I.seeSharpFit('large-03.jpg')
    await I.zoomToMaximum()
    await I.seeOriginalResolution('large-03.jpg')
    await I.nextPhoto()
    await I.seeSharpFit('large-04.jpg')
    await I.zoomToMaximum()
    await I.seeOriginalResolution('large-04.jpg')
  },
}

export const PreviewRemainsVisibleAcrossNavigation: StoryObj = {
  render: () => {
    loadGalleryState({ tree: buildLargeFixtureFolderTree() })
    openLightbox(currentImages()[0]!)
    return <App />
  },
  play: async (context) => {
    const I = createImageActor(context)
    await I.seePreviewOf('large-01.jpg')
    await I.seeSharpFit('large-01.jpg')
    await I.zoomToMaximum()
    await I.seeOriginalResolution('large-01.jpg')
    await I.seeDecodedThumbnail('large-02.jpg')
    await I.nextPhotoWithoutBlankFrame('large-02.jpg')
    await I.seeSharpFit('large-02.jpg')
    await I.zoomToMaximum()
    await I.seeOriginalResolution('large-02.jpg')
  },
}

export const FullResolutionFromMiddleImage: StoryObj = {
  render: () => renderPreview('large-02.jpg'),
  play: async (context) => {
    const I = createImageActor(context)
    await I.seePreviewOf('large-02.jpg')
    await I.seeSharpFit('large-02.jpg')
    await I.zoomToMaximum()
    await I.seeOriginalResolution('large-02.jpg')
    await I.nextPhoto()
    await I.seeSharpFit('large-03.jpg')
    await I.zoomToMaximum()
    await I.seeOriginalResolution('large-03.jpg')
    await I.nextPhoto()
    await I.seeSharpFit('large-04.jpg')
    await I.zoomToMaximum()
    await I.seeOriginalResolution('large-04.jpg')
  },
}

export const FullResolutionUnderDecodePressure: StoryObj = {
  // Reject even serialized decodes after bytes load, so a successful run
  // actually needs the EncodingError fallback.
  beforeEach() {
    const NativeImage = window.Image
    window.Image = class extends NativeImage {
      override async decode() {
        await super.decode()
        throw new DOMException(
          'The source image cannot be decoded.',
          'EncodingError',
        )
      }
    }
    return () => {
      window.Image = NativeImage
    }
  },
  render: () => renderPreview('large-01.jpg'),
  play: async (context) => {
    const I = createImageActor(context)
    await I.seePreviewOf('large-01.jpg')
    await I.seeSharpFit('large-01.jpg')
    await I.zoomToMaximum()
    await I.seeOriginalResolution('large-01.jpg')
    await I.nextPhoto()
    await I.seeSharpFit('large-02.jpg')
    await I.zoomToMaximum()
    await I.seeOriginalResolution('large-02.jpg')
  },
}
