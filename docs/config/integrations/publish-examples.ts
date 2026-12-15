import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { AstroIntegration } from 'astro'

import { publishedExamples } from '../published-examples'

export function publishExamples(): AstroIntegration {
  let siteBase = '/'

  return {
    name: 'publish-examples',
    hooks: {
      'astro:config:done'({ config }) {
        siteBase = config.base
      },
      'astro:build:done'({ dir, logger }) {
        const distDir = fileURLToPath(dir)
        const repoRoot = resolve(distDir, '../..')
        const viteBasePrefix = withTrailingSlash(siteBase)
        const filters = localReatomPackages(repoRoot).flatMap((pkg) => [
          '--filter',
          `${pkg}...`,
        ])
        if (filters.length) {
          execFileSync('pnpm', [...filters, 'run', 'build'], {
            cwd: repoRoot,
            stdio: 'inherit',
          })
        }

        for (const name of publishedExamples) {
          const exampleDir = resolve(repoRoot, 'examples', name)
          const viteBase = `${viteBasePrefix}examples/${name}/`

          execFileSync('pnpm', ['exec', 'vite', 'build', '--base', viteBase], {
            cwd: exampleDir,
            stdio: 'inherit',
          })

          const destination = resolve(distDir, 'examples', name)
          rmSync(destination, { recursive: true, force: true })
          mkdirSync(resolve(distDir, 'examples'), { recursive: true })
          cpSync(resolve(exampleDir, 'dist'), destination, { recursive: true })
          logger.info(`Published /examples/${name}/`)
        }
      },
    },
  }
}

// pnpm's example dependency filters use the original semver ranges, even
// when workspace overrides have linked a newer local version.
function localReatomPackages(repoRoot: string) {
  const packagesDir = realpathSync(resolve(repoRoot, 'packages'))
  const packages = new Set<string>()
  for (const name of publishedExamples) {
    const exampleDir = resolve(repoRoot, 'examples', name)
    const manifest = JSON.parse(
      readFileSync(resolve(exampleDir, 'package.json'), 'utf8'),
    )
    const dependencies = {
      ...manifest.dependencies,
      ...manifest.devDependencies,
    }
    for (const pkg of Object.keys(dependencies)) {
      if (!pkg.startsWith('@reatom/')) continue
      const installed = realpathSync(resolve(exampleDir, 'node_modules', pkg))
      if (dirname(installed) !== packagesDir) {
        throw new Error(
          `Cannot publish ${name}: ${pkg} resolves to ${installed}. Check the workspace overrides and run pnpm install.`,
        )
      }
      packages.add(pkg)
    }
  }
  return [...packages]
}

function withTrailingSlash(base: string): string {
  if (!base || base === '/') return '/'
  return `/${base.replace(/^\/+|\/+$/g, '')}/`
}
