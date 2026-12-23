// From the repository root: node docs/scripts/measure-watch.mjs [--check]
// Uses the installed workspace toolchain. Entries are bundled in memory and
// never run. No published dist directories or browser globals are required.
import assert from 'node:assert/strict'
import console from 'node:console'
import { readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath, URL } from 'node:url'
import { promisify } from 'node:util'
import { brotliCompress, constants, gzip } from 'node:zlib'

import { format, resolveConfig } from 'prettier'

import { catalog } from '../src/components/watch/catalog.ts'
import {
  layers,
  packageKey,
  selectionKey,
  areaKey,
  owner,
} from '../src/components/watch/layers.ts'
import { extensions } from '../src/components/watch/relations.ts'
import { experiments, modules } from './watch-fixtures.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const output = join(root, 'docs/src/components/watch/sizes.ts')
const { build, version } = createRequire(
  join(root, 'packages/jsx/package.json'),
)('esbuild')
const toolchain = { node: process.versions.node, esbuild: version }
const core = '@reatom/core'
const telemetry = '@reatom/opentelemetry'
const peers = [
  'react',
  'react-dom',
  'preact',
  'vue',
  'solid-js',
  '@angular/core',
  'lit',
  'lit-html',
  '@preact/signals-core',
]
const adapters = [
  ...new Set(
    Object.values(extensions)
      .map((e) => e.owner)
      .filter(Boolean),
  ),
]
const sources = {
  ...Object.fromEntries(
    adapters.map((name) => [
      name,
      'packages/' + name.split('/')[1] + '/src/index.ts',
    ]),
  ),
  [core]: 'packages/core/src/index.ts',
  [telemetry]: 'packages/opentelemetry/src/index.ts',
  '@reatom/jsx': 'packages/jsx/src/index.ts',
  '@reatom/admin': 'packages/admin/src/index.ts',
  internal: 'packages/opentelemetry/src/captureEngine.ts',
}

function options(shared) {
  const alias = Object.fromEntries(
    Object.entries(sources)
      .filter(([name]) => !shared || name !== core)
      .map(([name, path]) => [name, join(root, path)]),
  )
  // @reatom/jsx exports the automatic JSX runtime from the same entry.
  alias['@reatom/jsx/jsx-runtime'] = alias['@reatom/jsx']
  return {
    absWorkingDir: root,
    alias,
    external: shared ? [core, ...peers] : peers,
    platform: 'browser',
    target: 'es2022',
    format: 'esm',
    jsx: 'automatic',
    jsxImportSource: '@reatom/jsx',
    bundle: true,
    minify: true,
    treeShaking: true,
    logOverride: { 'import-is-undefined': 'error' },
    legalComments: 'none',
    define: { 'process.env.NODE_ENV': '"production"' },
    write: false,
    metafile: true,
  }
}

// Discover real JS exports after stripping types. This also guards against
// documenting an export removed or renamed in the SDK.
const owners = new Map()
for (const [pkg, path] of Object.entries(sources)) {
  const result = await build({ ...options(false), entryPoints: [path] })
  const [{ exports }] = Object.values(result.metafile.outputs)
  for (const [key, api] of Object.entries(extensions)) {
    if (api.owner !== pkg) continue
    assert.ok(exports.includes(api.exported), key)
    owners.set(key, pkg)
  }
  for (const name of exports) {
    if (pkg === telemetry)
      assert.ok(
        Object.hasOwn(extensions, name),
        `Missing ${name} in relations.ts`,
      )
    if (adapters.includes(pkg)) continue
    if (!Object.hasOwn(extensions, name) || extensions[name].owner) continue
    assert.ok(!owners.has(name), `Ambiguous export: ${name}`)
    owners.set(name, pkg)
  }
}
assert.deepEqual(new Set(owners.keys()), new Set(Object.keys(extensions)))
assert.deepEqual(new Set(Object.keys(modules)), new Set(Object.keys(catalog)))

// Validate the semantic links separately from the retained ESM imports.
// A broken link must not silently disappear from the reverse view.
const connected = new Set()
for (const [source, api] of Object.entries(extensions)) {
  assert.ok(Object.hasOwn(catalog, api.group), source)
  const targets = new Set()
  for (const kind of [
    'requires',
    'hosts',
    'includes',
    'options',
    'integrations',
  ]) {
    for (const target of api[kind] ?? []) {
      assert.ok(owners.has(target), `Missing ${source} → ${target}`)
      assert.ok(
        target !== source && !targets.has(target),
        `Invalid or duplicated link ${source} → ${target}`,
      )
      targets.add(target)
      connected.add(source)
      connected.add(target)
    }
  }
}
assert.deepEqual(connected, new Set(owners.keys()))
assert.deepEqual(
  new Set(Object.values(extensions).map((api) => api.group)),
  new Set(Object.keys(catalog)),
)

const compressGzip = promisify(gzip)
const compressBrotli = promisify(brotliCompress)
async function measure(contents, shared) {
  const result = await build({
    ...options(shared),
    stdin: { contents, resolveDir: root },
  })
  assert.equal(result.outputFiles.length, 1)
  const [metadata] = Object.values(result.metafile.outputs)
  assert.ok(
    metadata.imports.every(
      ({ path }) =>
        (shared && path === core) ||
        peers.some((p) => path === p || path.startsWith(p + '/')),
    ),
  )
  if (shared) {
    for (const [path, input] of Object.entries(metadata.inputs)) {
      assert.ok(
        !path.startsWith('packages/core/src/') || !input.bytesInOutput,
        path,
      )
    }
  }
  const bytes = result.outputFiles[0].contents
  const gz = await compressGzip(bytes, { level: 9 })
  const br = await compressBrotli(bytes, {
    params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
  })
  return [gz.length, br.length]
}

// Reuse builds only for byte-identical input sources and Core policies.
const builds = new Map()
const tasks = []
function schedule(contents, shared) {
  const key = JSON.stringify([shared, contents])
  if (!builds.has(key)) {
    const bytes = []
    builds.set(key, bytes)
    tasks.push(async () => bytes.push(...(await measure(contents, shared))))
  }
  return builds.get(key)
}
const tracer = `import { reatomOpentelemetry as instrument } from '@reatom/opentelemetry'
  instrument({name:'watch',serviceName:'watch',captureValues:false,keepRecords:false})`
function sample(entry, contents, pkg) {
  return {
    entry,
    pkg,
    bundled: schedule(contents, false),
    shared: schedule(contents, true),
    ...(pkg && {
      traced: schedule(tracer + '\n' + contents, false),
      tracedShared: schedule(tracer + '\n' + contents, true),
    }),
  }
}
function named(names) {
  const groups = new Map()
  for (const key of names) {
    const pkg = owners.get(key)
    assert.ok(pkg, key)
    if (!groups.has(pkg)) groups.set(pkg, [])
    const exported = extensions[key].exported ?? key
    groups
      .get(pkg)
      .push(
        exported === key
          ? key
          : exported + ' as ' + key.replace(/[^a-zA-Z0-9]/g, '_'),
      )
  }
  const contents = [...groups]
    .map(([pkg, keys]) => `export { ${keys.join(', ')} } from '${pkg}'`)
    .join('\n')
  return sample(
    names.join(' + '),
    contents,
    groups.size === 1 ? [...groups.keys()][0] : 'Multiple packages',
  )
}

const samples = {}
for (const [id, names] of Object.entries(modules))
  samples['module:' + id] = named(names)
for (const name of Object.keys(extensions).sort()) samples[name] = named([name])
// Measure layer examples separately from the package slices inside a layer.
for (const [layer, ids] of Object.entries(layers)) {
  // At most three independently switchable modules share an area. Build
  // each non-empty subset once, so filters never add compressed sizes.
  for (let mask = 1; mask < 2 ** ids.length; mask++) {
    const active = ids.filter((_, i) => mask & (1 << i))
    const keys = Object.keys(extensions).filter((k) =>
      active.includes(extensions[k].group),
    )
    for (const pkg of new Set(keys.map((key) => owner(owners.get(key))))) {
      samples[selectionKey(packageKey(layer, pkg), active)] = named(
        keys.filter((key) => owner(owners.get(key)) === pkg),
      )
    }
    samples[selectionKey(areaKey(layer), active)] = named([
      ...new Set(active.flatMap((id) => modules[id])),
    ])
  }
}
const comparisons = {}
for (const [
  id,
  { label, nodes, baseline, before, entry, after },
] of Object.entries(experiments)) {
  assert.ok(
    owners.has(id) && nodes.every((name) => Object.hasOwn(modules, name)),
    id,
  )
  comparisons[id] = {
    label,
    baseline,
    nodes,
    before: sample(baseline, before),
    after: sample(entry, after),
  }
}
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (tasks.length) await tasks.shift()()
  }),
)

const source = `// Generated by node docs/scripts/measure-watch.mjs. Sizes in bytes.
export type Bytes = [gzip: number, brotli: number]
export type Sample = { entry:string; pkg?:string; bundled:Bytes; shared: Bytes; traced?:Bytes; tracedShared?:Bytes }
export type Comparison = {label:string; baseline:string; nodes:string[]; before:Sample; after:Sample}
export const toolchain = ${JSON.stringify(toolchain)}
export const samples: Record<string,Sample> = ${JSON.stringify(samples)}
export const comparisons: Record<string,Comparison> = ${JSON.stringify(comparisons)}
`
const code = await format(source, {
  ...(await resolveConfig(output)),
  // A plain TS table needs no Astro/JSDoc plugins tied to the caller's cwd.
  plugins: [],
  filepath: output,
})
if (process.argv.includes('--check')) {
  assert.ok(
    code === (await readFile(output, 'utf8')),
    'Watch sizes changed. Run node docs/scripts/measure-watch.mjs',
  )
} else {
  await writeFile(output, code)
}
console.log(
  `Watch: ${Object.keys(modules).length} modules, ${owners.size} API entries, ${Object.keys(comparisons).length} comparisons from ${builds.size} builds.`,
)
