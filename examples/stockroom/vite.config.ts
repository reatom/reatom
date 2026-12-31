import { defineConfig, type Plugin } from 'vite'

import { handle } from './server/http.ts'

/** The server of the example is plain `node:http`. Vite only lends it a port. */
const server: Plugin = {
  name: 'stockroom-server',
  configureServer: ({ middlewares }) => void middlewares.use('/sync', handle),
  configurePreviewServer: ({ middlewares }) =>
    void middlewares.use('/sync', handle),
}

export default defineConfig({
  plugins: [server],
  oxc: {
    jsx: {
      runtime: 'classic',
      pragma: 'h',
      pragmaFrag: 'hf',
      throwIfNamespace: false,
    },
    jsxInject: `import { h, hf } from "@reatom/jsx"`,
  },
})
