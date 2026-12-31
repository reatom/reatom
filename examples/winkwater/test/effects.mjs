// Run against the dev server. Compare frames with one effect switched off.
import assert from 'node:assert/strict'

import { args, gardens, play } from './film.mjs'

args.levels ??= '1,9'

await gardens(
  async (page, job, reset) => {
    const errors = []
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    const pond = await page.evaluate(
      (i) => !!window.winkwater.levels[i].pond,
      job.level - 1,
    )
    if (pond) {
      // Tap the middle, watch the simulation run, and let it go back to sleep.
      const tap = async ({ level, fps }) => {
        const { stage: s, open } = window.winkwater
        open(level - 1)
        await window.tick()
        const [clientX, clientY] = s.toScreen(s.pond.surface.position)
        for (const kind of ['down', 'up'])
          s.canvas.dispatchEvent(
            new PointerEvent('pointer' + kind, {
              pointerId: 1,
              pointerType: 'touch',
              clientX,
              clientY,
            }),
          )
        const waves = s.pond.ripples
        for (let i = 0; i < fps / 2; i++) await window.tick()
        const shot = () => {
          window.draw()
          return s.canvas.toDataURL()
        }
        const wet = shot()
        const amount = waves.amount.value
        waves.amount.value = 0
        const changed = wet !== shot()
        waves.amount.value = amount
        const stable = wet === shot()
        for (let i = 0; i < fps * 3; i++) await window.tick()
        return { changed, stable, asleep: !waves.height.value }
      }
      const expected = { changed: true, stable: true, asleep: true }
      assert.deepEqual(await page.evaluate(tap, job), expected)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await reset()
      assert.deepEqual(await page.evaluate(tap, job), {
        ...expected,
        changed: false,
      })
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await reset()
    }

    await page.evaluate(async () => {
      const { stage: s } = window.winkwater
      const { soul } = await import('/src/view/soul.ts')
      const result = (window.effects = {
        brush: false,
        prints: false,
        wing: false,
      })
      const update = s.render
      const shot = () => {
        window.draw()
        return s.canvas.toDataURL()
      }
      s.render = () => {
        update()
        const brush = soul.uBrush.value
        if (!result.brush && s.game.step() && brush.w > 0.7) {
          const before = shot()
          const power = brush.w
          brush.w = 0
          result.brush = shot() !== before
          brush.w = power
        }
        if (!result.prints && s.tracks.mesh.visible) {
          const before = shot()
          s.tracks.mesh.visible = false
          result.prints = shot() !== before
          s.tracks.mesh.visible = true
        }
        if (s.pond && s.flight && s.pond.ripples.amount.value > 0)
          result.wing = true
      }
    })
    await page.evaluate(play, job)
    const result = await page.evaluate(() => window.effects)
    if (job.level === 1) assert.ok(result.brush && result.prints)
    assert.equal(result.wing, pond)
    assert.deepEqual(errors, [])
    console.log(job.level, job.fps, result)
  },
  [30, 60],
)
