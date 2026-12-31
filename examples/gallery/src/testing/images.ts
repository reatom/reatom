import { waitFor, within } from '@testing-library/dom'
import { button, role, type StoryContext } from 'kahraman'
import { expect, userEvent } from 'storybook/test'

import { largeFixtureEntries } from '../__fixtures__/fixtureLoader'
import { assertHoverChangesPaint } from '../design-system/testing/paint'
import { createGalleryActor } from './actor'
import { paintedSize } from './paintedSize'

const dialog = (file: string) => role('dialog', `Image preview: ${file}`)
const control = (label: string | RegExp) => button(label).within(role('dialog'))

function nextFrame() {
  return new Promise<number>((resolve) => requestAnimationFrame(resolve))
}

function assertSharpFit(image: HTMLElement, file: string) {
  const [width, height] = paintedSize(image)
  const rect = image.getBoundingClientRect()
  const dpr = Math.min(3, Math.max(1, devicePixelRatio))
  const source =
    file === 'Landscape_1.jpg'
      ? { width: 1800, height: 1200 }
      : largeFixtureEntries.find((entry) => entry.name === file)
  if (!source) throw new Error(`Missing dimensions for ${file}`)
  if (
    !rect.width ||
    !rect.height ||
    Math.abs(rect.width - image.offsetWidth) > 1 ||
    width < Math.min(source.width, Math.floor(rect.width * dpr)) ||
    height < Math.min(source.height, Math.floor(rect.height * dpr))
  ) {
    throw new Error(
      `${file}: ${width} × ${height} does not fill ${rect.width} × ${rect.height} at ${dpr}×`,
    )
  }
}

export function createImageActor(context: StoryContext) {
  let selected: HTMLElement
  const root = within(context.canvasElement)
  const preview = (file: string) =>
    within(
      root.getByRole('dialog', { name: `Image preview: ${file}` }),
    ).getByRole('img', { name: file })

  return createGalleryActor(context).extend((I) => ({
    async seePreviewOf(file: string) {
      const panel = await I.see(dialog(file).wait())
      await I.see(button('Close preview').within(panel))
      await I.see(role('slider', 'Folder position').within(panel))
    },
    async rememberSelectedThumbnail(file: string) {
      selected = await I.see(control(`View ${file}`).options({ current: true }))
    },
    async seeSameThumbnailUnselected(file: string) {
      const thumbnail = await I.see(control(`View ${file}`))
      await expect(thumbnail).toBe(selected)
      await expect(thumbnail).not.toHaveAttribute('aria-current')
    },
    async seeSelectedThumbnail(file: string) {
      const thumbnail = await I.see(
        control(`View ${file}`).options({ current: true }),
      )
      await expect(thumbnail).not.toBe(selected)
      await I.seeNumberOfElements(
        button().options({ current: true }).within(role('dialog')).all(),
        1,
      )
    },
    async seeCopySizes() {
      const copy = await I.see(control('Copy image'))
      await expect(copy).toHaveAttribute('aria-disabled', 'true')
      await expect(copy).not.toHaveAttribute('disabled')
      await expect(copy).toHaveAccessibleDescription(/Download original/)
      copy.focus()
      await expect(copy).toHaveFocus()
      await userEvent.keyboard('{Enter}')
      await expect(copy).toHaveAccessibleName('Copy image')
      const download = await I.see(control('Download original JPEG').wait())
      await userEvent.keyboard('{Escape}')
      await expect(copy).toHaveFocus()
      const { page } = await import('vitest/browser')
      await page.elementLocator(copy).hover()
      const compact = await I.see(
        control(/^Copy PNG up to 2560px \(~[\d.]+ MB\)$/).wait(),
      )
      const fourK = await I.see(
        control(/^Copy PNG up to 4K \(~[\d.]+ MB\)$/).wait(),
      )
      const fullHD = await I.see(
        control(/^Copy PNG up to FullHD \(~[\d.]+ MB\)$/).wait(),
      )
      await expect(copy.title).toMatch(/4K \(~[\d.]+ MB\)/)
      for (const option of [fourK, compact, fullHD, download]) {
        const style = getComputedStyle(option)
        const rest = style.backgroundColor
        const text = style.color
        await expect(rest).toMatch(/^rgb\(/)
        await expect(text).not.toBe(rest)
        await page.elementLocator(option).hover()
        await expect(style.backgroundColor).not.toBe(rest)
        await expect(style.backgroundColor).not.toMatch(/rgba|\//)
        await expect(style.color).toBe(text)
      }
      await expect(fullHD).toBeVisible()
      await expect(fullHD.getBoundingClientRect().top).toBeGreaterThan(
        fourK.getBoundingClientRect().bottom,
      )
    },
    async seeHoverFeedback(label: string) {
      await assertHoverChangesPaint(await I.see(control(label)))
    },
    nextPhoto: () => I.click(control('Next image')),
    zoomIn: () => I.click(control('Zoom in')),
    resetZoom: () => I.click(control('Reset zoom')),
    async zoomToMaximum() {
      // Six clicks at 1.5× reach the 10× cap. At this scale the desktop
      // lightbox requests all 9183 source pixels, even on a 1× display.
      for (let click = 0; click < 6; click++) await I.click(control('Zoom in'))
    },
    async seeSharpFit(file: string) {
      await I.see(dialog(file).wait())
      // The sized decode replaces the thumbnail in place without a status.
      await waitFor(() => assertSharpFit(preview(file), file), {
        timeout: 10000,
      })
      await expect(preview(file)).toBeVisible()
    },
    async seeOriginalResolution(file: string) {
      const fixture = largeFixtureEntries.find((entry) => entry.name === file)
      if (!fixture) throw new Error(`Missing fixture ${file}`)
      await waitFor(
        () => {
          const [width, height] = paintedSize(preview(file))
          if (width !== fixture.width || height !== fixture.height) {
            throw new Error(
              `${file}: expected ${fixture.width} × ${fixture.height}, got ${width} × ${height}`,
            )
          }
        },
        { timeout: 10000 },
      )
      await expect(preview(file)).toBeVisible()
    },
    async seeLargerPhoto(file: string, factor: number) {
      const image = preview(file)
      await expect(
        image.getBoundingClientRect().width / image.offsetWidth,
      ).toBeCloseTo(factor, 1)
    },
    async seeDecodedThumbnail(file: string) {
      const thumbnail = await I.see(control(`View ${file}`))
      await waitFor(() => {
        const image = thumbnail.querySelector('img')
        if (!image?.complete || !image.naturalWidth)
          throw new Error(`No filmstrip preview for ${file}`)
      })
    },
    async nextPhotoWithoutBlankFrame(file: string) {
      // Start at the native press. Waiting for the actor to finish can miss
      // the first paint, especially during paced Storybook playback.
      const next = await I.see(control('Next image'))
      let frame = 0
      let failure: unknown
      let paints = 0
      const observe = () => {
        frame = requestAnimationFrame(() => {
          try {
            const image = preview(file)
            if (
              !image.checkVisibility({
                opacityProperty: true,
                visibilityProperty: true,
              })
            ) {
              throw new Error(`${file} disappeared during navigation`)
            }
            paintedSize(image)
            paints++
            observe()
          } catch (error) {
            failure = error
          }
        })
      }
      next.addEventListener('mousedown', observe, { once: true })
      try {
        await I.click(control('Next image'))
        await nextFrame()
        // Keep watching every frame until the replacement reaches fit quality.
        await waitFor(
          () => {
            if (!failure) assertSharpFit(preview(file), file)
          },
          { timeout: 10000 },
        )
        if (failure) throw failure
        await expect(paints).toBeGreaterThan(0)
      } finally {
        next.removeEventListener('mousedown', observe)
        cancelAnimationFrame(frame)
      }
    },
    async seeBothObserversSettleBelow(limit: number) {
      const a = Number(
        await I.grabTextFrom(role('status', 'Viewport A readings')),
      )
      const b = Number(
        await I.grabTextFrom(role('status', 'Viewport B readings')),
      )
      await expect(a).toBeGreaterThan(0)
      await expect(b).toBeGreaterThan(0)
      await expect(a + b).toBeLessThan(limit)
    },
    async seeNextFrameWithin(milliseconds: number) {
      const start = performance.now()
      await nextFrame()
      await expect(performance.now() - start).toBeLessThan(milliseconds)
    },
  }))
}
