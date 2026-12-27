#!/bin/sh
# Run after building core and this package.
set -eu
cd "$(dirname "$0")"
dir=$(mktemp -d)
pnpm pack --pack-destination "$dir"
pkg="$dir/node_modules/@reatom/preact"
mkdir -p "$pkg"
tar -xzf "$dir"/*.tgz -C "$pkg" --strip-components=1

# Give the packed adapter only its required peers from the workspace.
node - "$dir" <<'JS'
const { mkdirSync, symlinkSync } = require('node:fs')
const { dirname, resolve } = require('node:path')
const modules = resolve(process.argv[2], 'node_modules')
const { peerDependencies, peerDependenciesMeta } = require(modules + '/@reatom/preact/package.json')
for (const name of Object.keys(peerDependencies)) {
  if (peerDependenciesMeta?.[name]?.optional) continue
  const path = resolve(modules, name)
  mkdirSync(dirname(path), { recursive: true })
  symlinkSync(resolve('node_modules', name), path)
}
JS

cd "$dir"
node --input-type=module -e "import '@reatom/preact'"
node -e "require('@reatom/preact')"
