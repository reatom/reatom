import { button, role, type StoryContext, text } from 'kahraman'
import { expect } from 'storybook/test'

import {
  assertFocusVisible,
  assertHoverChangesPaint,
} from '../design-system/testing/paint'
import { createGalleryActor } from './actor'

const settings = role('dialog', 'Settings')
const gap = (name: string) => button(name).within(settings)
const toggle = button('Toggle theme')
const cacheLimit = role('slider', 'Thumbnail cache').within(settings)

export function createAppearanceActor(context: StoryContext) {
  return createGalleryActor(context).extend((I) => ({
    async seeSettings() {
      await I.see(role('heading', 'Settings').within(settings.wait()))
    },
    async seeThumbnailCacheLimit(mb: number) {
      const slider = await I.see(cacheLimit)
      slider.scrollIntoView({ block: 'center' })
      await expect(slider).toHaveValue(String(mb))
      await I.see(text(`${mb} MB`).within(settings))
    },
    async increaseThumbnailCacheLimit() {
      const { userEvent } = await import('vitest/browser')
      const slider = await I.see(cacheLimit)
      slider.focus()
      await userEvent.keyboard('{ArrowRight}')
    },
    async seeGridGap(name: string) {
      await I.seeAttribute(gap(name), 'aria-pressed', 'true')
    },
    async seeSwitch(name: string, checked: boolean) {
      await I.seeAttribute(
        role('switch', name).within(settings),
        'aria-checked',
        String(checked),
      )
    },
    async seeGridGapHoverFeedback(name: string) {
      await assertHoverChangesPaint(await I.see(gap(name)))
    },
    async seeSwitchHoverFeedback(name: string) {
      await assertHoverChangesPaint(
        await I.see(role('switch', name).within(settings)),
      )
    },
    async seeGridGapFocusRing(name: string) {
      await assertFocusVisible(await I.see(gap(name)))
    },
    async seeThemeToggle() {
      await expect(await I.see(toggle)).toBeVisible()
    },
    async toggleTheme() {
      await I.click(toggle)
    },
    async seeGalleryTheme(mode: 'light' | 'dark') {
      const main = await I.see(role('main'))
      await expect(main.closest('[data-theme-mode]')).toHaveAttribute(
        'data-theme-mode',
        mode,
      )
      const background = getComputedStyle(main).backgroundColor
      const channels = background.match(/^rgb\((\d+), (\d+), (\d+)\)$/)
      if (!channels)
        throw new Error(
          `Expected an opaque gallery background, got ${background}`,
        )
      const [, r, g, b] = channels.map(Number)
      const brightness = 0.299 * r + 0.587 * g + 0.114 * b
      await expect(brightness > 128 ? 'light' : 'dark').toBe(mode)
    },
  }))
}
