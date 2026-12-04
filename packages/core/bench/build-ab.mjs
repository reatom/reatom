import { execFileSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const CORE = join(dirname(fileURLToPath(import.meta.url)), '..')
const REPO = join(CORE, '../..')
const OLD_SHA = '1383ce4aa8fbfde5f3eecc641e00d6a7145c78b9'

const run = (file, args, cwd) => {
  execFileSync(file, args, { cwd, stdio: 'inherit' })
}

const patchReatomKey = (file, key) => {
  const source = readFileSync(file, 'utf8')
  if (!source.includes('__REATOM')) {
    throw new Error(`no __REATOM in ${file}`)
  }
  writeFileSync(file, source.replaceAll('__REATOM', key))
}

const finalizeBundle = (dir, key) => {
  const mjs = join(dir, 'index.mjs')
  const js = join(dir, 'index.js')
  if (existsSync(mjs) && !existsSync(js)) {
    copyFileSync(mjs, js)
  }
  for (const file of [js, mjs]) {
    if (existsSync(file)) {
      patchReatomKey(file, key)
      console.log(`isolated ${file} as ${key}`)
    }
  }
}

const oldSrc = join(tmpdir(), 'reatom-old-core')
rmSync(oldSrc, { recursive: true, force: true })
mkdirSync(oldSrc, { recursive: true })
run(
  'bash',
  [
    '-lc',
    `git archive ${OLD_SHA} packages/core/src | tar -x -C ${JSON.stringify(oldSrc)}`,
  ],
  REPO,
)

rmSync(join(CORE, 'dist-old'), { recursive: true, force: true })
rmSync(join(CORE, 'dist-next'), { recursive: true, force: true })

const tsdownFlags = [
  '--no-config',
  '-f',
  'esm',
  '--dts',
  'false',
  '--tsconfig',
  'tsconfig.build.json',
]

console.log('=== dist-old (v1001 instanceof) ===')
run(
  'pnpm',
  [
    'exec',
    'tsdown',
    join(oldSrc, 'packages/core/src/index.ts'),
    ...tsdownFlags,
    '-d',
    join(CORE, 'dist-old'),
  ],
  CORE,
)

console.log('=== dist-next (utils isClass) ===')
run(
  'pnpm',
  [
    'exec',
    'tsdown',
    'src/index.ts',
    ...tsdownFlags,
    '-d',
    join(CORE, 'dist-next'),
  ],
  CORE,
)

finalizeBundle(join(CORE, 'dist-old'), '__REATOM_OLD')
finalizeBundle(join(CORE, 'dist-next'), '__REATOM_NEXT')
