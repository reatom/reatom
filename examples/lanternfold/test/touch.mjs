// Clumsy fingers: what happens when a gesture does not end as planned. Uses
// real touch events, like play.mjs.
//
//   pnpm dev --port 5199 &
//   node test/touch.mjs [url]
import assert from 'node:assert/strict'

import { chromium } from 'playwright'

const url = process.argv[2] ?? 'http://localhost:5199/'
const browser = await chromium.launch({
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
})

const open = async (level, size = { width: 390, height: 844 }) => {
  const context = await browser.newContext({
    viewport: size,
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url)
  await page.waitForFunction(() => window.lanternfold)
  await page.evaluate((id) => {
    const { levels, open } = window.lanternfold
    open(levels.findIndex((l) => l.id === id))
  }, level)
  await page.waitForTimeout(400)
  const client = await context.newCDPSession(page)
  const touch = (type, ...points) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y]) => ({ x, y })),
    })
  const ask = (code, arg) =>
    page.evaluate(
      ([code, arg]) =>
        new Function('stage', 'game', 'arg', code)(
          window.lanternfold.stage,
          window.lanternfold.game(),
          arg,
        ),
      [code, arg],
    )
  return {
    page,
    touch,
    ask,
    errors,
    wait: (ms) => page.waitForTimeout(ms),
    value: (part) =>
      ask('return game.parts.find((p) => p.id === arg).value()', part),
    path: (part, by) => ask('return stage.handlePath(...arg)', [part, by]),
    settled: () =>
      page.waitForFunction(() => window.lanternfold.game().still(), null, {
        timeout: 4000,
      }),
  }
}

const tests = {
  'a pillar under the robot stays, also when the drag began before':
    async () => {
      const t = await open('triangle')
      await t.ask('game.parts[0].value.set(0)')
      await t.settled()
      const at = await t.ask(
        'return stage.spotOnScreen(game.compiled.spots.find((s) => s.group === "pillar" && s.face === "+y" && s.block.walk).id)',
      )
      const path = await t.path('pillar', -2)
      await t.touch('touchStart', at)
      await t.touch('touchEnd')
      // Take the pillar while the robot makes its last step onto it.
      await t.page.waitForFunction(() => {
        const { game } = window.lanternfold
        const step = game().step()
        return step && game().compiled.spots[step.edge.to].group === 'pillar'
      })
      await t.touch('touchStart', path[0])
      for (const p of path) {
        await t.touch('touchMove', p)
        await t.wait(30)
      }
      await t.touch('touchEnd')
      await t.settled()
      assert.equal(await t.value('pillar'), 0)
      return t
    },

  'a cancelled drag changes nothing': async () => {
    const t = await open('triangle')
    const path = await t.path('pillar', 3)
    await t.touch('touchStart', path[0])
    for (const p of path) await t.touch('touchMove', p)
    await t.touch('touchCancel')
    await t.settled()
    assert.equal(await t.value('pillar'), -4)
    return t
  },

  'a turn of the phone lets the part go': async () => {
    const t = await open('triangle')
    const path = await t.path('pillar', 1)
    await t.touch('touchStart', path[0])
    for (const p of path.slice(0, 8)) await t.touch('touchMove', p)
    await t.page.setViewportSize({ width: 844, height: 390 })
    await t.wait(200)
    await t.touch('touchMove', [400, 60])
    await t.touch('touchEnd')
    await t.settled()
    assert.equal(await t.value('pillar'), -4)
    return t
  },

  'the robot stops when the player leaves': async () => {
    const t = await open('first')
    await t.ask('game.parts[0].value.set(0)')
    await t.settled()
    await t.ask('game.walk(game.goal)')
    await t.wait(300)
    const box = await t.page.locator('nav button').first().boundingBox()
    await t.touch('touchStart', [box.x + 25, box.y + 25])
    await t.touch('touchEnd')
    await t.wait(6000)
    assert.equal(await t.ask('return game.won()'), false)
    assert.equal(await t.ask('return game.walking()'), false)
    return t
  },

  'the shown gesture is long enough on a small phone': async () => {
    const t = await open('moon', { width: 320, height: 568 })
    const path = await t.path('bridge', -1)
    await t.touch('touchStart', path[0])
    for (const p of path) await t.touch('touchMove', p)
    await t.touch('touchEnd')
    await t.settled()
    assert.equal(await t.value('bridge'), 0)
    return t
  },

  'a second finger does not disturb the first': async () => {
    const t = await open('triangle')
    const path = await t.path('pillar', 4)
    await t.touch('touchStart', path[0])
    await t.touch('touchStart', path[0], [60, 700])
    for (const p of path) await t.touch('touchMove', p, [60, 700])
    await t.touch('touchEnd')
    await t.settled()
    assert.equal(await t.value('pillar'), 0)
    return t
  },

  'a short swipe on the rim turns the carousel': async () => {
    const t = await open('carousel')
    const before = await t.value('yard')
    await t.touch('touchStart', [184, 704])
    for (let i = 1; i <= 12; i++) {
      await t.touch('touchMove', [184 + (43 * i) / 12, 704 - (8 * i) / 12])
    }
    await t.touch('touchEnd')
    await t.settled()
    assert.equal(await t.value('yard'), before + 1)
    return t
  },

  'a tap that slides still sends the robot': async () => {
    const t = await open('first')
    const [x, y] = await t.ask('return stage.spotOnScreen(game.at())')
    const goal = await t.ask(
      'return stage.spotOnScreen(game.compiled.spots.find((s) => s.block.at.join() === "0,0,0" && s.face === "+y").id)',
    )
    assert.ok(Math.hypot(goal[0] - x, goal[1] - y) > 50)
    await t.touch('touchStart', [goal[0] - 14, goal[1] + 6])
    await t.touch('touchMove', goal)
    await t.touch('touchEnd')
    await t.page.waitForFunction(() => window.lanternfold.game().walking())
    return t
  },

  'levels do not pile up in the memory of the GPU': async () => {
    const t = await open('mill')
    const count = () => t.ask('return stage.renderer.info.memory.geometries')
    const before = await count()
    for (let i = 0; i < 5; i++) {
      await t.page.evaluate(() => window.lanternfold.open(2))
      await t.wait(150)
    }
    assert.equal(await count(), before)
    return t
  },
}

const results = await Promise.all(
  Object.entries(tests).map(async ([name, run]) => {
    try {
      const { errors } = await run()
      assert.deepEqual(errors, [])
      console.log(`✔ ${name}`)
      return true
    } catch (error) {
      console.log(`✖ ${name}\n${error.message}`)
      return false
    }
  }),
)
await browser.close()
process.exit(results.every(Boolean) ? 0 : 1)
