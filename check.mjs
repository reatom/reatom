// Usage: node check.mjs <folder with playwright> <page address, or "local"> <folder for screenshots>
import { mkdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { extname, join, resolve } from 'node:path'
const [playwright, address, shots] = process.argv.slice(2)
const { chromium, webkit, devices } = createRequire(resolve(playwright, 'package.json'))('playwright')
mkdirSync(shots, { recursive: true })
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }
const server = createServer((request, response) => {
  try {
    const path = request.url.split('?')[0]
    const file = join(import.meta.dirname, path === '/' ? 'index.html' : path)
    response.setHeader('content-type', types[extname(file)] ?? 'text/plain')
    response.end(readFileSync(file))
  } catch { response.writeHead(404).end() }
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const url = address === 'local' ? `http://127.0.0.1:${server.address().port}/` : address
let failed = 0
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', name, detail) }

async function visit(name, browser, options, before) {
  const context = await browser.newContext(options)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(String(error)))
  if (before) await page.addInitScript(before)
  // Records every native transition with the first frame of the picture.
  await page.addInitScript(() => {
    window.log = []
    const native = document.startViewTransition
    if (!native) return
    document.startViewTransition = function (update) {
      const transition = native.call(this, update)
      const entry = {}
      window.log.push(entry)
      transition.ready.then(() => {
        const all = document.getAnimations()
        const group = all.find((a) => a.effect.pseudoElement === '::view-transition-group(photo)')
        entry.names = all.map((a) => a.effect.pseudoElement)
        entry.from = parseFloat(group?.effect.getKeyframes()[0].width)
        if (window.hold) for (const a of all) { a.pause(); a.currentTime = window.hold }
      }, (error) => (entry.error = error.name))
      transition.finished.then(() => (entry.finished = true))
      return transition
    }
  })
  await page.goto(url)
  const pass = page.getByText('Open the page', { exact: true })
  await page.waitForTimeout(address === 'local' ? 0 : 1500)
  if (await pass.count()) await pass.click()
  await page.locator('html[data-ready]').waitFor({ timeout: 30000 })
  return { page, context, errors, name }
}
const done = async ({ page, context, errors, name }) => { check(`${name}: no page errors`, !errors.length, errors.join()); await context.close() }
const open = (page, i = 0) => page.locator('.thumb').nth(i).click()
const viewer = (page) => page.locator('.viewer')
const settled = (page, n) => page.waitForFunction((n) => window.log.length === n && window.log.at(-1).finished, n)

const phone = { ...devices['iPhone 15'], defaultBrowserType: undefined }
const phases = {
  async animated(browser) {
    const v = await visit('phone', browser, phone); const { page } = v
    await page.screenshot({ path: join(shots, 'phone-list.png') })
    const thumb = await page.locator('.thumb img').nth(2).evaluate((e) => e.getBoundingClientRect().width)
    await open(page, 2); await settled(page, 1)
    check('open: picture starts from the small one', Math.abs((await page.evaluate(() => log[0].from)) - thumb) < 1)
    await page.screenshot({ path: join(shots, 'phone-open.png') })
    check('open: focus is on Close', await page.evaluate(() => document.activeElement.textContent.trim() === 'Close'))
    await page.keyboard.press('Escape'); await settled(page, 2)
    check('close: picture starts from the big one', (await page.evaluate(() => log[1].from)) > thumb * 1.8)
    check('close: viewer is gone, focus is back', (await viewer(page).count()) === 0 && (await page.evaluate(() => document.activeElement.dataset.id)) === 'dusk')
    await page.evaluate(() => (window.hold = 90)); await open(page, 2)
    await page.waitForFunction(() => log[2]?.names); await page.waitForTimeout(100)
    await page.screenshot({ path: join(shots, 'phone-middle.png') })
    await done(v)
  },
  async off(browser) {
    const v = await visit('switch off', browser, phone); const { page } = v
    await page.locator('.switch input').click(); await open(page, 1); await viewer(page).waitFor()
    check('off: opens without a transition', (await page.evaluate(() => log.length)) === 0)
    await done(v)
  },
  async reduced(browser) {
    const v = await visit('reduced motion', browser, { ...phone, reducedMotion: 'reduce' }); const { page } = v
    await open(page, 1); await settled(page, 1)
    check('reduced motion: opens, no running animation', (await viewer(page).count()) === 1 && !(await page.evaluate(() => log[0].names.length)))
    await done(v)
  },
  async unsupported(browser) {
    const v = await visit('no support', browser, phone, () => { delete Document.prototype.startViewTransition }); const { page } = v
    await open(page, 1); await viewer(page).waitFor()
    check('no support: opens, note is visible', await page.locator('.note').isVisible())
    await done(v)
  },
  async slow(browser) {
    const v = await visit('slow phone', browser, phone); const { page } = v
    const session = await v.context.newCDPSession(page)
    await session.send('Emulation.setCPUThrottlingRate', { rate: 6 })
    const wrong = await page.evaluate(async () => {
      const small = document.querySelector('.thumb img').getBoundingClientRect().width; let wrong = 0
      const until = async (n) => { while (!(log.length === n && log.at(-1).from !== undefined)) await new Promise((r) => setTimeout(r, 5)); document.getAnimations().forEach((a) => a.finish()); while (!log.at(-1).finished) await new Promise((r) => setTimeout(r, 5)) }
      for (let i = 0; i < 25; i++) {
        document.querySelector('.thumb').click(); await until(i * 2 + 1); if (!(Math.abs(log.at(-1).from - small) < 1)) wrong++
        document.querySelector('.viewer button').click(); await until(i * 2 + 2); if (!(log.at(-1).from > small * 1.8)) wrong++
      }
      return wrong
    })
    check('6x slower CPU: 50 transitions start from the old view', wrong === 0, `${wrong} wrong`)
    await done(v)
  },
  async fast(browser) {
    const v = await visit('fast taps', browser, phone); const { page } = v
    await page.evaluate(() => { const t = document.querySelectorAll('.thumb'); t[0].click(); t[1].click(); t[2].click() })
    await page.waitForFunction(() => log.length === 3 && log[2].finished)
    check('three taps at once: the last one wins', (await viewer(page).getAttribute('aria-label')) === 'Dusk ridge')
    await done(v)
  },
  async desktop(browser) {
    const v = await visit('desktop', browser, { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' }); const { page } = v
    await page.screenshot({ path: join(shots, 'desktop-list.png') })
    await open(page, 4); await settled(page, 1); await page.screenshot({ path: join(shots, 'desktop-open.png') })
    await done(v)
  },
}
const chrome = await chromium.launch(); const safari = await webkit.launch()
await Promise.all([...Object.values(phases).map((run) => run(chrome)), (async () => {
  const v = await visit('WebKit phone', safari, phone); const { page } = v
  const thumb = await page.locator('.thumb img').first().evaluate((e) => e.getBoundingClientRect().width)
  await open(page); await settled(page, 1)
  check('WebKit: picture starts from the small one', Math.abs((await page.evaluate(() => log[0].from)) - thumb) < 1)
  await done(v)
})()].map((p) => p.catch((error) => check('run', false, error.message))))
await chrome.close(); await safari.close(); server.close()
process.exitCode = failed ? 1 : 0
