import type { StorybookConfig } from '@storybook/html-vite'

import viteConfig from '../vite.config.js'

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  addons: ['@storybook/addon-vitest', '@storybook/addon-a11y'],
  framework: '@storybook/html-vite',
  async viteFinal(config) {
    const { mergeConfig } = await import('vite')
    return mergeConfig(config, {
      define: process.env.VITEST
        ? { 'import.meta.env.TEST': JSON.stringify(true) }
        : {},
      oxc: viteConfig.oxc,
      optimizeDeps: {
        include: [
          '@testing-library/dom',
          'storybook/test',
          'kahraman',
          'kahraman/preview',
        ],
      },
    })
  },
}

export default config
