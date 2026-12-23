// Plays every level like a finger does: real touch events on a phone-sized
// page, no calls into the game. The solver only says what to do next.
//
//   pnpm dev --port 5199 &
//   node test/play.mjs [--url …] [--levels 0,1] [--video dir] [--shots dir]
//
// Every level gets its own page, and all pages play at once. A video shows one
// game from the title to the last lantern, so there the levels come in a row.
import { mkdirSync } from 'node:fs'
import { parseArgs } from 'node:util'

import { chromium } from 'playwright'

const { values: args } = parseArgs({
  options: {
    url: { type: 'string', default: 'http://localhost:5199/' },
    levels: { type: 'string' },
    video: { type: 'string' },
    shots: { type: 'string' },
    width: { type: 'string', default: '390' },
    height: { type: 'string', default: '844' },
    pace: { type: 'string', default: '120' },
  },
})
const size = { width: +args.width, height: +args.height }
const pace = +args.pace

const browser = await chromium.launch({
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
})
if (args.shots) mkdirSync(args.shots, { recursive: true })

async function titleCount() {
  const page = await browser.newPage()
  await page.goto(args.url)
  await page.waitForFunction(() => window.lanternfold, null, {
    timeout: 60_000,
  })
  const count = await page.evaluate(() => window.lanternfold.levels.length)
  await page.close()
  return count
}

/** Plays some levels one after another and says whether all went well. */
async function playLevels(list) {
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
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))

  await page.goto(args.url)
  await page.waitForFunction(() => window.lanternfold, null, {
    timeout: 60_000,
  })
  await page.waitForTimeout(600)

  const client = await context.newCDPSession(page)
  const touch = (type, points) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y]) => ({ x, y })),
    })
  const wait = (ms) => page.waitForTimeout(ms)
  const tap = async (point) => {
    await touch('touchStart', [point])
    await wait(40)
    await touch('touchEnd', [])
  }
  const drag = async (points) => {
    await touch('touchStart', [points[0]])
    for (const p of points.slice(1)) {
      await touch('touchMove', [p])
      await wait(16)
    }
    await wait(60)
    await touch('touchEnd', [])
  }
  const shot = (name) =>
    args.shots && page.screenshot({ path: `${args.shots}/${name}.png` })
  const tapButton = async (name) => {
    const box = await page.getByRole('button', { name }).first().boundingBox()
    await tap([box.x + box.width / 2, box.y + box.height / 2])
  }

  /** What the level looks like now, and what the solver would do. */
  const look = () =>
    page.evaluate(() => {
      const { stage, game } = window.lanternfold
      const g = game()
      if (g.won()) return { won: true }
      if (!g.still() || g.walking()) return { busy: true }
      g.help()
      const move = g.hint()
      if (!move) return { stuck: true }
      if (move.kind === 'walk') {
        return { move, tap: stage.spotOnScreen(move.to), at: g.at() }
      }
      return {
        move,
        drag: stage.handlePath(move.group, move.by),
        at: g.at(),
      }
    })

  const titles = await page.evaluate(() =>
    window.lanternfold.levels.map((l) => l.text.en.title),
  )

  await shot('title')
  await tapButton(/^(Play|Играть)$/)
  await wait(500)
  let failed = false
  for (const index of list) {
    const now = await page.evaluate(
      () => window.lanternfold.game().level.text.en.title,
    )
    if (now !== titles[index]) {
      await page.evaluate((i) => window.lanternfold.open(i), index)
      await wait(500)
    }
    await wait(pace * 8)
    await shot(`${index + 1}-start`)
    const started = Date.now()
    let count = 0
    let state
    let last = ''
    let same = 0
    while (Date.now() - started < 60_000) {
      state = await look()
      if (state.won || state.stuck) break
      if (state.busy) {
        await wait(60)
        continue
      }
      const key = JSON.stringify([state.move, state.at])
      same = key === last ? same + 1 : 0
      last = key
      if (same > 3) break
      count++
      if (state.tap) await tap(state.tap)
      else await drag(state.drag)
      await wait(pace)
      if (count === 6) await shot(`${index + 1}-middle`)
    }
    if (state.won) {
      await wait(1300)
      await shot(`${index + 1}-won`)
      await wait(3000)
      await shot(`${index + 1}-truth`)
      console.log(
        `✔ ${index + 1}. ${titles[index]}: ${count} gestures, ${((Date.now() - started) / 1000).toFixed(0)} s`,
      )
      await wait(pace * 6)
      await tapButton(/Next lantern|Lanterns|Следующий|Фонари/)
      await wait(400)
    } else {
      failed = true
      await shot(`${index + 1}-failed`)
      console.log(
        `✖ ${index + 1}. ${titles[index]}: ${JSON.stringify(state)} ${last}`,
      )
    }
  }
  if (problems.length) {
    failed = true
    console.log('Page errors:\n' + problems.join('\n'))
  }
  await context.close()
  return !failed
}

const count = await titleCount()
const wanted =
  args.levels?.split(',').map(Number) ??
  Array.from({ length: count }, (_, i) => i)
const results = await Promise.all(
  (args.video ? [wanted] : wanted.map((index) => [index])).map(playLevels),
)
await browser.close()
process.exit(results.every(Boolean) ? 0 : 1)
