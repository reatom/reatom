// Opens every preview in its own clean browser session and waits for the result.
// Usage: PLAYWRIGHT=<folder with playwright in node_modules> \
//   node scripts/check.mjs <base address> <folder for screenshots> [core/1426 gallery/1431 ...]
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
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

const sandbox = base.includes('stackblitz.com')

/** Opens a page and returns its frame: the top one, or the one inside the sandbox. */
async function visit(page, path) {
  if (!sandbox) {
    await page.goto(base + path)
    // The public host shows its own page first. A visitor has to click it too.
    const pass = page.getByText('Open the page', { exact: true })
    if (await pass.count()) {
      await pass.click()
      await page.locator('#bar button, #results').first().waitFor()
    }
    return page.mainFrame()
  }
  const address = `${base}?view=preview&initialPath=${encodeURIComponent(path)}`
  for (let attempt = 1; attempt <= 4; attempt++) {
    await page.goto(address)
    // The first import of a commit can hang, and a reload helps.
    for (let i = 0; i < 35; i++) {
      await page.waitForTimeout(1000)
      const frame = page.frames().find((f) => f !== page.mainFrame() && /\/(core|gallery)\/index\.html/.test(f.url()))
      if (frame && (await frame.locator('#bar button, #results').count().catch(() => 0))) return frame
    }
  }
  throw new Error('The sandbox did not start')
}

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
  session.on('Debugger.scriptParsed', ({ scriptId, url, executionContextId }) => {
    if (!url.startsWith('blob:')) return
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
  const app = await visit(page, `/core/index.html?pr=${pr}${control ? '&control' : ''}`)
  const done = app.getByRole('status').filter({ hasText: /^Done/ })
  await done.or(app.getByRole('alert')).waitFor({ timeout: 90_000 })
  const rows = [await text(app.getByRole('status'))]
  for (const row of await app.locator('#results tr, #proof tr').all()) rows.push(await text(row))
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
  const steps = app.locator('#steps button')
  if (await steps.count()) {
    const screens = async () =>
      (await Promise.all(frames.map((frame) => text(frame.locator('#root'))))).join(' | ')
    const order = JSON.parse(await app.locator('#steps').getAttribute('data-order'))
    for (const name of order) {
      await app.locator('#steps').getByRole('button', { name, exact: true }).click()
      await page.waitForTimeout(900)
      rows.push(`after "${name}": ${await screens()}`)
    }
  }
  rows.push(`frames: ${frames.length}, separate globals: ${new Set(own.map(([p]) => p)).size}`)
  if (!sandbox) rows.push(...(await verifyBuilds(page, pr, control)))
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
// Three at once: a sandbox runs a whole server in its page.
const queue = only.length ? only : pages
await Promise.all(
  Array.from({ length: 3 }, async () => {
    for (let name; (name = queue.shift()); ) await checkPage(name)
  }),
)
await browser.close()
process.exitCode = failed ? 1 : 0

async function checkPage(name) {
  const [kind, pr, control] = name.split('/')
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const page = await context.newPage()
  const problems = []
  // The page of the host before or around the preview logs problems of its own.
  const report = (text, url) =>
    !/^https:\/\/([\w-]+\.)*(stackblitz\.com|staticblitz\.com|w-credentialless-staticblitz\.com|ethicalads\.io)\//.test(url) &&
    problems.push(`${text} ${url}`)
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) report(`${message.type()}: ${message.text()}`, message.location().url)
  })
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`))
  page.on('response', (r) => r.status() >= 400 && report(r.status(), r.url()))
  const check = kind === 'core' ? checkCore : checkGallery
  const result = await check(page, pr, control).catch((error) => ({ rows: [error.message], ok: false }))
  const ok = result.ok && !problems.length
  failed ||= !ok
  await page.screenshot({ path: join(shots, `${name.replaceAll('/', '-')}.png`), fullPage: !sandbox })
  console.log([`== ${name}: ${ok ? 'ok' : 'FAILED'}`, ...result.rows, ...problems].join('\n  '))
  await context.close()
}
