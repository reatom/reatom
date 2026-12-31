import { waitFor, within } from '@testing-library/dom'
import { button, role, type StoryContext } from 'kahraman'
import { expect } from 'storybook/test'

import { createGridActor } from './grid'

const SIDE = 64

/** Reads any picture at one small size, so different resolutions compare. */
async function readPixels(source: ImageBitmapSource) {
  const bitmap = await createImageBitmap(source, {
    resizeWidth: SIDE,
    resizeHeight: SIDE,
    resizeQuality: 'high',
  })
  const canvas = new OffscreenCanvas(SIDE, SIDE)
  const context = canvas.getContext('2d')!
  context.drawImage(bitmap, 0, 0)
  return context.getImageData(0, 0, SIDE, SIDE).data
}

function averageDifference(a: Uint8ClampedArray, b: Uint8ClampedArray) {
  let sum = 0
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i]! - b[i]!)
  return sum / a.length
}

export function createEditingActor(context: StoryContext) {
  const root = within(context.canvasElement)
  const editor = role('dialog', 'Edit photo')
  const sliderElement = (name: string) =>
    root.getByRole<HTMLInputElement>('slider', { name })
  let remembered: Uint8ClampedArray

  const screenPixels = async () => {
    const picture = await waitFor(() => {
      const canvas = context.canvasElement.querySelector<HTMLCanvasElement>(
        '#lightbox-print canvas',
      )
      if (!canvas) throw new Error('The photo is not drawn yet')
      return canvas
    })
    return readPixels(picture)
  }
  const thumbnailPixels = (file: string) => {
    const image = root
      .getByRole('button', { name: `Open ${file}` })
      .closest('[data-selected]')
      ?.querySelector('img')
    if (!image?.complete || !image.naturalWidth)
      throw new Error(`No thumbnail of ${file}`)
    return readPixels(image)
  }

  return createGridActor(context).extend((I) => ({
    async openEditor(file: string) {
      // The button waits until the file is known to be a still picture.
      const edit = await I.see(button('Edit photo').wait())
      await waitFor(() => expect(edit).toBeEnabled())
      await I.click(button('Edit photo'))
      await I.see(editor.wait())
      await I.see(role('slider', 'Exposure').within(editor))
      await I.seePreviewOf(file)
    },
    /** Moves the slider through every value on the way, like a pointer does. */
    async drag(name: string, value: number) {
      const slider = sliderElement(name)
      const from = slider.valueAsNumber
      slider.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      for (let step = 1; step <= 5; step++) {
        slider.valueAsNumber = Math.round(from + ((value - from) * step) / 5)
        slider.dispatchEvent(new InputEvent('input', { bubbles: true }))
      }
      slider.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
    },
    /** Only a real key press moves a native slider. */
    async pressKeys(...keys: string[]) {
      const { userEvent } = await import('vitest/browser')
      for (const key of keys) await userEvent.keyboard(key)
    },
    /** The browser wants a real press for fullscreen. */
    async enterFullscreen() {
      const { page } = await import('vitest/browser')
      await page.getByRole('button', { name: 'Enter fullscreen' }).click()
    },
    async resetEdits() {
      await I.click(button('Reset').within(editor))
    },
    async seeFocusedSlider(name: string) {
      await waitFor(() => expect(sliderElement(name)).toHaveFocus())
    },
    async seeSliderOnTop(name: string) {
      await waitFor(() => {
        const slider = sliderElement(name)
        const { x, y, width, height } = slider.getBoundingClientRect()
        const top = document.elementFromPoint(x + width / 2, y + height / 2)
        expect(top).toBe(slider)
      })
    },
    async seeNoFullscreen() {
      await waitFor(() => expect(document.fullscreenElement).toBe(null))
    },
    async seeSlider(name: string, value: number) {
      await waitFor(() => expect(sliderElement(name).valueAsNumber).toBe(value))
    },
    async rememberPicture() {
      remembered = await screenPixels()
    },
    async focusCropFrame() {
      const frame = await I.see(role('group', 'Crop frame').wait())
      // A picture that has just appeared takes the focus in the next frame.
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      frame.focus()
    },
    async seeCropFrameFocused() {
      await expect(await I.see(role('group', 'Crop frame'))).toHaveFocus()
    },
    async seePictureRatio(ratio: number) {
      await waitFor(() => {
        const canvas = context.canvasElement.querySelector<HTMLCanvasElement>(
          '#lightbox-print canvas',
        )!
        expect(canvas.width / canvas.height).toBeCloseTo(ratio, 1)
      })
    },
    async seePictureChanged() {
      await waitFor(async () =>
        expect(
          averageDifference(remembered, await screenPixels()),
        ).toBeGreaterThan(8),
      )
    },
    async seePictureAsRemembered() {
      await waitFor(async () =>
        expect(averageDifference(remembered, await screenPixels())).toBe(0),
      )
    },
    async seeThumbnailLikePicture(file: string) {
      const expected = await screenPixels()
      await waitFor(
        async () =>
          expect(
            averageDifference(expected, await thumbnailPixels(file)),
          ).toBeLessThan(4),
        { timeout: 5000 },
      )
    },
    /** A canvas or a thumbnail would show only one frame of the file. */
    async seeMovingPicture(file: string) {
      const print =
        context.canvasElement.querySelector<HTMLElement>('#lightbox-print')!
      await waitFor(
        async () => {
          const picture = within(print).getByAltText<HTMLImageElement>(file)
          const { type } = await (await fetch(picture.src)).blob()
          expect(type).toBe('image/png')
        },
        { timeout: 5000 },
      )
      await expect(print.querySelector('canvas')).toBe(null)
    },
    async rememberThumbnail(file: string) {
      remembered = await waitFor(() => thumbnailPixels(file))
    },
    async seeThumbnailChanged(file: string) {
      await waitFor(
        async () =>
          expect(
            averageDifference(remembered, await thumbnailPixels(file)),
          ).toBeGreaterThan(8),
        { timeout: 5000 },
      )
    },
    async seeThumbnailAsRemembered(file: string) {
      await waitFor(
        async () =>
          expect(
            averageDifference(remembered, await thumbnailPixels(file)),
          ).toBeLessThan(1),
        { timeout: 5000 },
      )
    },
    async download(label = 'Download image') {
      const click = HTMLAnchorElement.prototype.click
      const saved = Promise.withResolvers<{ name: string; blob: Blob }>()
      HTMLAnchorElement.prototype.click = function () {
        fetch(this.href)
          .then((response) => response.blob())
          .then((blob) => saved.resolve({ name: this.download, blob }))
      }
      try {
        await I.click(button(label))
        return await saved.promise
      } finally {
        HTMLAnchorElement.prototype.click = click
      }
    },
    async seeFileLikePicture(blob: Blob) {
      await expect(
        averageDifference(await screenPixels(), await readPixels(blob)),
      ).toBeLessThan(1.5)
    },
  }))
}
