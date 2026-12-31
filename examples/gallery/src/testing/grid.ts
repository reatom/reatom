import { top } from '@reatom/core'
import { within } from '@testing-library/dom'
import { button, heading, role, type StoryContext, text } from 'kahraman'
import { expect, waitFor } from 'storybook/test'

import { themeMode, themePack } from '../model'
import { createGalleryActor } from './actor'
import { paintedSize } from './paintedSize'

const frames = new WeakMap<HTMLElement, ReturnType<typeof top>>()

export function bindGalleryViewport(element: HTMLElement) {
  frames.set(element, top())
  return () => {
    frames.delete(element)
  }
}

const card = (file: string) => button(`Open ${file}`)
const preview = (file: string) => role('dialog', `Image preview: ${file}`)
const checkbox = (file: string) => role('checkbox', `Select ${file}`)

async function focus(element: HTMLElement) {
  element.focus()
  await expect(element).toHaveFocus()
}

export function createGridActor(context: StoryContext) {
  const actor = createGalleryActor(context)
  const seeCard = async (file: string) => {
    const photo = await actor.see(card(file).wait())
    return photo.closest<HTMLElement>('[data-selected]')!
  }
  return actor.extend((I) => ({
    async checkGalleryViewports() {
      const { page } = await import('vitest/browser')
      const { innerWidth, innerHeight } = window
      const frame = frames.get(
        context.canvasElement.querySelector<HTMLElement>(
          '[data-viewport-test]',
        )!,
      )!
      const [pack, mode] = frame.run(() => [themePack(), themeMode()] as const)
      const gallery = await I.see(role('main'))
      const controls = context.canvasElement.querySelectorAll<HTMLElement>(
        '#gallery-toolbar, #gallery-pathbar, #gallery-pathbar > div:last-child',
      )
      try {
        for (const [width, height] of [
          [320, 568],
          [390, 844],
          [568, 320],
          [768, 1024],
          [1024, 768],
          [1440, 900],
          [3840, 2160],
        ] as const) {
          await page.viewport(width, height)
          for (const appearance of Object.values(themePack.enum)) {
            frame.run(() => themePack.set(appearance))
            for (const color of ['light', 'dark'] as const) {
              frame.run(() => themeMode.set(color))
              await new Promise(requestAnimationFrame)
              await document.fonts.ready
              const label = `${appearance} ${color} at ${width}px`
              expect(gallery.clientWidth, label).toBeGreaterThan(width * 0.6)
              expect(gallery.clientHeight, label).toBeGreaterThan(height * 0.4)
              for (const control of controls) {
                expect(control.scrollWidth, label).toBeLessThanOrEqual(
                  control.clientWidth + 1,
                )
              }
            }
          }
        }
      } finally {
        frame.run(() => {
          themePack.set(pack)
          themeMode.set(mode)
        })
        await page.viewport(innerWidth, innerHeight)
      }
    },
    async seeWelcome(title: string) {
      await I.see(heading(title).wait())
      await I.see(button('Open Folder'))
    },
    async seeImageCount(count: number) {
      await I.see(text(`${count} images`).wait())
    },
    async seeResetButton() {
      await I.see(button('Reset'))
    },
    async resetOpenedFolder() {
      await I.click(button('Reset'))
    },
    async seeFolderClosed() {
      await I.dontSee(button('Reset'))
      await I.dontSee(button(/^Open .+\.\w+$/).within(role('main')))
    },
    async seeThumbnail(file: string) {
      // Initial viewport measurement can replace a grid card while its
      // thumbnail loads. Resolve the card and the image together on each try.
      const root = within(context.canvasElement)
      await waitFor(async () => {
        const card = root.getByRole('button', { name: `Open ${file}` })
        const image = within(
          card.closest<HTMLElement>('[data-selected]')!,
        ).getByRole('img', { name: file })
        await expect(image).toBeVisible()
        await expect((image as HTMLImageElement).naturalWidth).toBeGreaterThan(
          0,
        )
      })
    },
    async seeArtworkOnTransparentBackground(file: string) {
      const image = await I.see(role('img', file).within(await seeCard(file)))
      if (!(image instanceof HTMLImageElement))
        throw new Error('Expected an image')
      const ctx = new OffscreenCanvas(32, 32).getContext('2d')!
      ctx.drawImage(image, 0, 0, 32, 32)
      const pixels = ctx.getImageData(0, 0, 32, 32).data
      const alpha = pixels.filter((_, index) => index % 4 === 3)
      await expect(Math.max(...alpha)).toBeGreaterThan(0)
      await expect(Math.min(...alpha)).toBe(0)
    },
    async openPhoto(file: string) {
      // Pointer clicks pass through the photo button to its card.
      await context.userEvent.click(await seeCard(file))
    },
    async pressPhotoButton(file: string) {
      // Assistive technology dispatches the click on the button itself.
      const photo = await I.see(card(file).wait())
      photo.click()
    },
    async seeSeparateControls(file: string) {
      // WebKit can activate a nested control when it presses the outer one.
      const photo = await I.see(card(file).wait())
      for (const control of [
        checkbox(file),
        button(`Add ${file} to favorites`),
      ])
        await expect(photo).not.toContainElement(await I.see(control))
    },
    async seeCaption(file: string) {
      const photo = await seeCard(file)
      const caption = photo.querySelector<HTMLElement>('[data-name]')!
      // innerText omits spaces that the layout drops, textContent does not.
      await expect(
        Array.from(caption.children, (part) =>
          part instanceof HTMLElement ? part.innerText : '',
        ).join(''),
      ).toBe(file)
    },
    async seePreviewOf(file: string) {
      const dialog = await I.see(preview(file).wait())
      await expect(dialog).toBeVisible()
      // The decoded canvas can replace a temporary thumbnail during loading.
      await waitFor(() => {
        const image = within(dialog).getByRole('img', { name: file })
        expect(image).toBeVisible()
        paintedSize(image)
      })
    },
    async closePreview(file: string) {
      await I.click(button('Close preview').within(preview(file)))
    },
    async seeNoPreview() {
      await I.dontSee(role('dialog'))
    },
    async switchToList() {
      await I.click(button('list view').within(role('group', 'View mode')))
    },
    async switchToTable() {
      await I.click(button('table view').within(role('group', 'View mode')))
    },
    async focusRow(file: string) {
      await focus(await I.see(role('row', `Open ${file}`).wait()))
    },
    async pressSpace() {
      await I.press(' ')
    },
    async pressEnter() {
      await I.press('{Enter}')
    },
    async seeSlideshowPaused(file: string) {
      await I.see(button('Play slideshow').within(preview(file)))
      await I.dontSee(button('Pause slideshow').within(preview(file)))
    },
    async seeEmptyGrid(message: string) {
      await I.see(text(message).within(role('status')).wait())
      await I.dontSee(button(/^Open /))
    },
    async seeHiddenCaption(file: string) {
      const photo = await seeCard(file)
      await waitFor(() =>
        expect(photo.closest('[data-view-mode]')).toHaveAttribute(
          'data-density',
          'micro',
        ),
      )
      const caption = photo.querySelector('[data-caption]')
      await expect(caption).toBeInTheDocument()
      await expect(caption).not.toBeVisible()
    },
    async focusBeforeGrid() {
      await focus(await I.see(button('Before grid')))
    },
    async pressTab() {
      // Chromium needs trusted keyboard input for :focus-visible in automation.
      if (import.meta.env.TEST) {
        const { userEvent } = await import('vitest/browser')
        await userEvent.tab()
      } else {
        await context.userEvent.tab()
      }
    },
    async seeFocusedPhoto(file: string) {
      await expect(await I.see(card(file))).toHaveFocus()
    },
    async seeLoupeFor(file: string) {
      // The visual loupe is intentionally hidden from assistive technology.
      await waitFor(() => {
        const loupe = context.canvasElement.querySelector('#gallery-loupe')
        expect(loupe).toHaveAttribute('data-open', 'true')
        expect(loupe?.querySelector('[data-loupe-name]')).toHaveTextContent(
          file,
        )
        expect(loupe).toBeVisible()
      })
    },
    async focusPhoto(file: string) {
      await focus(await I.see(card(file)))
    },
    async seeHiddenControls(file: string) {
      const control = await I.see(checkbox(file))
      await expect(control).not.toBeVisible()
    },
    async seeVisibleControls(file: string) {
      const control = await I.see(checkbox(file))
      await waitFor(() =>
        expect(control.parentElement).toHaveStyle({ opacity: '1' }),
      )
      await expect(control).toBeVisible()
    },
    async selectPhoto(file: string) {
      await I.click(checkbox(file))
    },
    async focusSelectionCheckbox(file: string) {
      await focus(await I.see(checkbox(file)))
    },
    async seeUnselectedPhoto(file: string) {
      await I.dontSeeChecked(checkbox(file))
    },
    async seeSelectedPhoto(file: string) {
      await I.seeChecked(role('checkbox', `Deselect ${file}`))
      await expect(await seeCard(file)).toHaveAttribute('data-selected', 'true')
    },
    async seeSelectionCount(count: number) {
      await I.see(text(`${count} selected`).within(role('banner')))
    },
  }))
}
