import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { beforeAll, test } from 'test'
import { build } from 'tsdown'

const dir = mkdtempSync(join(tmpdir(), 'reatom-bundles-'))

beforeAll(async () => {
  await build({
    config: false,
    dts: false,
    entry: { first: join(import.meta.dirname, 'index.ts') },
    fixedExtension: true,
    format: ['esm', 'cjs'],
    logLevel: 'silent',
    outDir: dir,
  })
  for (const extension of ['mjs', 'cjs']) {
    copyFileSync(
      join(dir, `first.${extension}`),
      join(dir, `second.${extension}`),
    )
  }
}, 60_000)

// The "microfrontends" case. A new process has no other copy of the library.
test.each([
  ['first.mjs', 'second.mjs'],
  ['first.mjs', 'second.cjs'],
  ['first.cjs', 'second.mjs'],
])('atoms of two bundles work together: %s, %s', (first, second) => {
  execFileSync(
    process.execPath,
    [
      join(import.meta.dirname, 'bundles.fixture.mjs'),
      join(dir, first),
      join(dir, second),
    ],
    { stdio: 'pipe', timeout: 15_000 },
  )
})
