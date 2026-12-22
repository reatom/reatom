import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig, mergeConfig } from 'vitest/config'

import viteConfig from './vite.config.js'

const dir = dirname(fileURLToPath(import.meta.url))

export default mergeConfig(
  viteConfig,
  defineConfig({
    define: {
      'import.meta.env.TEST': JSON.stringify(true),
    },
    test: {
      testTimeout: 5000,
      projects: [
        {
          test: {
            name: 'unit',
            setupFiles: [join(dir, 'src/shared/unitSetup.ts')],
            include: ['./src/**/*.test.ts'],
            exclude: [
              './src/**/*.stories.*',
              './src/**/*.fixtures-*.test.ts',
              './.storybook/**',
            ],
            environment: 'node',
          },
        },
        {
          test: {
            name: 'fixtures-a',
            include: ['./src/**/*.fixtures-a.test.ts'],
            environment: 'node',
            testTimeout: 30_000,
          },
        },
        {
          test: {
            name: 'fixtures-b',
            include: ['./src/**/*.fixtures-b.test.ts'],
            environment: 'node',
            testTimeout: 60_000,
          },
        },
        {
          test: {
            name: 'fixtures-c',
            include: ['./src/**/*.fixtures-c.test.ts'],
            environment: 'node',
            testTimeout: 120_000,
          },
        },
        {
          extends: true,
          plugins: [
            storybookTest({
              configDir: join(dir, '.storybook'),
              storybookScript: 'npm run storybook -- --no-open',
            }),
          ],
          test: {
            name: 'storybook',
            // A single story can decode four 54 MP originals. Keep browser
            // journeys out of the fixture pool and bound simultaneous decodes.
            sequence: { groupOrder: 1 },
            maxWorkers: 2,
            testTimeout: 30_000,
            exclude: ['./src/**/*.test.ts'],
            browser: {
              enabled: true,
              provider: playwright({
                contextOptions: process.env.RECORD_DIR
                  ? { recordVideo: { dir: process.env.RECORD_DIR } }
                  : {},
              }),
              headless: true,
              instances: [{ browser: 'chromium' }],
            },
            setupFiles: [join(dir, '.storybook/vitest.setup.ts')],
          },
        },
      ],
    },
  }),
)
