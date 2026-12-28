// Run after npx tsdown in packages/core and in the adapter with the frozen lockfile.
// Usage: node scripts/bundle-adapter.mjs <checkout> <full commit> solid-js|lit|preact|react|opentelemetry|vue
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'

const [checkout, commit, adapter] = process.argv.slice(2)
const root = join(import.meta.dirname, '..')
const cwd = resolve(checkout, 'packages', adapter)
const entries = {
  vue: `export { createApp, h, nextTick, effectScope, createSSRApp } from 'vue'
    export { renderToString } from 'vue/server-renderer'
    export * from './dist/index.js'`,
  opentelemetry: `export { reatomOpentelemetry, withOTLP, withBrowserErrors, withBrowserNetworkMonkeypatch, withBrowserActions } from './dist/index.js'`,
  react: `export { default as React } from 'react'
    export { createRoot } from 'react-dom/client'
    export * as reatomReact from './dist/index.js'`,
  'solid-js': `export { useAtom, reatomContext } from './dist/index.js'
    export { createComponent } from 'solid-js'
    export { render, insert } from 'solid-js/web'`,
  lit: `export { watch, withReatomElement } from './dist/index.js'
    export { LitElement } from 'lit'
    export { html, render as renderLit } from 'lit/html.js'`,
  preact: `export { useWrap, reatomContext } from './dist/index.js'
    export { h, render, render as renderPreact } from 'preact'
    export { toPreact } from './dist/signal.js'
    import '@preact/signals'`,
}
if (!/^[0-9a-f]{40}$/.test(commit) || !Object.hasOwn(entries, adapter)) throw Error('Invalid arguments')

// Combined builds have their own core. Adapter-only commits share the base.
const base = '9c358a144a2532f6cb6e10d5f80045bde9dfa246'
const corePath = (sha) => join(root, 'packages/core', sha, 'index.js.gz')
const core = gunzipSync(readFileSync(existsSync(corePath(commit)) ? corePath(commit) : corePath(base)))
if (!core.equals(readFileSync(join(checkout, 'packages/core/dist/index.js')))) {
  throw Error('The adapter has a different core build')
}

// The adapter and its demo must use the same instance of the UI library.
// The iframe supplies its separately verified @reatom/core through the import map.
const bundle = execFileSync('pnpm', [
  'dlx', 'esbuild@0.28.2', '--bundle', '--format=esm', '--platform=browser',
  ...(adapter === 'vue' ? [
    '--define:__VUE_OPTIONS_API__=true',
    '--define:__VUE_PROD_DEVTOOLS__=false',
    '--define:__VUE_PROD_HYDRATION_MISMATCH_DETAILS__=false',
  ] : []),
  '--external:@reatom/core', '--minify', '--legal-comments=inline',
], { cwd, input: entries[adapter], encoding: 'utf8' })
const deps = {
  opentelemetry: [], // The selected exports import only @reatom/core.
  lit: ['lit', 'lit-html', 'lit-element', '@lit/reactive-element'],
  react: ['react', 'react-dom', 'scheduler'],
}[adapter] ?? [adapter]
const notices = deps.map((dep) => {
  const modules = dirname(realpathSync(join(cwd, 'node_modules', adapter === 'react' ? 'react-dom' : adapter)))
  const dir = join(modules, dep)
  const { version } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  return `/*! ${dep} ${version}\n${readFileSync(join(dir, 'LICENSE'), 'utf8')} */`
})
const code = [...notices, bundle].join('\n')
const file = join('packages', adapter, commit, 'browser.js.gz')
mkdirSync(dirname(join(root, file)), { recursive: true })
writeFileSync(join(root, file), gzipSync(code, { level: 9 }))
console.log(file, createHash('sha256').update(code).digest('hex'))
