import { parentPort, workerData } from 'node:worker_threads'
import { Mismatch, random, settle } from './harness.mjs'

const { area, core: url } = workerData
// Subscribers of a broken build log each error. The result has the message.
console.log = console.error = console.warn = () => {}
const unhandled = []
process.on('unhandledRejection', (error) => unhandled.push(error))
process.on('uncaughtException', (error) => unhandled.push(error))
const { default: suite } = await import(area)
await suite.prepare?.()
const core = await import(url)
parentPort.on('message', async ({ id, seed, options, program }) => {
  program ??= suite.generate(random(seed), options)
  let failure = null
  unhandled.length = 0
  try {
    await suite.run(core, program)
    await settle()
    const real = unhandled.find((error) => suite.isUnexpected?.(error))
    if (real) failure = `unhandled rejection: ${real?.message}`
  } catch (error) {
    failure =
      error instanceof Mismatch
        ? error.message
        : `${error?.where ?? 'threw'}: ${error?.stack?.split('\n').slice(0, 4).join(' | ')}`
  }
  parentPort.postMessage({ id, failure, stats: suite.stats?.() })
})
parentPort.postMessage({ ready: true })
