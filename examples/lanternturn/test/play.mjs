// Solves every level like a finger does: swipes that turn the scene, and taps.
// The solver only says which view comes next.
//
//   pnpm dev --port 5299 &
//   node test/play.mjs [--url …] [--shots dir] [--video dir] [--miss degrees]
import { mkdirSync } from 'node:fs'
import { parseArgs } from 'node:util'

import { chromium } from 'playwright'

const { values: args } = parseArgs({
  options: {
    url: { type: 'string', default: 'http://localhost:5299/' },
    shots: { type: 'string' },
    video: { type: 'string' },
    /** How badly the finger aims. */
    miss: { type: 'string', default: '4' },
    width: { type: 'string', default: '390' },
    height: { type: 'string', default: '844' },
    pace: { type: 'string', default: '150' },
    /** Only these levels, for example 1,5. */
    levels: { type: 'string' },
    log: { type: 'boolean' },
  },
})
const size = { width: +args.width, height: +args.height }
const pace = +args.pace
if (args.shots) mkdirSync(args.shots, { recursive: true })

const browser = await chromium.launch({
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
})

const playLevels = async (list) => {
  const context = await browser.newContext({
    viewport: size,
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    recordVideo: args.video ? { dir: args.video, size } : undefined,
  })
  const page = await context.newPage()
  const problems = []
  page.on('pageerror', (e) => problems.push(String(e.stack ?? e)))
  await page.goto(args.url)
  await page.waitForFunction(() => window.lanternturn, null, {
    timeout: 60_000,
  })
  const client = await context.newCDPSession(page)
  const touch = (type, ...points) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y]) => ({ x, y })),
    })
  const wait = (ms) => page.waitForTimeout(ms)
  const shot = (name) =>
    args.shots && page.screenshot({ path: `${args.shots}/${name}.png` })
  const swipe = async ([x, y], [toX, toY]) => {
    const steps = Math.max(8, Math.round(Math.hypot(toX - x, toY - y) / 9))
    await touch('touchStart', [x, y])
    for (let i = 1; i <= steps; i++) {
      const k = i / steps
      await touch('touchMove', [x + (toX - x) * k, y + (toY - y) * k])
      await wait(16)
    }
    await touch('touchEnd')
  }

  for (const index of list) {
    await page.evaluate((i) => window.lanternturn.open(i), index)
    await wait(500)
    await shot(`${index + 1}-start`)
    let gestures = 0
    let view = 0
    let part = 0
    let state
    for (let i = 0; i < 90; i++) {
      state = await page.evaluate(() => {
        const { stage, game } = window.lanternturn
        const g = game()
        if (g.won()) return { won: true }
        if (g.walking() || !g.still() || g.glide()) return {}
        g.help()
        const move = g.hint()
        if (!move) return { stuck: true }
        if (move.kind === 'walk') {
          return { tap: stage.spotOnScreen(move.to), at: g.at(), to: move.to }
        }
        if (move.kind === 'part') {
          const part = stage.handlePath(move.id, move.by)
          // Another building is in front: look from another side first.
          if (stage.pick(...part[0])?.piece.part.id !== move.id) {
            return { yaw: 50, pitch: 0, swipe: stage.swipePath(50, 0) }
          }
          return { part, id: move.id }
        }
        const to = g.scene().views[move.view].look
        const from = g.look()
        const yaw = ((((to.yaw - from.yaw) % 360) + 540) % 360) - 180
        const pitch = to.pitch - from.pitch
        // The same way that the hand shows to the player.
        return { yaw, pitch, swipe: stage.swipePath(yaw, pitch) }
      })
      if (args.log && Object.keys(state).length) console.log(state)
      if (state.won || state.stuck) break
      if (state.tap) {
        gestures++
        await touch('touchStart', state.tap)
        await wait(50)
        await touch('touchEnd')
        await wait(pace)
      } else if (state.part) {
        gestures++
        const before = await page.evaluate(
          () => window.lanternturn.game().look().yaw,
        )
        await touch('touchStart', state.part[0])
        for (const p of state.part) {
          await touch('touchMove', p)
          await wait(16)
        }
        await touch('touchEnd')
        await wait(400)
        const after = await page.evaluate(
          () => window.lanternturn.game().look().yaw,
        )
        if (Math.abs(after - before) > 9) {
          problems.push(
            `level ${index + 1}: the pull of ${state.id} turned the scene`,
          )
        }
        await shot(`${index + 1}-part-${++part}`)
      } else if (state.yaw !== undefined) {
        gestures++
        const off = () =>
          (Math.random() - 0.5) * (+args.miss / 95) * size.width * 0.5
        const [from, [x, y]] = state.swipe
        const parts = () =>
          page.evaluate(() => JSON.stringify(window.lanternturn.game().state()))
        const before = await parts()
        await swipe(from, [x + off(), y + off()])
        if ((await parts()) !== before) {
          problems.push(`level ${index + 1}: a turn of the scene moved a part`)
        }
        await wait(500)
        if (
          await page.evaluate(() => window.lanternturn.game().view() !== null)
        ) {
          await shot(`${index + 1}-view-${++view}`)
        }
      }
      await wait(60)
    }
    await wait(1500)
    await shot(`${index + 1}-won`)
    console.log(
      `${state.won ? '✔' : '✖'} level ${index + 1}: ${gestures} gestures, ${view} views`,
    )
    if (!state.won)
      problems.push(`level ${index + 1}: ${JSON.stringify(state)}`)
  }
  await context.close()
  if (problems.length) console.log(problems.join('\n'))
  return !problems.length
}

const probe = await browser.newPage()
await probe.goto(args.url)
await probe.waitForFunction(() => window.lanternturn, null, { timeout: 60_000 })
const count = await probe.evaluate(() => window.lanternturn.levels.length)
await probe.close()
const all =
  args.levels?.split(',').map((n) => n - 1) ??
  Array.from({ length: count }, (_, i) => i)
const results = await Promise.all(
  (args.video ? [all] : all.map((i) => [i])).map(playLevels),
)
await browser.close()
process.exit(results.every(Boolean) ? 0 : 1)
