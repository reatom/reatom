import type { Meta, StoryObj } from '@storybook/html'

import { mockFolderTree } from '../__fixtures__/mockData'
import { StoryWrapper } from '../shared/StoryWrapper'
import { loadGalleryState } from '../shared/testSetup'
import { createAppearanceActor } from '../testing/controlsAppearance'
import { settingsPanelOpen } from './panelState'
import { SettingsPanel } from './SettingsPanel'

function renderSettings(pack: 'paper' | 'cartoon', mode: 'light' | 'dark') {
  loadGalleryState({ tree: mockFolderTree })
  settingsPanelOpen.set(true)
  return (
    <StoryWrapper pack={pack} mode={mode}>
      <SettingsPanel />
    </StoryWrapper>
  )
}

export default { title: 'Components/SettingsPanel' } satisfies Meta

export const OpenWithDefaults: StoryObj = {
  name: 'Settings start with medium spacing and file sizes hidden',
  render: () => renderSettings('paper', 'light'),
  play: async (context) => {
    const I = createAppearanceActor(context)
    await I.seeSettings()
    await I.seeGridGap('medium')
    await I.seeSwitch('Show File Sizes', false)
    await I.seeSwitch('Wrap at Folder Ends', true)
    await I.seeSwitch('Keep Zoom While Navigating', false)
    await I.seeSwitch('Show Folder Scrubber', true)
  },
}

export const ThumbnailCacheLimit: StoryObj = {
  name: 'Thumbnail cache starts at 200 MB and can be adjusted',
  render: () => renderSettings('paper', 'light'),
  play: async (context) => {
    const I = createAppearanceActor(context)
    await I.seeSettings()
    await I.seeThumbnailCacheLimit(200)
    // Native range inputs need a trusted key event to change their value.
    if (import.meta.env.TEST) {
      await I.increaseThumbnailCacheLimit()
      await I.seeThumbnailCacheLimit(210)
    }
  },
}

const playCartoonControlStates: NonNullable<StoryObj['play']> = async (
  context,
) => {
  const I = createAppearanceActor(context)
  await I.seeSettings()
  await I.seeGridGap('medium')
  await I.seeSwitch('Show File Sizes', false)
  // Only the browser runner can move the native pointer to trigger CSS :hover.
  if (import.meta.env.TEST) {
    await I.seeGridGapHoverFeedback('large')
    await I.seeGridGapHoverFeedback('medium')
    await I.seeSwitchHoverFeedback('Show File Sizes')
  }
  await I.seeGridGapFocusRing('small')
}

export const CartoonLightControlStates: StoryObj = {
  name: 'Cartoon light shows feedback on gap choices and switches',
  render: () => renderSettings('cartoon', 'light'),
  play: playCartoonControlStates,
}

export const CartoonDarkControlStates: StoryObj = {
  name: 'Cartoon dark shows feedback on gap choices and switches',
  render: () => renderSettings('cartoon', 'dark'),
  play: playCartoonControlStates,
}
