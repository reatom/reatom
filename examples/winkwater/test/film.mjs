import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import assert from 'node:assert/strict'
import { levels } from '../src/levels/index.ts'

export const { values: args } = parseArgs({
  options: {
    url: { type: 'string', default: 'http://localhost:5381/' },
    levels: { type: 'string' },
    fps: { type: 'string', default: '60' },
    sheet: { type: 'boolean' },
    out: { type: 'string', default: process.env.OUT || 'winkwater-checks' },
  },
})
export function save(name, data) {
  mkdirSync(args.out, { recursive: true })
  writeFileSync(
    args.out + '/' + name,
    data.startsWith('data:') ? Buffer.from(data.split(',')[1], 'base64') : data,
  )
}
export function clock(fps) {
  let n = 0,
    id = 0,
    seed = 431
  Math.random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
  const timers = new Map(),
    frames = new Map()
  performance.now = () => (n * 1000) / fps
  window.requestAnimationFrame = (f) => {
    frames.set(++id, f)
    return id
  }
  window.cancelAnimationFrame = (i) => frames.delete(i)
  window.setTimeout = (f, delay = 0, ...a) => {
    timers.set(++id, {
      at: performance.now() + Number(delay),
      run: () => f(...a),
    })
    return id
  }
  window.clearTimeout = (i) => timers.delete(i)
  window.tick = async () => {
    n++
    for (const [i, t] of [...timers].sort((a, b) => a[1].at - b[1].at)) {
      if (t.at <= performance.now() && timers.delete(i)) {
        t.run()
        // Flush the async walk, including its wrapped continuation.
        for (let j = 0; j < 12; j++) await Promise.resolve()
      }
    }
    for (const [i, f] of [...frames]) if (frames.delete(i)) f(performance.now())
    return n
  }
}

export async function gardens(work, rates = [+args.fps]) {
  const browser = await chromium.launch({
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
  })
  try {
    const ids =
      args.levels?.split(',').map(Number) ?? levels.map((_, i) => i + 1)
    const jobs = rates.flatMap((fps) => ids.map((level) => ({ level, fps })))
    await Promise.all(
      Array.from({ length: 3 }, async () => {
        while (jobs.length) {
          const job = jobs.shift()
          assert.ok([30, 60].includes(job.fps))
          const page = await browser.newPage({
            viewport: { width: 320, height: 692 },
            hasTouch: true,
          })
          const errors = []
          page.on('pageerror', (e) => errors.push(e.stack))
          try {
            await page.addInitScript(clock, job.fps)
            const reset = async () => {
              await page.goto(args.url)
              assert.deepEqual(errors, [])
              await page.evaluate(async () => {
                const s = window.winkwater.stage
                window.rules = await import('/src/rules.ts')
                window.draw = s.render.bind(s)
                // Only rasterise requested frames. Update transforms on every tick.
                s.render = () => s.scene.updateMatrixWorld(true)
                s.canvas.setPointerCapture = () => {}
              })
            }
            await reset()
            await work(page, job, reset)
            assert.deepEqual(errors, [])
          } finally {
            await page.close()
          }
        }
      }),
    )
  } finally {
    await browser.close()
  }
}

// First pass locates events for the seven-frame strips.
export async function play({
  level,
  fps,
  events = [],
  stress = false,
  rotate = false,
  restart = false,
}) {
  const { stage: s, game, open } = window.winkwater
  let frame = 0,
    step = null,
    prior = '',
    half = false,
    retap = false,
    away = false
  const marks = []
  const mark = (name) => marks.push([frame, name])
  const sheet = document.createElement('canvas')
  sheet.width = 7 * 240
  sheet.height = events.length * 539
  const ctx = sheet.getContext('2d')
  const shots = new Map()
  events.forEach(([n, label], row) => {
    for (let k = -3; k <= 3; k++) {
      if (!shots.has(n + k)) shots.set(n + k, [])
      shots.get(n + k).push([row, k, label])
    }
  })
  const pointer = (kind, [clientX, clientY]) =>
    s.canvas.dispatchEvent(
      new PointerEvent('pointer' + kind, {
        pointerId: 1,
        clientX,
        clientY,
        pointerType: 'touch',
      }),
    )
  const advance = async (count = 1) => {
    for (let i = 0; i < Math.round(count); i++) {
      frame = await window.tick()
      const g = game(),
        now = g.step()
      if (now !== step) {
        step = now
        if (step) mark(step.link.kind + ' ' + step.from + '→' + step.to)
      }
      const tags = [
        g.state().view ? 'join' : '',
        g.won() ? 'win' : '',
        ...s.pieces
          .filter((p) => p.id && p.live !== Math.round(p.live))
          .map((p) => p.id),
        ...s.stems
          .filter((x) => x.grown > 0 && x.grown < 1)
          .map((x) => 'stem ' + x.id),
        ...s.cups
          .filter((x) => x.full > 0.03 && x.full < 0.97)
          .map(() => 'cup'),
        ...s.ferns
          .filter((x) => x.grown > 0.45 && x.grown < 1)
          .map(() => 'fern'),
        s.flight > 0 && s.flight < 2.4
          ? 'flight'
          : s.flight >= 2.4 && s.flight < 3.2
            ? 'path flower'
            : '',
        s.wink.pourTime >= 0 ? 'pour' : '',
        s.wink.drops.children.some((x) => x.visible) ? 'stream' : '',
        s.bloom > 0.01 && s.bloom < 0.96 ? 'bloom' : '',
        s.wonTime > 1.7 ? 'joy' : '',
      ]
        .filter(Boolean)
        .join(' ')
      if (tags !== prior) {
        mark(tags || 'rest')
        prior = tags
      }
      if (
        step &&
        Math.abs(performance.now() - step.start - step.ms / 2) < 500 / fps
      ) {
        if (step.link.kind === 'joint') {
          mark('cross')
          if (stress && !away) {
            mark('turn on joint')
            g.turn(65, 0)
            away = true
          }
        } else if (stress && !retap) {
          mark('retap')
          const p = s.spotOnScreen(step.from)
          pointer('down', p)
          pointer('up', p)
          retap = true
        }
      }
      for (const [time, at, name] of [
        [s.flight, 1.8, 'butterfly'],
        [s.flight, 2.8, 'opening'],
        [s.wonTime, 0.8, 'pouring'],
        [s.wonTime, 1.45, 'flower'],
        [s.wonTime, 1.94, 'jump'],
        [s.lean, 1.4, 'stem side'],
      ])
        if (time >= at && time - 1 / fps < at) mark(name)
      if (
        (stress || rotate) &&
        (g.busy() ||
          g.walking() ||
          g.won() ||
          tags.includes('cup') ||
          (rotate && g.loose()))
      )
        g.turn((Math.sin((frame * 8) / fps) * 45) / fps, 0)
      if (shots.has(frame)) {
        window.draw()
        for (const [row, k, label] of shots.get(frame)) {
          const x = (k + 3) * 240,
            y = row * 539
          ctx.drawImage(s.canvas, x, y, 240, 519)
          ctx.fillStyle = k ? '#203040' : '#a13618'
          ctx.fillRect(x, y + 519, 240, 20)
          ctx.fillStyle = 'white'
          ctx.font = '13px monospace'
          ctx.fillText(frame + ' ' + label, x + 4, y + 534, 232)
        }
      }
    }
  }
  if (level === 1) {
    await advance(5)
    mark('title')
    open(0)
    await advance(fps * 1.5)
    mark('intro')
    await advance(fps * 1.6)
  } else open(level - 1)
  await advance(fps * 0.5)
  mark('start')
  const g = game()
  for (let i = 0; i < 40 && !g.won(); i++) {
    await g.help()
    const move = g.hint()
    if (!move) throw Error('no hint ' + level)
    const path = s.pathOf(move)
    const stop = stress && !half && move.kind === 'part' ? 0.5 : 1
    if (stop === 0.5) half = true
    let p = path(0)
    pointer('down', p)
    if (move.kind !== 'walk') {
      const count = Math.round(fps / 3)
      for (let k = 1; k <= count; k++) {
        p = path((k / count) * stop)
        pointer('move', p)
        await advance()
        if (k === count / 2) mark(move.kind)
      }
    }
    pointer('up', p)
    if (stop === 0.5) mark('release halfway')
    await advance(stress || restart ? 1 : fps * 0.5)
    for (
      let j = 0;
      g.walking() || g.busy() || g.loose() || j < fps * 0.45;
      j++
    ) {
      if (j > fps * 15) throw Error('timeout ' + level)
      if ((stress || restart) && g.won()) break
      await advance()
    }
  }
  if (!g.won()) throw Error('not won ' + level)
  if (restart) {
    await advance(fps * 0.7)
    mark('restart')
    document.querySelector('[aria-label="Restart"]').click()
    await advance(fps * 0.25)
    mark('after restart')
    await advance(fps * 1.05)
    if (game() === g || game().won() || game().walking()) throw Error('restart')
  } else if (stress) {
    mark('next')
    document.querySelector('[aria-label="Next"]').click()
    await advance(fps * 0.4)
    // The last garden opens the flower. Short previews return to the menu.
    const isMenu = document.querySelector('[aria-label="Title"]')
    const ending = document.querySelector('[data-finale]')
    if (game() === g && !s.isTitle && !isMenu && !ending) throw Error('next')
  } else {
    await advance(3.4 * fps)
    mark('green')
    await advance(4)
  }
  return {
    marks,
    frame,
    sheet: events.length ? sheet.toDataURL('image/png') : null,
    half,
    away,
    retap,
  }
}
if (import.meta.main)
  await gardens(async (page, job, reset) => {
    const { marks: events, frame } = await page.evaluate(play, job)
    const record = async () => {
      await reset()
      const result = await page.evaluate(play, { ...job, events })
      assert.deepEqual(result.marks, events)
      return result.sheet
    }
    const first = await record()
    assert.ok(first.startsWith('data:image/png;base64,'))
    // Hide Wink in a live frame. Rendering it again must restore the picture.
    assert.ok(
      await page.evaluate(() => {
        const { wink, canvas } = window.winkwater.stage
        const shot = () => {
          window.draw()
          return canvas.toDataURL()
        }
        const before = shot()
        wink.root.visible = false
        const hidden = shot()
        wink.root.visible = true
        return before !== hidden && before === shot()
      }),
    )
    assert.ok(first === (await record()), 'different film ' + job.level)
    if (args.sheet) save('garden-' + job.level + '.png', first)
    if (args.sheet) {
      const strips = []
      for (const mode of ['stress', 'restart']) {
        await reset()
        const options = { ...job, [mode]: true }
        const { marks } = await page.evaluate(play, options)
        const events = marks.filter(([, label]) =>
          [
            'restart',
            'after restart',
            'next',
            'retap',
            'release halfway',
            'turn on joint',
          ].includes(label),
        )
        await reset()
        const take = await page.evaluate(play, { ...options, events })
        assert.deepEqual(take.marks, marks)
        strips.push(take.sheet)
      }
      const extra = await page.evaluate(async (images) => {
        const c = document.createElement('canvas')
        const rows = await Promise.all(
          images.map(async (src) => {
            const img = new Image()
            img.src = src
            await img.decode()
            return img
          }),
        )
        c.width = rows[0].width
        c.height = rows[0].height + rows[1].height
        const ctx = c.getContext('2d')
        ctx.drawImage(rows[0], 0, 0)
        ctx.drawImage(rows[1], 0, rows[0].height)
        return c.toDataURL()
      }, strips)
      save('interrupt-' + job.level + '.png', extra)
    }
    console.log(job.level, frame, 'frames', events.length, 'matching strips')
  })
