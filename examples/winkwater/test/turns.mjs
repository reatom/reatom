// Exercise the chapter through its actual buttons, with a deterministic clock.
// node test/turns.mjs --url http://localhost:5396/ --sheet --out <pictures>
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { args, clock, save } from './film.mjs'
import { plots, begin, turn, solvePlot, HUB } from '../src/turns.ts'

const browser = await chromium.launch({
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
})
async function run(fps) {
  const page = await browser.newPage({
    viewport:
      fps === 60 ? { width: 390, height: 844 } : { width: 760, height: 375 },
    hasTouch: true,
  })
  page.setDefaultTimeout(4000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addInitScript(clock, fps)
  const label = (name) => page.getByLabel(name, { exact: true })
  const button = (move) =>
    page.locator(
      typeof move === 'number'
        ? `button[data-move="${move}"]`
        : `[data-move=${move}] button`,
    )
  const tick = async (frames = 2) =>
    page.evaluate(async (frames) => {
      const s = window.winkwater.stage
      if (!window.draw) {
        window.draw = s.render.bind(s)
        s.render = () => s.turning?.scene.updateMatrixWorld(true)
      }
      for (let i = 0; i < frames; i++) {
        const board = s.turning
        const journey = board?.round.pending()
        const walking = typeof journey?.move === 'number'
        const point = () =>
          board.wink.root.position.clone().project(board.camera)
        const start = walking ? point() : null
        await window.tick()
        if (walking) {
          const end = point()
          const step = Math.hypot(
            (start.x - end.x) * board.camera.right,
            (start.y - end.y) * board.camera.top,
          )
          // Projected distance across a seam must match the walking speed.
          if (!(step < 0.115)) throw Error('Jump in a walk: ' + step)
        }
      }
      window.draw()
    }, frames)
  const shot = async (n) => {
    if (args.sheet)
      save(
        fps + '-' + n + '.png',
        'data:image/png;base64,' + (await page.screenshot()).toString('base64'),
      )
  }
  async function start() {
    await page.goto(args.url)
    await tick()
    await label('Turning gardens').tap()
    await tick()
  }
  await start()
  assert.equal(await page.locator('[data-plot]:enabled').count(), 1)
  await page.locator('[data-plot]').first().tap()
  await tick()
  const state = () => page.evaluate(() => window.winkwater.round().state())
  const move = async (m, swipe = false) => {
    if (swipe) {
      await page.mouse.move(110, 185)
      await page.mouse.down()
      await page.mouse.move(220, 185, { steps: 5 })
      await tick()
      await page.mouse.up()
    } else if (fps === 60) await button(m).tap()
    else await button(m).press('Enter')
    assert.equal(
      await page.evaluate(() => window.winkwater.round().pending()?.move),
      m,
    )
  }
  const verify = async () => {
    const results = await page.evaluate(() => {
      const { stage, round } = window.winkwater
      const { arms, spring, camera } = stage.turning
      const g = round(),
        s = g.state()
      const gap = (a, b) => {
        a.project(camera)
        b.project(camera)
        return Math.hypot(
          ((a.x - b.x) * innerWidth) / 2,
          ((a.y - b.y) * innerHeight) / 2,
        )
      }
      const projected = (o) => o.getWorldPosition(o.position.clone())
      const joints = arms.map((a) => gap(...a.ends.map(projected)))
      const water = gap(
        ...[spring.upper, spring.lower].map((o) =>
          o.localToWorld(spring.lip.clone()),
        ),
      )
      const misses = []
      for (const i of g.moves()) {
        if (typeof i !== 'number') continue
        const el = stage.flowerTargets.get(i)
        if (!el) {
          misses.push(i)
          continue
        }
        const r = el.getBoundingClientRect()
        if (
          document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) !==
          el
        )
          misses.push(i)
      }
      return { joints, water, misses, s }
    })
    const { s, joints, water, misses } = results
    assert.deepEqual(misses, [], JSON.stringify(results))
    if (!s.gravity) assert.equal(water < 0.01, !s.view, JSON.stringify(results))
    plots[
      await page.evaluate(() => window.winkwater.round().index)
    ].branches.forEach((b, i) => {
      if ((b.gravity ?? 0) === s.gravity)
        assert.equal(
          joints[i] < 0.01,
          !!s.view && (b.stairs ?? s.stairs) === s.stairs,
          JSON.stringify(results),
        )
    })
  }
  // Cancel a fill halfway. The new can is empty.
  await move('view', true)
  await tick(Math.floor(0.4 * fps))
  await label('Restart').tap()
  await tick(fps * 2)
  assert.deepEqual(await state(), begin(plots[0]))
  await button(1).tap()
  assert.equal(
    await page.locator('[data-mode=hint]').getAttribute('data-move'),
    'view',
  )
  // A tap on the actual gutter works, even without the bottom control.
  const partPoint = async (part) =>
    page.evaluate((part) => {
      const { camera, spring, arms } = window.winkwater.stage.turning
      const p =
        part === 'water'
          ? spring.upper.localToWorld(spring.lip.clone())
          : arms[0].inner.localToWorld(spring.lip.clone().set(-1.97, -0.22, 0))
      p.project(camera)
      return [((1 + p.x) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2]
    }, part)
  await page.touchscreen.tap(...(await partPoint('water')))
  await tick(2 * fps)
  assert.equal((await state()).water, 2)
  await label('Restart').tap()
  let shortcuts = 0
  for (const [index, plot] of plots.entries()) {
    await tick()
    assert.equal(
      await page.locator('[data-turns]').getAttribute('data-turns'),
      plot.id,
    )
    if (index === 1 && fps === 60) {
      const [x, y] = await partPoint('stairs')
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x, y + 48)
      await page.mouse.up()
      await tick(fps)
      assert.equal((await state()).stairs, 1)
      await label('Restart').tap()
      await tick()
    }
    let s = begin(plot)
    const gold = index > 0
    const path = solvePlot(plot, s, gold)
    await shot(index + '-start')
    for (const [j, m] of path.entries()) {
      await verify()
      if (gold) await page.locator('aside button').tap()
      else await label('Help').tap()
      assert.equal(
        await page.locator('[data-mode=hint]').getAttribute('data-move'),
        String(m),
      )
      await move(m, index === 0 && j === 0)
      s = turn(plot, s, m)
      await tick(
        Math.ceil(
          fps * (typeof m === 'number' ? (m === HUB ? 1.49 : 2.99) : 1.32),
        ),
      )
      assert.deepEqual(await state(), s, `garden ${index}, move ${j} (${m})`)
      if (index === 0 || (index === 4 && [1, 2, 3, 4, 8].includes(j)))
        await shot(index + '-' + j)
    }
    await tick(fps * 2)
    await shot(index + '-win')
    assert.equal(
      await label('Star shortcut').count(),
      plot.shortcut === undefined ? 0 : 1,
    )
    if (plot.shortcut !== undefined) {
      await label('Star shortcut').tap()
      await tick()
      assert.equal(
        await page.locator('[data-turns]').getAttribute('data-turns'),
        plots[plot.shortcut].id,
      )
      await label('Turning gardens').tap()
      await tick()
      await page
        .locator('[data-plot]')
        .nth(index + 1)
        .tap()
      shortcuts++
    } else await label('Next').tap()
    console.log(fps, plot.id, path.length, gold ? 'star' : 'bloom')
  }
  assert.equal(shortcuts, 2)
  await start()
  assert.equal(await page.locator('[data-plot]:enabled').count(), plots.length)
  assert.equal(await page.locator('[data-plot][aria-label*="star"]').count(), 4)
  await shot('map')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 320, height: 596 })
  await page.locator('[data-plot]').nth(1).tap()
  await tick()
  let s = begin(plots[1])
  for (const m of solvePlot(plots[1], s)) {
    await verify()
    await move(m)
    await tick(fps * 3)
    s = turn(plots[1], s, m)
  }
  assert.equal(await label('Star shortcut').count(), 0)
  await label('Turning gardens').tap()
  assert.equal(await page.locator('[data-plot][aria-label*="star"]').count(), 4)
  await label('Gardens').tap()
  await page.locator('[data-garden=eye]').tap()
  await tick(fps * 4)
  assert.equal(await page.evaluate(() => window.winkwater.stage.turning), null)
  assert.deepEqual(errors, [])
  await page.close()
}
try {
  await Promise.all([run(60), run(30)])
} finally {
  await browser.close()
}
