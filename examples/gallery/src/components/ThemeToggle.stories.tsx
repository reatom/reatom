import type { Meta, StoryObj } from '@storybook/html'

import { App } from '../App'
import { loadEmptyState } from '../shared/testSetup'
import { createAppearanceActor } from '../testing/controlsAppearance'

export default {
  title: 'Components/ThemeToggle',
  render: () => {
    loadEmptyState()
    return <App />
  },
} satisfies Meta

export const Default: StoryObj = {
  name: 'The gallery starts in dark mode with a theme toggle',
  play: async (context) => {
    const I = createAppearanceActor(context)
    await I.seeThemeToggle()
    await I.seeGalleryTheme('dark')
  },
}

export const ToggleOnClick: StoryObj = {
  name: 'Toggling the theme changes the gallery from dark to light',
  play: async (context) => {
    const I = createAppearanceActor(context)
    await I.seeGalleryTheme('dark')
    await I.toggleTheme()
    await I.seeGalleryTheme('light')
  },
}
