import { effect } from '@reatom/core'
import type { Meta, StoryObj } from '@storybook/html'

import { buildLargeFixtureFolderTree } from '../__fixtures__/fixtureLoader'
import { currentImages, openLightbox } from '../model'
import { viewportSize } from '../models/viewport'
import { StoryWrapper } from '../shared/StoryWrapper'
import { loadGalleryState } from '../shared/testSetup'
import { createImageActor } from '../testing/images'
import { Lightbox } from './Lightbox'

export default { title: 'Regression/LightboxFreeze' } satisfies Meta

// Two simultaneous observers once invalidated each other indefinitely.
// Mount both in the same frame and surface their work for interactive review.
export const ViewportSizeSubscribersSettle: StoryObj = {
  render: () => (
    <StoryWrapper>
      {['A', 'B'].map((name) => (
        <p>
          Viewport {name} readings:{' '}
          <output
            aria-label={`Viewport ${name} readings`}
            ref={(element) => {
              let runs = 0
              const watcher = effect(() => {
                viewportSize()
                element.textContent = String(++runs)
              }, `freezeRepro.watcher${name}`)
              return () => watcher.unsubscribe()
            }}
          />
        </p>
      ))}
    </StoryWrapper>
  ),
  play: async (context) => {
    const I = createImageActor(context)
    await I.seeNextFrameWithin(2000)
    await I.seeBothObserversSettleBelow(10)
  },
}

export const OpenImageKeepsMainThreadResponsive: StoryObj = {
  render: () => {
    loadGalleryState({ tree: buildLargeFixtureFolderTree() })
    openLightbox(currentImages()[0]!)
    return (
      <StoryWrapper>
        <Lightbox />
      </StoryWrapper>
    )
  },
  play: async (context) => {
    const I = createImageActor(context)
    await I.seePreviewOf('large-01.jpg')
    await I.seeNextFrameWithin(2000)
    // Fit requires the source dimensions, which activate the viewport readers.
    await I.seeSharpFit('large-01.jpg')
    await I.seeNextFrameWithin(2000)
    await I.zoomIn()
    await I.seeNextFrameWithin(2000)
    await I.seeLargerPhoto('large-01.jpg', 1.5)
    await I.zoomIn()
    await I.seeNextFrameWithin(2000)
    await I.seeLargerPhoto('large-01.jpg', 2.25)
  },
}
