// Builds examples/gallery of one commit into one file: gallery/<name>.html.
// Usage: node scripts/build-gallery-file.mjs <clean checkout of reatom at this commit> <name>
// The name is the number of the pull request, for example 1428. For a comparison, build the
// base commit first with the name 1428-before: then both pages link to each other.
// The checkout must be ready as for scripts/build-gallery.sh.
//
// htmlpreview runs scripts as classic ones and does not load modules, so the build is one IIFE.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const clone = resolve(process.argv[2])
const name = process.argv[3]
const [, pr, before] = /^(\d+)(-before)?$/.exec(name ?? '') ?? []
if (!pr) throw new Error('Name the page <number> or <number>-before')
const folder = join(import.meta.dirname, '../gallery')
const git = (...args) => execFileSync('git', ['-C', clone, ...args], { encoding: 'utf8' }).trim()
if (git('status', '--porcelain')) throw new Error('The checkout has changes')
const commit = git('rev-parse', 'HEAD')

const root = join(clone, 'examples/gallery')
const load = (path) => import(pathToFileURL(path).href)
const { build } = await load(join(root, 'node_modules/vite/dist/node/index.js'))
const { default: config } = await load(join(root, 'vite.config.js'))
const outDir = mkdtempSync(join(tmpdir(), 'gallery-file-'))
const { output } = await build({
  ...config,
  configFile: false,
  root,
  base: './',
  logLevel: 'error',
  build: {
    outDir,
    // Fonts go into the file. The test images stay out: only the development mode opens them.
    assetsInlineLimit: (file) => !file.includes('__fixtures__'),
    cssCodeSplit: false,
    rolldownOptions: { output: { format: 'iife', codeSplitting: false } },
  },
  worker: { format: 'iife' },
})
const code = output.find((file) => file.isEntry).code
const css = output.filter((file) => file.fileName.endsWith('.css')).map((file) => file.source).join('\n')

// The address of the file is in the query, and the gallery writes its own query there.
// Without this script a reload loses the preview.
const keepAddress = `for (const name of ['pushState', 'replaceState']) {
  const original = history[name].bind(history)
  const file = location.search
  history[name] = (state, title, url) =>
    url == null
      ? original(state, title)
      : original(state, title, location.origin + location.pathname + file + new URL(url, location.href).hash)
}`
const sampleFolder = readFileSync(join(folder, 'sample-folder.js'), 'utf8')
// The host also rewrites the text "<script" inside the code.
const script = (text) => `<script>${text.replace(/<(\/?script)/gi, '<\\$1')}</script>`

// Names the commit on the page, because the address names only the branch.
// The router of the gallery leaves only links with rel="external" to the browser.
const repo = 'https://github.com/reatom/reatom'
const live = (page) => `https://htmlpreview.github.io/?${repo}/blob/explore/previews/gallery/${page}.html`
const other = before ? pr : `${pr}-before`
const compared = before || existsSync(join(folder, `${other}.html`))
const note = `<p id="preview-note"><a href="${repo}/pull/${pr}">#${pr}</a> ${before ? 'before' : 'after'}, <a href="${repo}/commit/${commit}">${commit.slice(0, 8)}</a>${
  compared ? ` · <a rel="external" href="${live(other)}">Show ${before ? 'after' : 'before'}</a>` : ''
}</p>`

const file = join(folder, `${name}.html`)
writeFileSync(file, `<!DOCTYPE html>
<!-- Built from https://github.com/reatom/reatom/tree/${commit}/examples/gallery by scripts/build-gallery-file.mjs -->
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Gallery</title>
<style>${css}</style>
<style>
#preview-note { position: fixed; left: 8px; bottom: 8px; z-index: 2147483647; margin: 0; padding: 4px 8px;
  border-radius: 6px; background: #111d; color: #fff; font: 12px/1.4 system-ui, sans-serif; }
#preview-note a { color: inherit; }
</style>
</head>
<body>
<div id="app"></div>
${note}
${[keepAddress, sampleFolder, code].map(script).join('\n')}
</body>
</html>
`)
console.log(file)
