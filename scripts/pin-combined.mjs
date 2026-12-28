// Run from the preview checkout after building #1462 with locked dependencies.
// The public manifest contains package digests, never executable code.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const commit = process.argv[2]
if (!/^[a-f0-9]{40}$/.test(commit)) throw Error('Pass the full commit of #1462')
const packages = {}
for (const name of ['core', 'react', 'jsx', 'preact', 'solid-js', 'lit', 'opentelemetry', 'vue']) {
  const file = ['core', 'jsx'].includes(name) ? 'index' : 'browser'
  const path = join(root, 'packages', name, commit, file + '.js.gz')
  if (!existsSync(path) && name !== 'core') continue
  packages[name] = createHash('sha256').update(gunzipSync(readFileSync(path))).digest('hex')
}
writeFileSync(join(root, 'core/combined.json'), JSON.stringify({ commit, packages }, null, 2) + '\n')
