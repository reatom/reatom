// Play the last garden, then check every note against the actual 3D droplets.
import assert from 'node:assert/strict'
import { args, gardens, play } from './film.mjs'
import { SCORE } from '../src/score.ts'

args.levels = '11'
await gardens(
  async (page, job) => {
    const errors = []
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.evaluate(() => {
      const { stage } = window.winkwater
      window.notes = []
      stage.events.phrase = (i) => window.notes.push([i, stage.ending.time])
    })
    await page.evaluate(play, job)
    const advance = async (seconds) =>
      page.evaluate(
        async (frames) => {
          while (frames-- > 0) await window.tick()
          window.draw()
        },
        Math.round(seconds * job.fps),
      )
    const score = async () => {
      const notes = await page.evaluate(() => window.notes)
      assert.equal(notes.length, SCORE.length)
      notes.forEach(([i, t], j) => {
        assert.equal(i, j)
        assert.ok(Math.abs(t - SCORE[i]) <= 1 / job.fps + 0.00001)
      })
    }
    await advance(7)
    await score()
    const keys = page.locator('[data-petal]')
    assert.equal(await keys.count(), SCORE.length)
    for (const [width, height] of [
      [320, 596],
      [844, 390],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height })
      await page.evaluate(() => window.winkwater.stage.resize())
      await advance(0.1)
      const misses = await page.evaluate(() => {
        const { camera, lights } = window.winkwater.stage.ending
        return lights
          .map((o, i) => {
            const p = o.getWorldPosition(o.position.clone()).project(camera)
            const target = document.elementFromPoint(
              ((1 + p.x) * innerWidth) / 2,
              ((1 - p.y) * innerHeight) / 2,
            )
            return target?.getAttribute('data-petal') === String(i) ? null : i
          })
          .filter((i) => i !== null)
      })
      assert.deepEqual(misses, [])
    }
    for (let i = 0; i < SCORE.length; i++) {
      const key = keys.nth(i)
      if (i % 2) await key.press('Enter')
      else await key.tap()
      await advance(0.1)
      assert.ok(
        await page.evaluate(
          (i) => window.winkwater.stage.ending.lights[i].visible,
          i,
        ),
      )
    }
    await page.getByLabel('Sound on').click()
    const replay = page.getByLabel('Replay ending')
    await replay.click()
    await advance(1)
    await page.evaluate(() => {
      window.notes = []
    })
    await replay.click()
    await advance(6)
    await score()
    await page.getByLabel('Sound off').click()
    await page.getByLabel('Gardens', { exact: true }).click()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.getByLabel('Play ending').click()
    await advance(0.12)
    assert.ok(
      await page.evaluate(() => {
        const { petals, visitor } = window.winkwater.stage.ending
        return petals.every((p) => p.scale.x === 1) && visitor.root.visible
      }),
    )
    await page.getByLabel('Gardens', { exact: true }).click()
    await page.locator('[data-garden="eye"]').click()
    await advance(4.5)
    assert.equal(await keys.count(), 0)
    assert.equal(
      await page.evaluate(() => window.winkwater.stage.canvas.style.opacity),
      '1',
    )
    assert.deepEqual(errors, [])
    console.log(
      job.fps,
      'fps, all notes, touch, keyboard, replay, mute, reduced motion and return',
    )
  },
  [60, 30],
)
