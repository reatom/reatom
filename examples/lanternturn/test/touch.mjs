// One finger has three jobs: turn the scene, move a part, walk. These tests
// use real touch events and check that only the right thing happens.
//
//   pnpm dev --port 5299 &
//   node test/touch.mjs [url]
import assert from 'node:assert/strict'

import { chromium } from 'playwright'

const url = process.argv[2] ?? 'http://localhost:5299/'
const browser = await chromium.launch({
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
})
const open = async (id, size = { width: 390, height: 844 }) => {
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
  await page.waitForFunction(() => window.lanternturn, null, {
    timeout: 30_000,
  })
  await page.evaluate((id) => {
    const { levels, open } = window.lanternturn
    open(levels.findIndex((l) => l.id === id))
  }, id)
  await page.waitForTimeout(700)
  // Some levels open with a movement of the camera.
  await page.waitForFunction(() => !window.lanternturn.game().glide())
  const client = await context.newCDPSession(page)
  const touch = (type, ...points) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y]) => ({ x, y })),
    })
  const ask = (code, arg) =>
    page.evaluate(
      ([code, arg]) =>
        new Function('stage', 'g', 'arg', code)(
          window.lanternturn.stage,
          window.lanternturn.game(),
          arg,
        ),
      [code, arg],
    )
  const wait = (ms) => page.waitForTimeout(ms)
  const drag = async (path, end = 'touchEnd') => {
    await touch('touchStart', path[0])
    for (const p of path) {
      await touch('touchMove', p)
      await wait(12)
    }
    await touch(end)
    await wait(500)
  }
  return {
    page,
    ask,
    touch,
    wait,
    drag,
    errors,
    look: (yaw, pitch) =>
      ask('g.look.set(arg)', { yaw, pitch }).then(() => wait(60)),
    get: () =>
      ask(
        'return { yaw: g.look().yaw, pitch: g.look().pitch, value: g.parts[0]?.value(), at: g.at(), view: g.view(), still: g.still() }',
      ),
    path: (by, id = 'boat') => ask('return stage.handlePath(...arg)', [id, by]),
    spot: (at) =>
      ask(
        'return stage.spotOnScreen(g.compiled.spots.find((s) => s.block.at.join() === arg && s.face === "+y").id)',
        at,
      ),
  }
}

const tests = {
  'the wheel turns the boat and not the scene, from every side': async () => {
    const t = await open('ferry')
    let hidden = 0
    for (let yaw = -170; yaw < 180; yaw += 35) {
      for (const pitch of [20, 38, 56]) {
        await t.look(yaw, pitch)
        const before = await t.get()
        const by = yaw % 2 ? 1 : -1
        const path = await t.path(by)
        // Another building may stand in front of the wheel.
        const free = await t.ask(
          'return stage.pick(...arg)?.piece.part.id === "boat"',
          path[0],
        )
        if (!free) {
          hidden++
          continue
        }
        await t.drag(path)
        const after = await t.get()
        const name = `yaw ${yaw}, pitch ${pitch}`
        assert.equal(after.value, before.value + by, name)
        assert.ok(Math.abs(after.yaw - before.yaw) < 9, `${name}: scene turned`)
      }
    }
    assert.ok(hidden <= 4, `${hidden} sides hide the wheel`)
    return t
  },

  'a swipe beside the boat turns the scene and not the boat': async () => {
    const t = await open('ferry')
    const before = await t.get()
    await t.drag(
      Array.from({ length: 16 }, (_, i) => [90 + i * 12, 700 - i * 2]),
    )
    const after = await t.get()
    assert.equal(after.value, before.value)
    assert.ok(Math.abs(after.yaw - before.yaw) > 40)
    return t
  },

  'the robot rides, and the camera stays': async () => {
    const t = await open('ferry')
    await t.ask(
      'g.at.set(g.compiled.spots.find((s) => s.block.at.join() === "5,2,3" && s.face === "+y").id)',
    )
    await t.look(-20, 38)
    const [x0, y0] = await t.spot('5,2,3')
    await t.drag(await t.path(1))
    const after = await t.get()
    const [x1, y1] = await t.spot('5,2,3')
    assert.equal(after.value, 4)
    assert.ok(
      Math.hypot(x1 - x0, y1 - y0) > 25,
      'the boat did not take it along',
    )
    const [rx, ry] = await t.ask(
      'return stage.toScreen(stage.robot.root.position.clone())',
    )
    assert.ok(Math.hypot(rx - x1, ry - y1) < 8, 'the robot is not on the boat')
    return t
  },

  'a cancelled pull changes nothing': async () => {
    const t = await open('ferry')
    const before = await t.get()
    await t.drag(await t.path(1), 'touchCancel')
    await t.wait(400)
    const after = await t.get()
    assert.equal(after.value, before.value)
    assert.ok(after.still)
    return t
  },

  'a boat that lands in the right view joins, without a jump': async () => {
    const t = await open('ferry')
    // Five degrees beside the view, which exists only for the next pose.
    await t.look(38, 31)
    assert.equal((await t.get()).view, null)
    await t.ask(
      'window.jumps = []; let last = { ...stage.look }; const f = () => { const l = stage.look; window.jumps.push(Math.hypot(l.yaw - last.yaw, l.pitch - last.pitch)); last = { ...l }; requestAnimationFrame(f) }; f()',
    )
    await t.drag(await t.path(-1))
    await t.wait(500)
    assert.notEqual((await t.get()).view, null)
    const worst = await t.ask('return Math.max(...window.jumps)')
    assert.ok(worst < 2.5, `the camera jumped ${worst}° in one frame`)
    return t
  },

  'a way opens only when the floors really meet on the screen': async () => {
    const t = await open('ferry')
    await t.look(39, 29)
    await t.ask(`window.gaps = []
      const see = () => {
        if (g.view() !== null) {
          for (const { far, near } of g.scene().views[g.view()].joints) {
            const [a, b] = [far, near].map((i) => {
              const p = stage.middle.clone().set(...g.scene().ends[i].edge)
              return stage.toScreen(p)
            })
            window.gaps.push(Math.hypot(a[0] - b[0], a[1] - b[1]))
          }
        }
        setTimeout(see, 4)
      }
      see()`)
    await t.drag(await t.path(-1))
    await t.wait(700)
    const gaps = await t.ask('return window.gaps')
    assert.ok(gaps.length > 10, 'it never opened')
    assert.ok(Math.max(...gaps) < 1, `open at ${Math.max(...gaps)} px`)
    return t
  },

  'a turned phone lets the scene go': async () => {
    const t = await open('two')
    await t.touch('touchStart', [90, 700])
    await t.touch('touchMove', [150, 700])
    assert.equal(await t.ask('return g.held()'), true)
    await t.page.setViewportSize({ width: 844, height: 390 })
    await t.wait(200)
    assert.equal(await t.ask('return g.held()'), false)
    await t.touch('touchEnd')
    return t
  },

  'a turn during a false step waits for the robot': async () => {
    const t = await open('two')
    await t.look(27, 42)
    await t.wait(300)
    const to = await t.ask('return stage.spotOnScreen(g.scene().ends[2].spot)')
    await t.touch('touchStart', to)
    await t.touch('touchEnd')
    await t.page.waitForFunction(
      () => window.lanternturn.game().crossing() !== null,
    )
    await t.touch('touchStart', [90, 700])
    for (let i = 1; i < 14; i++) await t.touch('touchMove', [90 + i * 16, 700])
    const during = await t.ask(
      'return { crossing: g.crossing(), yaw: g.seen().look.yaw, step: !!g.step() }',
    )
    if (during.crossing !== null) assert.ok(Math.abs(during.yaw - 26.57) < 0.1)
    await t.touch('touchEnd')
    await t.wait(900)
    const { at } = await t.get()
    const block = await t.ask('return g.compiled.spots[arg].block.at', at)
    assert.ok(block[1] === 0 || block[1] === 2, 'the robot stands on a floor')
    assert.equal(await t.ask('return g.walking()'), false)
    return t
  },

  'a lift goes up and down with the finger, and stops at its ends':
    async () => {
      const t = await open('rise')
      const before = await t.get()
      for (const [by, want] of [
        [2, 2],
        [2, 3],
        [-1, 2],
        [-3, 0],
      ]) {
        await t.drag(await t.path(by, 'lift'))
        const after = await t.get()
        assert.equal(after.value, want)
        assert.equal(after.yaw, before.yaw)
        assert.equal(after.pitch, before.pitch)
      }
      return t
    },

  'a swipe to the side turns the scene, also on the tower': async () => {
    const t = await open('behind')
    const before = await t.get()
    const [x, y] = (await t.path(-1, 'tower'))[0]
    await t.drag(
      Array.from({ length: 16 }, (_, i) => [x + i * 8, y + 20 + i * 4]),
    )
    const after = await t.get()
    assert.equal(after.value, before.value)
    assert.ok(Math.abs(after.yaw - before.yaw) > 30)
    return t
  },

  'a pull at the end of the way tilts the camera': async () => {
    const t = await open('rise')
    const before = await t.get()
    await t.drag(await t.path(-1, 'lift'))
    const after = await t.get()
    assert.equal(after.value, 0)
    assert.ok(Math.abs(after.pitch - before.pitch) > 5)
    return t
  },

  'close to a view a line of light shows the way': async () => {
    const t = await open('two')
    const shown = () => t.ask('return stage.thread.group.visible')
    assert.equal(await shown(), false)
    await t.ask('g.held.setTrue()')
    await t.look(27, 24)
    assert.equal(await shown(), true)
    await t.look(27, 42)
    await t.wait(200)
    assert.equal(await shown(), false)
    return t
  },

  'after a win nothing hides the robot': async () => {
    const t = await open('look')
    const count = await t.page.evaluate(() => window.lanternturn.levels.length)
    for (let i = 0; i < count; i++) {
      const hidden = await t.page.evaluate(async (i) => {
        const { stage, game, open } = window.lanternturn
        const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
        open(i)
        const g = game()
        const last = g.level.wanted.at(-1)
        for (const part of g.parts) {
          if (part.id in last.state) part.value.set(last.state[part.id])
        }
        await wait(800)
        g.glide.setFalse()
        g.look.set(g.scene().views.at(-1).look)
        g.at.set(g.goal)
        g.won.setTrue()
        await wait(3200)
        const at = stage.robot.root.position.clone()
        at.y += 0.7
        stage.rayTo(...stage.toScreen(at))
        const { ray } = stage.raycaster
        const [hit] = stage.raycaster.intersectObjects(
          stage.pieces.map((p) => p.object),
          true,
        )
        return !!hit && hit.distance < ray.origin.distanceTo(at) - 0.4
      }, i)
      assert.equal(hidden, false, `level ${i + 1}`)
    }
    return t
  },

  'the robot rides on the lift': async () => {
    const t = await open('rise')
    await t.ask('g.at.set(g.scene().ends[1].spot)')
    await t.drag(await t.path(3, 'lift'))
    const [x, y] = await t.ask('return stage.spotOnScreen(g.at())')
    const [rx, ry] = await t.ask(
      'return stage.toScreen(stage.robot.root.position.clone())',
    )
    assert.equal((await t.get()).value, 3)
    assert.ok(Math.hypot(rx - x, ry - y) < 8, 'the robot is not on the lift')
    return t
  },

  'after the win the world turns, and the finger still helps': async () => {
    const t = await open('look')
    await t.ask('g.at.set(g.goal); g.won.setTrue()')
    const before = await t.get()
    await t.wait(3500)
    const after = await t.get()
    assert.ok(Math.abs(after.yaw - before.yaw) > 5, 'it stands still')
    await t.drag(Array.from({ length: 12 }, (_, i) => [90 + i * 12, 640]))
    assert.ok(Math.abs((await t.get()).yaw - after.yaw) > 30)
    return t
  },

  'the lamp shows a turn, a pull and a tap': async () => {
    const t = await open('ferry')
    const kind = () => t.ask('return g.hint()?.kind ?? null')
    const press = async () => {
      await t.page.getByLabel('Hint').tap()
      await t.wait(200)
      return kind()
    }
    assert.equal(await press(), 'part')
    await t.ask('g.pullPart(g.parts[0], -1)')
    await t.wait(700)
    assert.equal(await kind(), null)
    assert.equal(await press(), 'turn')
    await t.drag(Array.from({ length: 8 }, (_, i) => [90 + i * 6, 700]))
    assert.equal(await kind(), 'turn')
    await t.look(34, 29)
    await t.wait(1600)
    assert.equal(await kind(), 'walk')
    return t
  },

  'small phone: the wheel is still big enough': async () => {
    const t = await open('ferry', { width: 320, height: 568 })
    const before = await t.get()
    await t.drag(await t.path(1))
    assert.equal((await t.get()).value, before.value + 1)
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
      console.log(`✖ ${name}\n  ${error.message}`)
      return false
    }
  }),
)
await browser.close()
process.exit(results.every(Boolean) ? 0 : 1)
