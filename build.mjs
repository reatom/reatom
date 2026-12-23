// Usage: node build.mjs <folder with esbuild in node_modules>
// Writes index.html: one file with the styles, the pictures, the app and the pinned packages.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { commit, packages } from './builds.js'
const { build } = createRequire(resolve(process.argv[2], 'package.json'))('esbuild')

/** Downloads a published package and returns its code, if the SHA-256 is right. */
async function load(name) {
  const response = await fetch(`https://pkg.pr.new/${name}@${commit}`)
  if (!response.ok) throw new Error(`${name} answered ${response.status}`)
  const tar = gunzipSync(Buffer.from(await response.arrayBuffer()))
  const text = (from, length) => tar.toString('utf8', from, from + length).split('\0')[0]
  for (let at = 0; at + 512 <= tar.length; ) {
    const size = parseInt(text(at + 124, 12), 8) || 0
    if (text(at, 100) === 'package/dist/index.js') {
      const code = tar.subarray(at + 512, at + 512 + size)
      const hash = createHash('sha256').update(code).digest('hex')
      if (hash !== packages[name]) throw new Error(`${name} has SHA-256 ${hash}, but ${packages[name]} is pinned`)
      return code.toString()
    }
    at += 512 + Math.ceil(size / 512) * 512
  }
  throw new Error(`${name} has no dist/index.js`)
}

const code = Object.fromEntries(await Promise.all(Object.keys(packages).map(async (name) => [name, await load(name)])))
const { outputFiles } = await build({
  entryPoints: [join(import.meta.dirname, 'app.tsx')],
  bundle: true, write: false, minify: true, format: 'iife', target: 'es2024', charset: 'utf8', legalComments: 'none',
  jsxFactory: 'h', jsxFragment: 'hf',
  external: ['idb-keyval'], // a dynamic import that this page never runs
  define: { COMMIT: JSON.stringify(commit) },
  plugins: [{
    name: 'pinned',
    setup(build) {
      build.onResolve({ filter: /^@reatom\// }, ({ path }) => ({ path, namespace: 'pinned' }))
      build.onLoad({ filter: /.*/, namespace: 'pinned' }, ({ path }) => ({ contents: code[path], loader: 'js' }))
    },
  }],
})
// The preview host rewrites these tags in the whole text, so they must not occur in the script.
const script = outputFiles[0].text.replace(/<(?=\/?(?:script|head)|!--)/gi, '\\x3C')
const page = readFileSync(join(import.meta.dirname, 'template.html'), 'utf8')
  .replace('/* STYLE */', () => readFileSync(join(import.meta.dirname, 'style.css'), 'utf8'))
  .replace('/* SCRIPT */', () => script)
writeFileSync(join(import.meta.dirname, 'index.html'), page)
console.log(`index.html: ${(page.length / 1024).toFixed(0)} kB`)
