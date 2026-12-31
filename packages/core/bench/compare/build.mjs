import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'

import { build } from 'esbuild'

const core = resolve(import.meta.dirname, '../..')
const baseline = resolve(core, '.cache/core-base/index.js')
const current = resolve(core, 'dist/index.js')

export async function bundle(names, reference, format = 'esm') {
  const { outputFiles } = await build({
    stdin: {
      contents: `export { ${names} } from '@reatom/core'`,
      resolveDir: core,
    },
    alias: { '@reatom/core': reference ? baseline : current },
    external: ['idb-keyval'],
    bundle: true,
    minify: true,
    format,
    globalName: format === 'iife' ? 'R' : undefined,
    target: 'es2022',
    write: false,
  })
  return outputFiles[0].text
}

export function kernel(reference = false) {
  return bundle(
    'STACK, _read, abortVar, action, atom, batch, bind, computed, context, effect, memo, notify, peek, toAbortError, top, withAbort, withAsync, withAsyncData, withCallHook, withChangeHook, withComputed, withConnectHook, wrap',
    reference,
    'iife',
  )
}

export function seeds(defaultCount) {
  const count = Number(process.argv[2] ?? defaultCount)
  const first = Number(process.argv[3] ?? 1)
  if (
    !Number.isSafeInteger(count) ||
    count < 1 ||
    !Number.isSafeInteger(first) ||
    first < 0 ||
    !Number.isSafeInteger(first + count)
  )
    throw new Error('Expected a positive count and a nonnegative first seed')
  return { count, first }
}

// Keep the timeout outside the kernel thread so a stalled queue cannot block it.
export async function runSeeds(run) {
  if (!isMainThread) return run((seed) => parentPort.postMessage(seed))
  const worker = new Worker(pathToFileURL(process.argv[1]), {
    argv: process.argv.slice(2),
  })
  let timer
  worker.on('message', (seed) => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      console.error('Timed out at seed', seed)
      worker.terminate()
    }, 5000)
  })
  worker.on('exit', (code) => {
    clearTimeout(timer)
    process.exitCode = code
  })
}
