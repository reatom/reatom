// Plays every garden with real touches. The game says which move comes next.
//
//   pnpm dev --port 5361 &
//   node test/play.mjs [--url …] [--shots dir] [--levels 1,3] [--miss degrees]
import { mkdirSync } from 'node:fs'
import { parseArgs } from 'node:util'

import { chromium } from 'playwright'

const { values: args } = parseArgs({
  options: {
    url: { type: 'string', default: 'http://localhost:5361/' },
    shots: { type: 'string' },
    levels: { type: 'string' },
    /** How badly the finger aims. */
    miss: { type: 'string', default: '4' },
    width: { type: 'string', default: '390' },
    height: { type: 'string', default: '844' },
    log: { type: 'boolean' },
    /** Counts the moments that the stage sends to the sound. */
    sounds: { type: 'boolean' },
  },
})
const size = { width: +args.width, height: +args.height }
if (args.shots) mkdirSync(args.shots, { recursive: true })
const browser = await chromium.launch({
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
})

const start = async () => {
  const context = await browser.newContext({
    viewport: size,
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  const problems = []
  page.on('pageerror', (e) => problems.push(String(e.stack ?? e)))
  await page.goto(args.url)
  await page.waitForFunction(() => window.winkwater, null, { timeout: 30_000 })
  return { context, page, problems }
}

const play = async (index) => {
  const { context, page, problems } = await start()
  const client = await context.newCDPSession(page)
  const touch = (type, ...points) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y]) => ({ x, y })),
    })
  const wait = (ms) => page.waitForTimeout(ms)
  let shots = 0
  const shot = (name) =>
    args.shots &&
    page.screenshot({
      path: `${args.shots}/${index + 1}-${String(shots++).padStart(2, '0')}-${name}.png`,
    })
  if (args.sounds)
    await page.evaluate(() => {
      const { events } = window.winkwater.stage
      window.heard = {}
      for (const [name, play] of Object.entries(events))
        events[name] = (...values) => {
          const quiet = name === 'near' || name === 'water'
          const key =
            quiet || !values.length
              ? name
              : `${name} ${values.map((v) => (name === 'step' ? '' : v)).join(' ')}`.trim()
          window.heard[key] = (window.heard[key] ?? 0) + 1
          play(...values)
        }
    })
  await page.evaluate((i) => window.winkwater.open(i), index)
  await wait(500)
  await shot('start')
  let gestures = 0
  let state = {}
  for (let i = 0; i < 40; i++) {
    state = await page.evaluate(async () => {
      const { stage, game } = window.winkwater
      const g = game()
      if (g.won()) return { won: true }
      await g.help()
      const move = g.hint()
      if (!move) return g.won() ? { won: true } : { stuck: true }
      const way = stage.pathOf(move)
      return {
        kind: move.kind,
        path: Array.from({ length: 21 }, (_, i) => way(i / 20)),
      }
    })
    if (args.log) console.log(index + 1, state.kind ?? state)
    if (!state.kind) break
    gestures++
    const [first] = state.path
    await touch('touchStart', first)
    if (state.kind !== 'walk') {
      const off = () => ((Math.random() - 0.5) * +args.miss * size.width) / 190
      const [ox, oy] = [off(), off()]
      for (const [k, [x, y]] of state.path.entries()) {
        await touch('touchMove', [x + (ox * k) / 20, y + (oy * k) / 20])
        await wait(16)
      }
    } else await wait(40)
    await touch('touchEnd')
    await wait(500)
    // An object with an invalid place disappears without any error.
    const lost = await page.evaluate(() => {
      let count = 0
      window.winkwater.stage.scene.traverse((o) => {
        if (!o.matrixWorld.elements.every(Number.isFinite)) count++
      })
      return count
    })
    const far = await page.evaluate(() =>
      Math.max(0, ...window.winkwater.stage.stemErrors()),
    )
    if (far > 0.01) problems.push(`a stem ends ${far.toFixed(2)} tiles away`)
    if (lost) problems.push(`${lost} objects without a place`)
    await shot(state.kind)
  }
  await wait(2200)
  await shot('won')
  if (!state.won) problems.push(JSON.stringify(state))
  console.log(
    `${state.won && !problems.length ? '✔' : '✖'} garden ${index + 1}: ${gestures} gestures ${problems.join('\n')}`,
  )
  if (args.sounds)
    console.log(
      `  ${index + 1}`,
      JSON.stringify(await page.evaluate(() => window.heard)),
    )
  await context.close()
  return !problems.length
}

const probe = await start()
const count = await probe.page.evaluate(() => window.winkwater.levels.length)
await probe.context.close()
const all =
  args.levels?.split(',').map((n) => n - 1) ??
  Array.from({ length: count }, (_, i) => i)
const results = await Promise.all(all.map(play))
await browser.close()
process.exit(results.every(Boolean) ? 0 : 1)
