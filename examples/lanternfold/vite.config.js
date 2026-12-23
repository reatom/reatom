import { defineConfig } from 'vite'

// Every .tsx file names its own JSX factory, so JSX needs no setup here.
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 900 },
})
