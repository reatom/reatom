import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    sequence: { groupOrder: 16 },
    expect: { requireAssertions: true },
    testTimeout: 5000,
    dangerouslyIgnoreUnhandledErrors: true,
    include: ['./src/**/*.test.ts'],
    browser: {
      enabled: true,
      provider: playwright(),
      headless: true,
      screenshotFailures: false,
      instances: [
        {
          name: 'lit-chromium',
          browser: 'chromium',
        },
      ],
    },
  },
})
