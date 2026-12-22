import { defineConfig } from 'vite'

// JSX needs no setup: `jsxImportSource` in tsconfig.json is enough.
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 900 },
})
