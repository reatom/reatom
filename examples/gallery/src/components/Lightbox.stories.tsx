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

function renderPreview(
  file: string,
  mode?: 'light' | 'dark',
  pack: 'cartoon' | 'polaroid' = 'cartoon',
) {
  loadGalleryState({
    tree: file.startsWith('large-')
      ? buildLargeFixtureFolderTree()
      : buildFixtureFolderTree('tier-a', 'exif'),
  })
  const photo = currentImages().find((image) => image.source.name === file)
  if (!photo) throw new Error(`Missing ${file}`)
  openLightbox(photo)
  return (
    <StoryWrapper pack={mode && pack} mode={mode}>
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

export const FilmPreview: StoryObj = {
  render: () => renderPreview('Landscape_1.jpg', 'dark', 'polaroid'),
  play: async ({ canvasElement }) => {
    const { within, waitFor } = await import('@testing-library/dom')
    const view = within(canvasElement)
    const filters = view.getByRole('group', { name: 'Film filters' })
    const controls = view.getByRole('group', { name: 'Photo controls' })
    const trigger = within(filters).getByRole('button', { name: 'Street' })
    const portra = within(filters).getByRole('button', { name: 'Portra 160' })
    const checkHighlight = (active: HTMLElement, inactive: HTMLElement) => {
      if (
        active.getAttribute('aria-pressed') !== 'true' ||
        getComputedStyle(active, '::after').height !== '2px' ||
        inactive.getAttribute('aria-pressed') === 'true'
      )
        throw Error('Expected only the active filter to be highlighted')
    }
    if (
      filters.getBoundingClientRect().right >
        portra.getBoundingClientRect().right + 16 ||
      Math.min(
        ...Array.from(
          controls.children,
          (child) => child.getBoundingClientRect().left,
        ),
      ) >
        controls.getBoundingClientRect().left + 16
    )
      throw Error('Expected compact groups around the toolbar buttons')
    trigger.click()
    const slider = await view.findByRole(
      'slider',
      { name: 'Compare before and after' },
      { timeout: 10000 },
    )
    const photo = slider.querySelector('img')!
    await waitFor(() => {
      if (!photo.naturalWidth) throw Error('Waiting for preview')
    })
    view.getByRole('button', { name: 'Copy film image' })
    view.getByRole('button', { name: 'Download film image' })
    const move = async (percent: number) => {
      const rect = slider.getBoundingClientRect()
      slider.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          clientX: rect.left + (rect.width * percent) / 100,
          clientY: rect.top + rect.height / 2,
        }),
      )
      await waitFor(() => {
        if (slider.getAttribute('aria-valuenow') !== String(percent))
          throw Error('Divider did not follow cursor')
      })
    }
    await move(25)
    view.getByRole('button', { name: 'Zoom in' }).click()
    await move(70)
    slider.dispatchEvent(new PointerEvent('pointerleave'))
    await waitFor(() => {
      if (
        slider.getAttribute('aria-valuenow') !== '0' ||
        photo.parentElement?.style.clipPath !== 'inset(0px 0px 0px 0%)'
      )
        throw Error('Expected full film effect on leave')
    })
    const url = photo.src
    for (let i = 0; i < 2; i++) {
      trigger.click()
      await waitFor(() => {
        if (getComputedStyle(slider).visibility !== 'hidden')
          throw Error('Comparison still visible')
        view.getByRole('button', { name: 'Download image' })
        view.getByRole('button', { name: 'Copy image' })
      })
      trigger.click()
      await waitFor(() => {
        if (
          !photo.isConnected ||
          photo.src !== url ||
          getComputedStyle(slider).visibility !== 'visible'
        )
          throw Error('Expected the same cached film preview')
        view.getByRole('button', { name: 'Download film image' })
      })
    }
    if (view.queryByRole('slider', { name: 'Street intensity' }))
      throw Error('Clicking the film button should only toggle the effect')
    const filmControl = trigger.parentElement!
    filmControl.dispatchEvent(new MouseEvent('mouseenter'))
    const intensity = (await view.findByRole('slider', {
      name: 'Street intensity',
    })) as HTMLInputElement
    if (
      (Number(intensity.max) - Number(intensity.min)) /
        Number(intensity.step) !==
      10
    )
      throw Error('Expected exactly ten steps')
    if (intensity.value !== '100')
      throw Error('Expected the original preset at the midpoint')
    intensity.value = '0'
    intensity.dispatchEvent(new Event('input', { bubbles: true }))
    await waitFor(() => {
      if (
        intensity.valueAsNumber !== 0 ||
        getComputedStyle(slider).visibility !== 'hidden'
      )
        throw Error('Expected original image')
      view.getByRole('button', { name: 'Download image' })
    })
    intensity.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    await waitFor(() => {
      if (
        intensity.valueAsNumber !== 100 ||
        getComputedStyle(slider).visibility !== 'visible'
      )
        throw Error('Double-click should restore the midpoint and preset')
    })
    // A replacement must already be decoded when it enters the viewer.
    let blinked = false
    const observer = new MutationObserver(() => {
      const current = canvasElement.querySelector<HTMLImageElement>(
        'img[alt="Film preview"]',
      )
      if (!current?.naturalWidth) blinked = true
    })
    observer.observe(slider.parentElement!, { childList: true, subtree: true })
    for (const value of ['60', '200']) {
      intensity.value = value
      intensity.dispatchEvent(new Event('input', { bubbles: true }))
    }
    await waitFor(
      () => {
        if (intensity.valueAsNumber !== 200)
          throw Error('Expected double strength')
        view.getByRole('button', { name: 'Download film image' })
        if (view.getByRole('img', { name: 'Film preview' }) === photo)
          throw Error('Expected a new render at double strength')
      },
      { timeout: 10000 },
    )
    const doubled = view.getByRole('img', { name: 'Film preview' })
    intensity.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    await waitFor(() => {
      if (view.getByRole('img', { name: 'Film preview' }) === doubled)
        throw Error('Expected the cached midpoint preview')
    })
    observer.disconnect()
    if (blinked) throw Error('Film preview disappeared during intensity change')
    filmControl.dispatchEvent(new MouseEvent('mouseleave'))
    await waitFor(() => {
      if (intensity.isConnected)
        throw Error('Expected intensity popup to close')
      view.getByRole('button', { name: 'Copy film image' })
    })
    const updated = view.getByRole('img', { name: 'Film preview' })
    checkHighlight(trigger, portra)
    portra.click()
    const preview = () => view.getByRole('img', { name: 'Film preview' })
    await waitFor(
      () => {
        if (preview() === updated) throw Error('Expected Portra preview')
        checkHighlight(portra, trigger)
        view.getByRole('button', { name: 'Download film image' })
      },
      { timeout: 10000 },
    )
    portra.parentElement!.dispatchEvent(new MouseEvent('mouseenter'))
    const portraitSlider = (await view.findByRole('slider', {
      name: 'Portra 160 intensity',
    })) as HTMLInputElement
    if (portraitSlider.valueAsNumber !== 100)
      throw Error('Portra should start at its midpoint')
    const basePortrait = preview()
    portraitSlider.value = '60'
    portraitSlider.dispatchEvent(new Event('input', { bubbles: true }))
    await waitFor(
      () => {
        if (preview() === basePortrait)
          throw Error('Expected adjusted Portra preview')
      },
      { timeout: 10000 },
    )
    portra.parentElement!.dispatchEvent(new MouseEvent('mouseleave'))
    const portrait = preview()
    trigger.click()
    await waitFor(() => {
      if (preview() === portrait) throw Error('Expected Street preview')
    })
    filmControl.dispatchEvent(new MouseEvent('mouseenter'))
    const streetSlider = (await view.findByRole('slider', {
      name: 'Street intensity',
    })) as HTMLInputElement
    if (streetSlider.valueAsNumber !== 100)
      throw Error('Street strength was lost')
    const restored = preview()
    view.getByRole('button', { name: 'Next image' }).click()
    await waitFor(() => {
      if (restored.isConnected)
        throw Error('Previous photo still cached in the viewer')
      view.getByRole('button', { name: 'Download image' })
    })
  },
}
