import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { chromium } from 'playwright'
import { build, preview } from 'vite'

async function serve(t, base) {
  const outDir = await mkdtemp(join(tmpdir(), 'winamp-'))
  t.after(() => rm(outDir, { recursive: true, force: true }))
  const config = {
    base,
    build: { outDir, emptyOutDir: true },
    preview: { host: '127.0.0.1', port: 0 },
    logLevel: 'error',
  }
  await build(config)
  const server = await preview(config)
  t.after(() => {
    if (server.httpServer.listening) return server.close()
  })
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const context = await browser.newContext()
  context.setDefaultTimeout(10_000)
  return { context, server, url: server.resolvedUrls.local[0], outDir, config }
}

async function play(page) {
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await page.waitForFunction(
    () => document.querySelector('audio').currentTime > 0,
  )
}

test('Winamp opens and plays offline under the docs base', async (t) => {
  const { context, server, url, outDir } = await serve(
    t,
    '/docs/examples/winamp/',
  )
  const first = await context.newPage()
  await first.goto(url)
  await first.getByRole('button', { name: 'Playlist options' }).click()
  await first.getByText('Ready offline').waitFor()

  const client = await context.newCDPSession(first)
  const { manifest, errors } = await client.send('Page.getAppManifest')
  assert.deepEqual(errors, [])
  assert.equal(manifest.startUrl, url)
  assert.equal(manifest.scope, url)
  const { installabilityErrors } = await client.send(
    'Page.getInstallabilityErrors',
  )
  assert.deepEqual(installabilityErrors, [])

  await first.close()
  await server.close()
  await context.setOffline(true)
  const player = await context.newPage()
  const response = await player.goto(url + '?offline#music')
  assert.ok(response.fromServiceWorker())
  await play(player)
  assert.equal(await player.locator('.track').count(), 4)

  const assets = await readdir(join(outDir, 'assets'))
  await player.evaluate(async (assets) => {
    for (const file of assets) {
      const response = await fetch('assets/' + file)
      if (!response.ok) throw new Error(file)
    }
  }, assets)
})

test('an update waits for the player to close and preserves unrelated caches', async (t) => {
  const { context, url, config } = await serve(t, '/')
  const player = await context.newPage()
  await player.goto(url)
  await play(player)
  await player.waitForFunction(() => navigator.serviceWorker.controller)
  await player.evaluate(async () => {
    await caches.open('another-app')
  })
  await build({
    ...config,
    plugins: [
      {
        name: 'test-update',
        transformIndexHtml: (html) =>
          html.replace('Winamp · Reatom JSX', 'Updated player'),
      },
    ],
  })
  const update = context.waitForEvent('serviceworker')
  await player.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    await registration.update()
  })
  await player.getByRole('button', { name: 'Playlist options' }).click()
  await player.getByText(/Update on next launch/).waitFor()
  assert.equal(
    await player.locator('audio').evaluate((audio) => audio.paused),
    false,
  )
  const next = await update
  await player.close()
  // Closing a tab can finish before the browser promotes the waiting worker.
  await next.evaluate(async () => {
    const waiting = self.registration.waiting
    if (waiting)
      await new Promise((resolve) =>
        waiting.addEventListener('statechange', () => resolve(), {
          once: true,
        }),
      )
  })

  await context.setOffline(true)
  const updated = await context.newPage()
  await updated.goto(url + 'index.html')
  assert.equal(await updated.title(), 'Updated player')
  const names = await updated.evaluate(() => caches.keys())
  assert.ok(names.includes('another-app'))
  assert.equal(names.length, 2)
})

test('an online launch repairs a deleted cache before going offline', async (t) => {
  const { context, server, url } = await serve(t, '/')
  const player = await context.newPage()
  await player.goto(url)
  await player.waitForFunction(() => navigator.serviceWorker.controller)
  await player.evaluate(async () => {
    for (const name of await caches.keys()) await caches.delete(name)
  })
  await player.reload()
  await player.waitForFunction(
    async () => !!(await caches.match(location.href)),
  )
  await player.getByRole('button', { name: 'Playlist options' }).click()
  await player.getByText('Ready offline').waitFor()
  await server.close()
  await context.setOffline(true)
  await player.reload()
  await play(player)
  await player.evaluate(async () => {
    for (const name of await caches.keys()) await caches.delete(name)
  })
  await player.getByRole('button', { name: 'Playlist options' }).click()
  await player.getByText('Offline setup failed').waitFor()
})

test('a failed precache allows playback and retries when MISC reopens', async (t) => {
  const { context, url, outDir, config } = await serve(t, '/')
  await rm(join(outDir, 'icon-512.png'))
  const fallback = await fetch(url + 'icon-512.png')
  assert.equal(fallback.status, 200)
  assert.match(fallback.headers.get('content-type'), /text\/html/)
  const player = await context.newPage()
  await player.goto(url)
  await player.getByRole('button', { name: 'Playlist options' }).click()
  await player.getByText('Offline setup failed').waitFor()
  await play(player)

  await build(config)
  await player.getByRole('button', { name: 'Playlist options' }).click()
  await player.getByText('Ready offline', { exact: true }).waitFor()
  await player.waitForFunction(() => navigator.serviceWorker.controller)
  assert.equal(await player.locator('audio').evaluate((el) => el.paused), false)
})

test('metal controls pair press and release offline and respect the sound settings', async (t) => {
  const { context, server, url } = await serve(t, '/')
  const first = await context.newPage()
  await first.goto(url)
  await first.waitForFunction(() => navigator.serviceWorker.controller)
  await first.close()
  await server.close()
  await context.setOffline(true)

  const page = await context.newPage()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    // Observe the decoded offline sprite and leave real playback intact.
    window.strokes = []
    const decode = AudioContext.prototype.decodeAudioData
    AudioContext.prototype.decodeAudioData = async function (...args) {
      const buffer = await decode.apply(this, args)
      window.decoded = true
      return buffer
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (when, offset, duration) {
      window.strokes.push({ when, offset, duration })
      return start.call(this, when, offset, duration)
    }
  })
  const strokes = () => page.evaluate(() => window.strokes.splice(0))
  await page.goto(url)
  await page.waitForFunction(() => window.decoded)
  const stop = page.getByRole('button', { name: 'Stop', exact: true })
  await stop.hover()
  await page.mouse.down()
  const [down] = await strokes()
  await page.mouse.move(0, 0)
  await page.mouse.up()
  const releases = await strokes()
  assert.equal(releases.length, 1)
  assert.ok(Math.abs(releases[0].offset - down.offset - down.duration) < 1e-6)
  assert.ok(releases[0].when > down.when)

  await stop.press('Enter')
  assert.equal((await strokes()).length, 2)
  await page.keyboard.press('ArrowRight')
  assert.equal((await strokes()).length, 2)
  await page.keyboard.press('m')
  await strokes()
  await stop.click()
  assert.equal((await strokes()).length, 0)
  await page.keyboard.press('m')
  const preamp = page.getByRole('slider', { name: 'PREAMP' })
  await preamp.press('ArrowUp')
  assert.equal(
    await page.locator('.readout strong').textContent(),
    'PREAMP  0.5 dB',
  )
  await preamp.press('ArrowDown')
  assert.equal((await strokes()).length, 1)

  const misc = page.getByRole('button', { name: 'Playlist options' })
  const sounds = page.getByRole('button', { name: 'Control sounds' })
  await misc.click()
  await sounds.click()
  await page.reload()
  await page.waitForFunction(() => window.decoded)
  await misc.click()
  assert.equal(await sounds.getAttribute('aria-pressed'), 'false')
  await stop.click()
  assert.equal((await strokes()).length, 0)
})

test('system media controls share the player transport', async (t) => {
  const { context, url } = await serve(t, '/')
  const page = await context.newPage()
  await page.addInitScript(() => {
    const session = navigator.mediaSession
    const register = session.setActionHandler.bind(session)
    const handlers = new Map()
    session.setActionHandler = (name, handler) => {
      register(name, handler)
      handlers.set(name, handler)
    }
    window.mediaAction = (action, details) =>
      handlers.get(action)({ action, ...details })
  })
  await page.goto(url)
  await page.evaluate(() => {
    window.mediaAction('seekto', { seekTime: 5 })
    window.mediaAction('seekforward')
    window.mediaAction('seekbackward', { seekOffset: 2 })
  })
  await page.waitForFunction(
    () => document.querySelector('.seek').value === '13',
  )
  await play(page)
  const title = await page.evaluate(() => navigator.mediaSession.metadata.title)
  assert.ok(title)
  const audio = page.locator('audio')
  await page.evaluate(() => window.mediaAction('pause'))
  assert.equal(await audio.evaluate((el) => el.paused), true)
  assert.equal(
    await page.evaluate(() => navigator.mediaSession.playbackState),
    'paused',
  )
  await page.evaluate(() => {
    window.mediaAction('seekto', { seekTime: 5 })
    window.mediaAction('seekforward')
    window.mediaAction('seekbackward', { seekOffset: 2 })
  })
  assert.equal(await audio.evaluate((el) => el.currentTime), 13)
  await page.evaluate(() => window.mediaAction('previoustrack'))
  assert.equal(await audio.evaluate((el) => el.currentTime), 0)
  await page.evaluate(() => window.mediaAction('play'))
  await page.waitForFunction(
    () => navigator.mediaSession.playbackState === 'playing',
  )
  await page.evaluate(() => window.mediaAction('nexttrack'))
  await page.waitForFunction(
    (first) =>
      navigator.mediaSession.metadata.title !== first &&
      !document.querySelector('audio').paused,
    title,
  )
  await page.evaluate(() => window.mediaAction('previoustrack'))
  await page.waitForFunction(
    (first) =>
      navigator.mediaSession.metadata.title === first &&
      !document.querySelector('audio').paused,
    title,
  )
  await page.evaluate(() => window.mediaAction('stop'))
  assert.deepEqual(await audio.evaluate((el) => [el.paused, el.currentTime]), [
    true,
    0,
  ])
})
