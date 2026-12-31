// Replaces the bundled runtime with the main process compiled ahead of time.
// `GALLERY_AOT=0` keeps the original runtime with its JIT.
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

if (process.env.GALLERY_AOT !== '0') {
  const buildDir = process.env.ELECTROBUN_BUILD_DIR!
  const app = readdirSync(buildDir).find((name) => name.endsWith('.app'))!
  const contents = join(buildDir, app, 'Contents')
  const resources = join(contents, 'Resources')
  const runtime = join(contents, 'MacOS', 'bun')

  // The launcher starts the app in a worker by a path it computes at run time.
  // The compiler has to know the path to include the file.
  const dynamicWorker = 'new Worker(appEntrypointPath, {})'
  const source = readFileSync(join(resources, 'main.js'), 'utf8')
  if (!source.includes(dynamicWorker)) {
    throw new Error('The electrobun launcher has changed, update this script')
  }
  writeFileSync(
    join(resources, 'main.aot.js'),
    source.replace(
      dynamicWorker,
      'new Worker(new URL("./app/bun/index.js", import.meta.url).href)',
    ),
  )

  const before = statSync(runtime).size
  execFileSync(
    process.env.BUN_AOT ?? 'bun',
    ['compile', './main.aot.js', '--outfile', runtime],
    { cwd: resources, stdio: 'inherit' },
  )
  const megabytes = (bytes: number) => `${(bytes / 1e6).toFixed(1)} MB`
  console.log(
    `main process: ${megabytes(before)} -> ${megabytes(statSync(runtime).size)}`,
  )
}
