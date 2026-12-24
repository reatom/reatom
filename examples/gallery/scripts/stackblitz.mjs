// StackBlitz imports this folder alone and installs it with npm, so workspace
// packages are out of reach. Rewrites the sandbox copy; never run it in the repo.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

if (existsSync('../../pnpm-workspace.yaml')) {
  throw new Error('This script rewrites package.json for StackBlitz only.')
}

// CI builds of the commit whose packages the gallery is developed against.
// Return to the npm ranges once a release includes `cssVar` from @reatom/jsx.
const packagesCommit = '6fd8028e'
const build = (name) => `https://pkg.pr.new/${name}@${packagesCommit}`

const manifest = JSON.parse(readFileSync('package.json', 'utf8'))
const { dependencies, devDependencies } = manifest

dependencies['@reatom/core'] = build('@reatom/core')
dependencies['@reatom/jsx'] = build('@reatom/jsx')
manifest.overrides = { '@reatom/core': '$@reatom/core' }

// The opt-in diagnostics use packages that are not published.
delete dependencies['@reatom/admin']
delete dependencies['@reatom/opentelemetry']
writeFileSync('src/setup.ts', 'export {}\n')

// The preview only needs the dev server, not the test tools.
manifest.devDependencies = { vite: devDependencies.vite }

writeFileSync('package.json', `${JSON.stringify(manifest, null, 2)}\n`)
