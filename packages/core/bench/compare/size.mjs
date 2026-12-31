import { brotliCompressSync } from 'node:zlib'

import { bundle } from './build.mjs'

const rows = {}
for (const names of [
  'atom',
  'effect',
  'wrap',
  'withAbort',
  'atom, computed, effect, wrap',
  'reatomRoute, reatomForm, withLocalStorage',
]) {
  const before = await bundle(names, true)
  const after = await bundle(names, false)
  const base = brotliCompressSync(before).length
  const current = brotliCompressSync(after).length
  rows[names] = {
    minified: Buffer.byteLength(after),
    'minified Δ': Buffer.byteLength(after) - Buffer.byteLength(before),
    base,
    current,
    'Brotli Δ': current - base,
  }
}
console.table(rows)
