import type { Meta, StoryObj } from '@storybook/html'
import { button } from 'kahraman'

import { StoryWrapper } from '../../shared/StoryWrapper'
import { createGalleryActor } from '../../testing/actor'
import { Button } from '../controls/Button'
import { ChoiceButton } from '../controls/ChoiceButton'
import { Switch } from '../controls/Switch'
import { assertHoverChangesPaint } from '../testing/paint'
import { THEME_PACKS } from './registry'

const meta: Meta = {
  title: 'Design System/ThemeMatrix',
}

export default meta

type Story = StoryObj

export const AllPacksAndModes: Story = {
  render: () => (
    <div css="display: grid; gap: 24px;">
      {THEME_PACKS.flatMap((pack) =>
        (['light', 'dark'] as const).map((mode) => (
          <StoryWrapper pack={pack.value} mode={mode}>
            <section
              aria-label={`${pack.label} ${mode}`}
              css="display: flex; flex-wrap: wrap; gap: 8px; align-items: center;"
            >
              <Button
                label={`${pack.value} ${mode} action`}
                onClick={() => {}}
              />
              <ChoiceButton
                label={`${pack.value} ${mode} choice`}
                selected={() => false}
                onClick={() => {}}
              />
              <ChoiceButton
                label={`${pack.value} ${mode} selected`}
                selected={() => true}
                onClick={() => {}}
              />
              <ChoiceButton
                label={`${pack.value} ${mode} viewer`}
                selected={() => false}
                surface="viewer"
                onClick={() => {}}
              />
              <Switch
                label={`${pack.value} ${mode} switch`}
                checked={() => false}
                onToggle={() => {}}
              />
            </section>
          </StoryWrapper>
        )),
      )}
    </div>
  ),
  play: async (context) => {
    const I = createGalleryActor(context).extend((I) => ({
      async seeHoverFeedback(label: string) {
        await assertHoverChangesPaint(await I.see(button(label)))
      },
    }))
    for (const pack of THEME_PACKS) {
      for (const mode of ['light', 'dark']) {
        const choice = `${pack.value} ${mode} choice`
        const selected = `${pack.value} ${mode} selected`
        await I.see(button(choice).options({ pressed: false }))
        await I.see(button(selected).options({ pressed: true }))
        if (import.meta.env.TEST) {
          await I.seeHoverFeedback(choice)
          await I.seeHoverFeedback(selected)
        }
      }
    }
  },
}
