import type { Meta, StoryObj } from '@storybook/html'
import { button, role } from 'kahraman'
import { expect } from 'storybook/test'

import { Button } from '../design-system'
import { themeMode, themePack } from '../models/preferences'
import { createGalleryActor } from '../testing/actor'
import { StoryWrapper } from './StoryWrapper'

export default { title: 'Shared/StoryWrapper' } satisfies Meta

export const ExplicitThemeDoesNotMutatePreferences: StoryObj = {
  render: () => {
    themePack.setPaper()
    themeMode.setDark()
    return (
      <div>
        <output aria-label="Gallery theme">
          {() => `${themePack()} ${themeMode()}`}
        </output>
        <StoryWrapper pack="bauhaus" mode="light">
          <Button label="Bauhaus specimen" onClick={() => {}} />
        </StoryWrapper>
      </div>
    )
  },
  play: async (context) => {
    const I = createGalleryActor(context).extend((I) => ({
      async seeSpecimenTheme(pack: string, mode: string) {
        const specimen = await I.see(button('Bauhaus specimen'))
        const root = specimen.closest('[data-theme-pack]')
        await expect(root).toHaveAttribute('data-theme-pack', pack)
        await expect(root).toHaveAttribute('data-theme-mode', mode)
      },
      async seeGalleryTheme(theme: string) {
        const current = await I.see(role('status', 'Gallery theme'))
        await expect(current.textContent).toBe(theme)
      },
    }))
    await I.seeSpecimenTheme('bauhaus', 'light')
    await I.seeGalleryTheme('paper dark')
  },
}
