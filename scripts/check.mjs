// Opens the previews on htmlpreview.github.io, each in its own clean browser session.
// Usage: PLAYWRIGHT=<folder with playwright in node_modules> \
//   node scripts/check.mjs [--local] <folder for screenshots> [core/1426 gallery/1431 ...]
// `--local` gives htmlpreview the files of this checkout instead of the pushed ones.
// BROWSER=webkit uses WebKit with an iPhone profile. A name with `#control` is allowed.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { gunzipSync } from 'node:zlib'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const args = process.argv.slice(2)
const local = args[0] === '--local' && args.shift()
const [shots, ...only] = args
const playwright = createRequire(resolve(process.env.PLAYWRIGHT, 'package.json'))('playwright')
const engine = process.env.BROWSER ?? 'chromium'
const root = join(import.meta.dirname, '..')
const branch = 'explore/previews'
const snapshot = JSON.parse(readFileSync(join(root, 'core/results.json'), 'utf8'))
const combined = JSON.parse(readFileSync(join(root, 'core/combined.json'), 'utf8'))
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
const browser = engine === 'chromium' && (await playwright.chromium.launch())

const text = async (locator) => (await locator.innerText()).replace(/\s+/g, ' ').trim()

const sha256 = (data) => createHash('sha256').update(data).digest('hex')

/**
 * Compares the code that the browser has parsed in each iframe with the published
 * packages, downloaded here once more. The page itself is not asked.
 */
async function verifyBuilds(page, pr, control) {
  const { builds: original } = (await import(join(root, 'core/prs', `${pr}.js`))).default
  const builds = [...original]
  if (!control && snapshot.results[pr] && combined.commit) {
    const built = {}
    const reference = builds[1]
    for (const name of new Set([...Object.keys(reference.packages), ...Object.keys(reference.built ?? {})])) {
      if (!name.startsWith('@reatom/')) {
        built[name] = reference.built[name]
        continue
      }
      const pkg = name.slice('@reatom/'.length)
      const entry = ['core', 'jsx'].includes(pkg) ? 'index' : 'browser'
      built[name] = { file: `packages/${pkg}/${combined.commit}/${entry}.js.gz`, sha256: combined.packages[pkg] }
    }
    builds.push({ commit: combined.commit, packages: {}, built })
  }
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
    // Built from the source: compare with the file on this branch.
    for (const { file, sha256: pinned } of Object.values(build.built ?? {})) {
      const bytes = readFileSync(join(root, file))
      const digest = sha256(file.endsWith('.gz') ? gunzipSync(bytes) : bytes)
      if (digest !== pinned) throw new Error(`Wrong digest for ${file}`)
      published.push(digest)
    }
    const same = running.toSorted().join() === published.toSorted().join()
    if (!same) throw new Error(`Side ${i + 1} runs ${running}, but ${published} is expected`)
    rows.push(`debugger, side ${i + 1}: runs ${running.map((hash) => hash.slice(0, 16)).join(' and ')}, the published build of ${(build.published ?? build.commit).slice(0, 8)}${build.built ? ` and the source build of ${build.commit.slice(0, 8)}` : ''}`)
  }
  if (rows.length !== builds.length) throw new Error(`${rows.length} iframes for ${builds.length} builds`)
  await session.detach()
  return rows
}

async function checkCore(page, pr, control) {
  if (pr === '1462') {
    await page.locator('#results tr[data-pr]').first().waitFor()
    const rows = await page.locator('tr[data-pr]').evaluateAll((list) => list.map((row) => ({
      number: row.dataset.pr,
      url: row.querySelector('a').href,
      counts: Array.from(row.querySelectorAll('td'), (cell) => cell.textContent),
    })))
    if (new Set(rows.map(r => r.number)).size !== Object.keys(snapshot.results).length ||
        rows.length !== Object.keys(snapshot.results).length) throw Error('Wrong set of preview pages')
    for (const { number, url, counts } of rows) {
      const { scores } = snapshot.results[number]
      const expected = scores.slice(0, 3).map(n => `${n}/${scores[3]}`)
      if (url !== address('core/' + number) || counts.join() !== expected.join()) throw Error('Check #' + number)
    }
    return { rows: [`${rows.length} preview links and scores checked`], ok: true }
  }
  const done = page.getByRole('status').filter({ hasText: /^Done/ })
  await done.or(page.getByRole('alert')).waitFor({ timeout: 90_000 })
  const rows = [await text(page.getByRole('status'))]
  // Read the results with all areas open, and close them again for the screenshot.
  const areas = await page.locator('.area button').all()
  for (const area of areas) await area.click()
  for (const row of await page.locator('#results tr').all()) rows.push(await text(row))
  const hidden = await page.locator('#results tr:not(:visible)').count()
  if (hidden) throw new Error(`${hidden} rows stay hidden`)
  for (const area of areas) await area.click()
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
    const collapsed = page.locator('details.demo:not([open]) > summary')
    if (await collapsed.count()) await collapsed.click()
    const screens = async () =>
      (await Promise.all(frames.map((frame) => text(frame.locator('#root'))))).join(' | ')
    const order = JSON.parse(await steps.getAttribute('data-order'))
    for (const [i, name] of order.entries()) {
      if (typeof name === 'number') continue
      await steps.getByRole('button', { name, exact: true }).click()
      // A number after a name is an extra wait in ms, for a demo with a slow server.
      await page.waitForTimeout(900 + (typeof order[i + 1] === 'number' ? order[i + 1] : 0))
      rows.push(`after "${name}": ${await screens()}`)
    }
  }
  rows.push(`frames: ${frames.length}, separate globals: ${new Set(own.map(([p]) => p)).size}`)
  if (engine === 'chromium') rows.push(...(await verifyBuilds(page, pr, control)))
  return { rows, ok: await done.isVisible() }
}

async function checkGallery(page) {
  const photos = page.locator('img[src^="blob:"]')
  const count = () => photos.evaluateAll((all) => all.filter((img) => img.naturalWidth > 0).length)
  await page.getByRole('button', { name: /open folder/i }).first().click()
  await photos.nth(5).waitFor({ timeout: 60_000 })
  await page.waitForTimeout(1500)
  const opened = await count()
  const rows = [`${opened} photos on screen. ${await text(page.locator('#preview-note'))}`]
  // The gallery writes to the address. A reload must still find the file and the folder.
  await page.reload()
  await photos.nth(5).waitFor({ timeout: 60_000 })
  await page.waitForTimeout(1500)
  const reloaded = await count()
  rows.push(`after a reload: ${reloaded} photos`)
  return { rows, ok: opened > 5 && reloaded > 5 }
}

let failed = false
const queue = only.length ? only : pages
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let name; (name = queue.shift()); ) await checkPage(name)
  }),
)
if (browser) await browser.close()
process.exitCode = failed ? 1 : 0

async function checkPage(name) {
  const [kind, file] = name.split('#')[0].split('/')
  // WebKit gets a new profile on disk: its private sessions have no file storage.
  const context = browser
    ? await browser.newContext({ viewport: { width: 1280, height: 900 } })
    : await playwright.webkit.launchPersistentContext(
        mkdtempSync(join(tmpdir(), 'preview-check-')),
        playwright.devices['iPhone 15'],
      )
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
  // A scenario with routes must not touch the address: a reload would lose the page.
  if (kind === 'core' && page.url() !== address(name)) problems.push(`The address changed to ${page.url()}`)
  const ok = result.ok && !problems.length
  failed ||= !ok
  const shot = `${name.replaceAll(/[/#]/g, '-')}${engine === 'webkit' ? '-iphone' : ''}`
  await page.screenshot({ path: join(shots, `${shot}.png`), fullPage: kind === 'core' })
  if (kind === 'core') {
    const cells = await page.locator('#results td').evaluateAll((all) =>
      all
        .filter(({ className }) => ['right', 'wrong'].includes(className))
        .map((cell) => `${cell.className}: ${[...cell.children].map(({ textContent }) => textContent).join(' ')}`),
    )
    writeFileSync(join(shots, `${shot}.json`), JSON.stringify(cells, null, 1))
  }
  console.log([`== ${name}: ${ok ? 'ok' : 'FAILED'}, ${((Date.now() - started) / 1000).toFixed(0)} s`, ...result.rows, ...problems].join('\n  '))
  await context.close()
}
