import { afterEach } from 'vitest'
import { page } from 'vitest/browser'

// Chromium already captures failures. Keep bulk screenshots opt-in for review.
if (import.meta.env.VITE_GALLERY_SCREENSHOTS === '1') {
  afterEach(async () => {
    await page.screenshot()
  })
}
