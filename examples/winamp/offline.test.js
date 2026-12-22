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

test('a failed precache leaves online playback available', async (t) => {
  const { context, url, outDir } = await serve(t, '/')
  await rm(join(outDir, 'icon-512.png'))
  const fallback = await fetch(url + 'icon-512.png')
  assert.equal(fallback.status, 200)
  assert.match(fallback.headers.get('content-type'), /text\/html/)
  const player = await context.newPage()
  await player.goto(url)
  await player.getByRole('button', { name: 'Playlist options' }).click()
  await player.getByText('Offline setup failed').waitFor()
  await play(player)
})
