// The same programs in a real browser. It needs `playwright` of the repository.
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(
  join(import.meta.dirname, '../../packages/core/package.json'),
)
const pageOf = (area) => `<!doctype html><body><script type=module>
import suite from '/${area}.mjs'
import { random, Mismatch, settle } from '/model.mjs'
const bundle = await import('/bundle.mjs')
window.run = async (seed, options, program) => {
  const calls = []
  const onError = (event) => calls.push(event.reason ?? event.error)
  addEventListener('unhandledrejection', onError)
  addEventListener('error', onError)
  try {
    await suite.run(bundle, program ?? suite.generate(random(seed), options))
    await settle()
    const real = calls.find((error) => suite.isUnexpected?.(error))
    return real ? 'unhandled: ' + real?.message : null
  } catch (error) {
    return error instanceof Mismatch ? error.message : 'threw: ' + error?.stack?.split('\\n').slice(0, 4).join(' | ')
  } finally {
    removeEventListener('unhandledrejection', onError)
    removeEventListener('error', onError)
  }
}
window.stats = () => suite.stats?.() ?? {}
window.ready = true
</script>`

let browser
export const closeBrowser = () => browser?.then((each) => each.close())

/** Like `runAll` of the harness, but each worker is a tab. */
export const runInBrowser =
  (engine) =>
  async ({
    area,
    core,
    jobs,
    options,
    workers,
    limit = 6000,
    stopAfter = Infinity,
  }) => {
    browser ??= require('playwright')[engine].launch()
    const results = new Array(jobs.length)
    const stats = {}
    const name = basename(fileURLToPath(area), '.mjs')
    const server = createServer((request, response) => {
      const file = request.url.slice(1)
      if (!file)
        return response.setHeader('content-type', 'text/html').end(pageOf(name))
      if (!/^[a-z]+\.mjs$/.test(file)) return response.writeHead(404).end()
      const path =
        file === 'bundle.mjs'
          ? fileURLToPath(core)
          : join(import.meta.dirname, file)
      response
        .setHeader('content-type', 'text/javascript')
        .end(readFileSync(path))
    })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const open = async () => {
      // Each tab has its own process, so a frozen one does not stop the others.
      const context = await (await browser).newContext()
      const tab = await context.newPage()
      await tab.goto(`http://127.0.0.1:${server.address().port}/`)
      await tab.waitForFunction('window.ready')
      return tab
    }
    let next = 0
    let failed = 0
    const work = async () => {
      let tab = await open()
      while (next < jobs.length && failed < stopAfter) {
        const id = next++
        const { seed, program } = jobs[id]
        let timer
        const hang = new Promise(
          (resolve) =>
            (timer = setTimeout(
              resolve,
              limit,
              'hang: the program never ends',
            )),
        )
        const failure = await Promise.race([
          tab
            .evaluate(
              ([...args]) => window.run(...args),
              [seed, options, program],
            )
            .catch((error) => `hang: ${error.message.split('\n')[0]}`),
          hang,
        ])
        clearTimeout(timer)
        results[id] = failure
        if (failure) failed++
        if (failure?.startsWith('hang')) {
          void tab
            .context()
            .close()
            .catch(() => {})
          tab = await open()
        }
      }
      for (const [key, value] of Object.entries(
        await tab.evaluate(() => window.stats()),
      ))
        stats[key] = (stats[key] ?? 0) + value
      await tab.context().close()
    }
    await Promise.all(
      Array.from({ length: Math.min(workers, jobs.length) }, work),
    )
    server.close()
    return {
      results,
      stats,
      done: results.filter((each) => each !== undefined).length,
    }
  }
