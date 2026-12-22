// Opens every preview in its own clean browser session and waits for the result.
// Usage: PLAYWRIGHT=<folder with playwright in node_modules> \
//   node scripts/check.mjs <base address> <folder for screenshots> [core/1426 gallery/1431 ...]
import { mkdirSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'

const [base, shots, ...only] = process.argv.slice(2)
const { chromium } = createRequire(resolve(process.env.PLAYWRIGHT, 'package.json'))('playwright')
const root = join(import.meta.dirname, '..')
const pages = ['core', 'gallery'].flatMap((kind) =>
  readdirSync(join(root, kind, 'prs')).map((file) => `${kind}/${file.replace('.js', '')}`),
)
mkdirSync(shots, { recursive: true })
const browser = await chromium.launch()

const text = async (locator) => (await locator.innerText()).replace(/\s+/g, ' ').trim()

async function checkCore(page, pr, control) {
  await page.goto(`${base}/core/index.html?pr=${pr}${control ? '&control' : ''}`)
  const done = page.getByRole('status').filter({ hasText: /^Done/ })
  await done.or(page.getByRole('alert')).waitFor({ timeout: 90_000 })
  const rows = []
  for (const row of await page.locator('#results tr, #proof tr').all()) rows.push(await text(row))
  // Ask the frames, and do not trust the text of the page.
  const frames = page.frames().filter((frame) => frame.url().endsWith('frame.html'))
  const own = await Promise.all(
    frames.map((frame) =>
      frame.evaluate(() => {
        globalThis.__probe = Math.random()
        return [globalThis.__probe, globalThis.__REATOM.version]
      }),
    ),
  )
  rows.push(`frames: ${frames.length}, separate globals: ${new Set(own.map(([p]) => p)).size}`)
  return { rows, ok: await done.isVisible() }
}

async function checkGallery(page, pr) {
  await page.goto(`${base}/gallery/index.html?pr=${pr}`)
  const rows = []
  const buttons = page.locator('#bar button')
  await buttons.first().waitFor()
  for (let i = 0; i < (await buttons.count()); i++) {
    const button = buttons.nth(i)
    await button.click()
    const gallery = page.frameLocator('#gallery')
    const photos = gallery.locator('img[src^="blob:"]')
    const open = gallery.getByRole('button', { name: /open folder/i }).first()
    // The second build restores the folder that the first one opened.
    await photos.first().or(open).first().waitFor({ timeout: 30_000 })
    if (!(await photos.count())) await open.click()
    await photos.nth(5).waitFor({ timeout: 60_000 })
    await page.waitForTimeout(1500)
    const loaded = await photos.evaluateAll((all) => all.filter((img) => img.naturalWidth > 0).length)
    rows.push(`${await text(button)}: ${loaded} photos on screen. ${await text(page.locator('#atoms'))}`)
    await page.screenshot({ path: join(shots, `gallery-${pr}-${i}.png`) })
  }
  return { rows, ok: true }
}

let failed = false
await Promise.all(
  (only.length ? only : pages).map(async (name) => {
    const [kind, pr, control] = name.split('/')
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
    const page = await context.newPage()
    const problems = []
    page.on('console', (message) => {
      if (['error', 'warning'].includes(message.type())) problems.push(`${message.type()}: ${message.text()} ${message.location().url}`)
    })
    page.on('pageerror', (error) => problems.push(`page error: ${error.message}`))
    page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`))
    const check = kind === 'core' ? checkCore : checkGallery
    const result = await check(page, pr, control).catch((error) => ({ rows: [error.message], ok: false }))
    const ok = result.ok && !problems.length
    failed ||= !ok
    await page.screenshot({ path: join(shots, `${name.replaceAll('/', '-')}.png`), fullPage: true })
    console.log([`== ${name}: ${ok ? 'ok' : 'FAILED'}`, ...result.rows, ...problems].join('\n  '))
    await context.close()
  }),
)
await browser.close()
process.exitCode = failed ? 1 : 0
