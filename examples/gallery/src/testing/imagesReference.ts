import { waitFor, within } from '@testing-library/dom'
import { button, role, type StoryContext, text } from 'kahraman'
import { expect as storyExpect } from 'storybook/test'

import { createImageActor } from './images'

export function createReferenceActor(context: StoryContext) {
  return createImageActor(context).extend((I) => ({
    async seeSharpThumbnails(count: number, minLongEdge: number) {
      await I.see(text(`${count} images`).wait())
      const gallery = await I.see(role('main'))
      await waitFor(
        () => {
          const thumbnails = gallery.querySelectorAll('img')
          if (thumbnails.length !== count)
            throw new Error(
              `Expected ${count} thumbnails, found ${thumbnails.length}`,
            )
          for (const thumbnail of thumbnails) {
            if (
              !thumbnail.complete ||
              Math.max(thumbnail.naturalWidth, thumbnail.naturalHeight) <
                minLongEdge
            ) {
              throw new Error(
                `${thumbnail.alt} decoded at ${thumbnail.naturalWidth} × ${thumbnail.naturalHeight}`,
              )
            }
          }
        },
        { timeout: 10000 },
      )
    },
    async seeFittedPhotoFocused(file: string) {
      // Reset changes the transform immediately, then replaces the original
      // with a fitted canvas and focuses it on the next animation frame.
      const panel = await I.see(role('dialog', `Image preview: ${file}`))
      await waitFor(
        () => {
          const image = within(panel).getByRole('img', { name: file })
          if (
            !(image instanceof HTMLCanvasElement) ||
            document.activeElement !== image
          )
            throw new Error(`Waiting for the fitted ${file} to receive focus`)
        },
        { timeout: 10000 },
      )
    },
    async focusResetZoom() {
      const reset = await I.see(button('Reset zoom').within(role('dialog')))
      reset.focus()
      await storyExpect(reset).toHaveFocus()
    },
    async matchScreenshotAt(name: string, width: number, height: number) {
      const [{ page }, { expect }] = await Promise.all([
        import('vitest/browser'),
        import('vitest'),
      ])
      const { innerWidth, innerHeight } = window
      try {
        await page.viewport(width, height)
        await expect(
          page.elementLocator(context.canvasElement),
        ).toMatchScreenshot(name)
      } finally {
        await page.viewport(innerWidth, innerHeight)
      }
    },
  }))
}
