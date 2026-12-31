// node run.mjs <list|pagination|routing> --core <esm bundle> [--seeds 20000] [--from 1] [--fault all|<n>] [--set key=value] [--reduce 6] [--browser chromium]
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { closeBrowser, runInBrowser } from './browser.mjs'
import { buildWithFault, defaultWorkers, summary, toUrl } from './harness.mjs'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    core: { type: 'string' },
    seeds: { type: 'string', default: '20000' },
    from: { type: 'string', default: '1' },
    fault: { type: 'string' },
    set: { type: 'string', multiple: true, default: [] },
    reduce: { type: 'string', default: '6' },
    browser: { type: 'string' },
    workers: { type: 'string', default: String(defaultWorkers()) },
  },
})
const area = new URL(`./${positionals[0]}.mjs`, import.meta.url).href
const { default: suite } = await import(area)
const options = Object.fromEntries(values.set.map((pair) => pair.split('=')))
const print = ({ programs, wrong, stats, groups }) => {
  console.log(
    `${wrong} of ${programs} programs are wrong`,
    JSON.stringify(stats),
  )
  for (const { kind, count, seeds, example } of groups) {
    console.log(`\n${count} x ${kind} (seeds ${seeds.join(', ')})`)
    if (!example) continue
    const { steps, ...rest } = example.program
    console.log(`  ${example.failure}\n  ${JSON.stringify(rest)}`)
    for (const step of steps) console.log(`    ${JSON.stringify(step)}`)
  }
}
const setup = (core) => ({
  area,
  core: toUrl(resolve(core)),
  options,
  workers: Number(values.workers),
  runner: values.browser && runInBrowser(values.browser),
})
const range = {
  seeds: Number(values.seeds),
  from: Number(values.from),
  reduceKinds: Number(values.reduce),
}
if (values.fault) {
  const chosen = suite.faults.filter(
    (_, i) => values.fault === 'all' || Number(values.fault) === i + 1,
  )
  for (const [i, fault] of chosen.entries()) {
    console.log(`\n### Fault: ${fault.name}`)
    print(
      await summary(setup(buildWithFault(values.core, fault, i)), {
        ...range,
        reduceKinds: 1,
        stopAfter: 20,
      }),
    )
  }
} else print(await summary(setup(values.core), range))
await closeBrowser()
