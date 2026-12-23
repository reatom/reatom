// Opens the previews on htmlpreview.github.io, each in its own clean browser session.
// Usage: PLAYWRIGHT=<folder with playwright in node_modules> \
//   node scripts/check.mjs [--local] <folder for screenshots> [core/1426 gallery/1431 ...]
// `--local` gives htmlpreview the files of this checkout instead of the pushed ones.
// BROWSER=webkit uses WebKit with an iPhone profile. A name with `#control` is allowed.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'

const args = process.argv.slice(2)
const local = args[0] === '--local' && args.shift()
const [shots, ...only] = args
const playwright = createRequire(resolve(process.env.PLAYWRIGHT, 'package.json'))('playwright')
const engine = process.env.BROWSER ?? 'chromium'
const root = join(import.meta.dirname, '..')
const branch = 'explore/previews'
const address = (name) => {
  const [path, hash] = name.split('#')
  return `https://htmlpreview.github.io/?https://github.com/reatom/reatom/blob/${branch}/${path}.html${hash ? `#${hash}` : ''}`
}
const pages = ['core', 'gallery'].flatMap((kind) =>
  readdirSync(join(root, kind))
    .filter((file) => /^\d+.*\.html$/.test(file))
    .map((file) => `${kind}/${file.replace('.html', '')}`),
)
mkdirSync(shots, { recursive: true })
const browser = await playwright[engine].launch()

const text = async (locator) => (await locator.innerText()).replace(/\s+/g, ' ').trim()

const sha256 = (data) => createHash('sha256').update(data).digest('hex')

/**
 * Compares the code that the browser has parsed in each iframe with the published
 * packages, downloaded here once more. The page itself is not asked.
 */
async function verifyBuilds(page, pr, control) {
  const { builds } = (await import(join(root, 'core/prs', `${pr}.js`))).default
  const session = await page.context().newCDPSession(page)
  const frameOf = new Map()
  const parsed = new Map()
  session.on('Runtime.executionContextCreated', ({ context }) =>
    frameOf.set(context.id, context.auxData.frameId),
  )
  // The page also makes the frame and the scenarios from blob addresses.
  const own = await page.evaluate(() => [preview.frameUrl, preview.scenarioUrl])
  session.on('Debugger.scriptParsed', ({ scriptId, url, executionContextId }) => {
    if (!url.startsWith('blob:') || own.includes(url)) return
    const frame = frameOf.get(executionContextId)
    parsed.set(frame, [...(parsed.get(frame) ?? []), scriptId])
  })
  await session.send('Runtime.enable')
  await session.send('Debugger.enable')
  const { frameTree } = await session.send('Page.getFrameTree')
  const rows = []
  for (const [i, { frame }] of (frameTree.childFrames ?? []).entries()) {
    const build = control ? builds[0] : builds[i]
    const running = []
    for (const scriptId of parsed.get(frame.id) ?? []) {
      running.push(sha256((await session.send('Debugger.getScriptSource', { scriptId })).scriptSource))
    }
    const published = Object.keys(build.packages).map((name) => {
      const url = `https://pkg.pr.new/${name}@${build.published ?? build.commit}`
      const tar = execFileSync('curl', ['-sSfL', url], { maxBuffer: 1e8 })
      return sha256(execFileSync('tar', ['xzO', '-f', '-', 'package/dist/index.js'], { input: tar, maxBuffer: 1e8 }))
    })
    const same = running.toSorted().join() === published.toSorted().join()
    if (!same) throw new Error(`Side ${i + 1} runs ${running}, but ${published} is published`)
    rows.push(`debugger, side ${i + 1}: runs ${running.map((hash) => hash.slice(0, 16)).join(' and ')}, the published build of ${(build.published ?? build.commit).slice(0, 8)}`)
  }
  if (rows.length !== builds.length) throw new Error(`${rows.length} iframes for ${builds.length} builds`)
  await session.detach()
  return rows
}

async function checkCore(page, pr, control) {
  const done = page.getByRole('status').filter({ hasText: /^Done/ })
  await done.or(page.getByRole('alert')).waitFor({ timeout: 90_000 })
  const rows = [await text(page.getByRole('status'))]
  for (const row of await page.locator('#results tr').all()) rows.push(await text(row))
  // Ask the frames, and do not trust the text of the page.
  const frames = page.frames().filter((frame) => frame.parentFrame() === page.mainFrame())
  const own = await Promise.all(
    frames.map((frame) =>
      frame.evaluate(() => {
        globalThis.__probe = Math.random()
        return [globalThis.__probe, globalThis.__REATOM.version]
      }),
    ),
  )
  const steps = page.locator('#steps')
  if (await steps.count()) {
    const screens = async () =>
      (await Promise.all(frames.map((frame) => text(frame.locator('#root'))))).join(' | ')
    for (const name of JSON.parse(await steps.getAttribute('data-order'))) {
      await steps.getByRole('button', { name, exact: true }).click()
      await page.waitForTimeout(900)
      rows.push(`after "${name}": ${await screens()}`)
    }
  }
  rows.push(`frames: ${frames.length}, separate globals: ${new Set(own.map(([p]) => p)).size}`)
  if (engine === 'chromium') rows.push(...(await verifyBuilds(page, pr, control)))
  return { rows, ok: await done.isVisible() }
}

async function checkGallery(page, pr) {
  const app = await visit(page, `/gallery/index.html?pr=${pr}`)
  const rows = []
  const buttons = app.locator('#bar button')
  let ok = true
  await buttons.first().waitFor()
  for (let i = 0; i < (await buttons.count()); i++) {
    const button = buttons.nth(i)
    await button.click()
    // Wait for the selected build. The previous one stays on screen for a moment.
    const commit = (await text(button)).split(' ').at(-1)
    let gallery
    for (let wait = 0; !gallery && wait < 150; wait++) {
      await page.waitForTimeout(200)
      gallery = page.frames().find((frame) => frame.url().includes(`/builds/${commit}`))
    }
    if (!gallery) throw new Error(`The build ${commit} did not open`)
    const photos = gallery.locator('img[src^="blob:"]')
    const open = gallery.getByRole('button', { name: /open folder/i }).first()
    // The second build restores the folder that the first one opened.
    await photos.first().or(open).first().waitFor({ timeout: 30_000 })
    // The folder can be restored, and the button gone, between these two lines.
    if (!(await photos.count())) await open.click({ timeout: 5000 }).catch(() => {})
    await photos.nth(5).waitFor({ timeout: 60_000 })
    await page.waitForTimeout(1500)
    const loaded = await photos.evaluateAll((all) => all.filter((img) => img.naturalWidth > 0).length)
    ok &&= loaded > 5
    rows.push(`${await text(button)}: ${loaded} photos on screen. ${await text(app.locator('#atoms'))}`)
    await page.screenshot({ path: join(shots, `gallery-${pr}-${i}.png`) })
  }
  return { rows, ok }
}

let failed = false
const queue = only.length ? only : pages
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let name; (name = queue.shift()); ) await checkPage(name)
  }),
)
await browser.close()
process.exitCode = failed ? 1 : 0

async function checkPage(name) {
  const [kind, file] = name.split('#')[0].split('/')
  const profile =
    engine === 'webkit' ? playwright.devices['iPhone 15'] : { viewport: { width: 1280, height: 900 } }
  const context = await browser.newContext(profile)
  const page = await context.newPage()
  const problems = []
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) problems.push(`${message.type()}: ${message.text()} ${message.location().url}`)
  })
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`))
  page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`))
  if (local) {
    const raw = `https://raw.githubusercontent.com/reatom/reatom/${branch}/`
    await page.route(`${raw}**`, (route) =>
      route.fulfill({
        body: readFileSync(join(root, route.request().url().slice(raw.length))),
        contentType: 'text/plain; charset=utf-8',
        headers: { 'access-control-allow-origin': '*' },
      }),
    )
  }
  const started = Date.now()
  const result = await page
    .goto(address(name))
    .then(() => (kind === 'core' ? checkCore(page, file, name.endsWith('#control')) : checkGallery(page, file)))
    .catch((error) => ({ rows: [error.message], ok: false }))
  const ok = result.ok && !problems.length
  failed ||= !ok
  const shot = `${name.replaceAll(/[/#]/g, '-')}${engine === 'webkit' ? '-iphone' : ''}`
  await page.screenshot({ path: join(shots, `${shot}.png`), fullPage: kind === 'core' })
  if (kind === 'core') {
    const cells = await page.locator('#results td').evaluateAll((all) =>
      all.filter(({ className }) => className).map((cell) => `${cell.className}: ${cell.innerText.replace(/\s+/g, ' ')}`),
    )
    writeFileSync(join(shots, `${shot}.json`), JSON.stringify(cells, null, 1))
  }
  console.log([`== ${name}: ${ok ? 'ok' : 'FAILED'}, ${((Date.now() - started) / 1000).toFixed(0)} s`, ...result.rows, ...problems].join('\n  '))
  await context.close()
}
