import { createHash } from 'node:crypto'
import { globSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    {
      name: 'winamp-offline',
      apply: 'build',
      writeBundle({ dir }, bundle) {
        const worker = readFileSync(new URL('./sw.js', import.meta.url), 'utf8')
        const files = [
          ...Object.keys(bundle),
          ...globSync('*.{webmanifest,png,svg}', { cwd: dir }),
        ].sort()
        const hash = createHash('sha256').update(worker)
        const assets = files.map((file) => {
          const bytes = readFileSync(join(dir, file))
          hash.update(file).update(bytes)
          const integrity =
            'sha256-' + createHash('sha256').update(bytes).digest('base64')
          return [file, integrity]
        })
        writeFileSync(
          join(dir, 'sw.js'),
          `const version = '${hash.digest('hex')}'\n` +
            `const assets = ${JSON.stringify(assets)}\n` +
            worker,
        )
      },
    },
  ],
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
