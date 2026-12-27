// Run from docs after pnpm build. WATCH_CHROME=1 selects installed Chrome.
// No server or network is required. Set WATCH_FRAME_MS for a hardware-specific p95 limit.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { stories } from '../src/components/watch/stories.ts'

const { chromium } = createRequire(
  new URL('../../packages/opentelemetry/package.json', import.meta.url),
)('playwright')
const { build } = createRequire(
  new URL('../../packages/jsx/package.json', import.meta.url),
)('esbuild')
const dist = new URL('../dist/', import.meta.url)
const browser = await chromium.launch(
  process.env.WATCH_CHROME ? { channel: 'chrome' } : {},
)
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 910 },
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
  })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.setDefaultTimeout(4000)
  const origin = 'https://watch.test'
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.origin !== origin) return route.abort()
    if (url.pathname === '/offer')
      return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><title>Local test</title>',
      })
    const name =
      url.pathname === '/watch/' ? 'watch/index.html' : url.pathname.slice(1)
    const file = new URL(name, dist)
    if (!file.href.startsWith(dist.href)) return route.abort()
    return route.fulfill({ path: fileURLToPath(file) })
  })
  await page.goto(origin + '/watch/')
  const click = (sel) => page.locator(sel).click()
  const query = async (name) => {
    await click('#search')
    await page.fill('#query', name)
    await page.keyboard.press('Enter')
  }
  await click('[data-tab=bundles]')
  await click('[data-profile=Lite]')
  await click('[data-node=analytics]')
  await click('[data-child="pkg:analytics:@reatom/opentelemetry"]')
  assert.deepEqual(
    await page
      .locator('#api-siblings button')
      .evaluateAll((nodes) => nodes.map((el) => el.dataset.measure).sort()),
    [
      'liteMonitoring',
      'reatomAnalyticsLite',
      'withWebClicks',
      'withWebEvents',
      'withWebForms',
      'withWebImpressions',
      'withWebScroll',
    ],
  )
  assert.ok(await page.locator('[data-child=withWebEvents]').count())
  await click('#fit')
  await click('[data-profile=All]')
  await query('reatomOpentelemetry')
  await click('[data-kind=includes]')
  await click('[data-child=connectAdmin]:enabled')
  await page.keyboard.press('Escape')
  assert.equal(
    await page.getAttribute('[data-kind=includes]', 'aria-pressed'),
    'false',
  )
  await click('[data-kind=includes]')
  await click('[data-view=uses]')
  assert.equal(
    await page.locator('[data-child=connectAdmin]:enabled').count(),
    0,
  )
  await click('#fit')
  await click('[data-tab=stories]')
  // Exercise all real links, including steps where the story area differs from the API.
  for (const story of stories) {
    await click('[data-story="' + story.id + '"]')
    for (const [index, step] of story.steps.entries()) {
      const key = await page.evaluate((i) => {
        if (i) document.querySelector('#next').click()
        document.querySelector('#step-api').click()
        const key = document.querySelector('.cell.selected .cell-title')
          ?.dataset.measure
        document.querySelector('#api-close').click()
        return key
      }, index)
      assert.equal(key, step.api, step.title)
    }
    await click('#exit')
  }
  await page.goto(origin + '/watch/#api=createCaptureEngine&view=links')
  await page.waitForSelector('.cell.selected')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.waitForTimeout(300)
  // Structural guard rails are deterministic on both software and hardware renderers.
  const stats = await page.evaluate(async () => {
    const view = document.querySelector('#viewport')
    const box = view.getBoundingClientRect()
    const frame = () => new Promise(requestAnimationFrame)
    const active = document
      .getAnimations()
      .filter((a) => a.animationName === 'drift')
    const outside = active.filter(
      (a) => !a.effect.target.closest('.selected'),
    ).length
    let paints = 0
    const observer = new MutationObserver(
      (records) => (paints += records.length),
    )
    observer.observe(document.querySelector('#bounds'), {
      attributes: true,
      attributeFilter: ['width'],
    })
    const times = []
    let start = await frame()
    for (let i = 0; i < 60; i++) {
      for (let j = 0; j < 4; j++)
        view.dispatchEvent(
          new WheelEvent('wheel', {
            clientX: box.left + box.width / 2,
            clientY: box.top + box.height / 2,
            deltaY: i < 30 ? -2.75 : 2.75,
            cancelable: true,
            bubbles: true,
          }),
        )
      const now = await frame()
      times.push(now - start)
      start = now
    }
    observer.disconnect()
    return {
      active: active.length,
      outside,
      paints,
      p95: times.sort((a, b) => a - b)[56],
    }
  })
  assert.equal(stats.outside, 0)
  assert.ok(stats.active > 0 && stats.active <= 22)
  assert.equal(stats.paints, 60)
  if (process.env.WATCH_FRAME_MS)
    assert.ok(
      stats.p95 <= Number(process.env.WATCH_FRAME_MS),
      JSON.stringify(stats),
    )
  console.log('Dense zoom, 240 events in 60 frames', stats)
  // Run the actual Lite story against source with an in-memory collector.
  await page.goto(origin + '/offer')
  const steps = stories.find((s) => s.id === 'analytics').steps
  const fixture = await build({
    bundle: true,
    write: false,
    platform: 'browser',
    format: 'iife',
    alias: {
      '@reatom/core': fileURLToPath(
        new URL('../../packages/core/src/index.ts', import.meta.url),
      ),
    },
    stdin: {
      resolveDir: fileURLToPath(
        new URL('../../packages/opentelemetry/src/', import.meta.url),
      ),
      contents: `
     import {reatomAnalyticsLite, analyticsLiteToOtlp} from './lite/index.ts'
     import {reatomBrowserTelemetry,withWebAnalyticsPreset,withWebEvents} from './index.ts'
     window.example=async()=>{
       let rawBody
       window.fetch=async(_,options)=>{rawBody=options.body;return new Response()}
       ${steps
         .slice(0, 4)
         .map((s) => s.code)
         .join(';\n')}
       const button = document.createElement('button')
       button.dataset.analyticsClick = 'offer'
       document.body.append(button)
       button.click()
       await lite.flush()
       const result=${steps[4].code}
       lite.dispose()
       const browser=reatomBrowserTelemetry({name:'story',serviceName:'watch'}).extend(${steps[5].code})
       browser.dispose()
       return result.resourceLogs[0].scopeLogs[0].logRecords.map(record=>record.eventName)
     }`,
    },
  })
  await page.addScriptTag({ content: fixture.outputFiles[0].text })
  assert.deepEqual(await page.evaluate(() => window.example()), [
    'app.page_view',
    'app.custom',
    'app.custom',
    'app.click',
  ])
  assert.deepEqual(errors, [])
  console.log('Watch browser checks passed.')
} finally {
  await browser.close()
}
