// The picture tells everything. On the screen there is only the name of the
// game and icons: no sentence, no level name, no thanks. This walks through
// every screen in both languages and reads all that a player can see.
//
//   node test/quiet.mjs [url] [global name]
import { chromium } from 'playwright'

const url = process.argv[2] ?? 'http://localhost:5199/'
const key = process.argv[3] ?? 'lanternfold'
const browser = await chromium.launch({
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
})
const run = async (locale) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    locale,
  })
  const page = await context.newPage()
  await page.goto(url)
  await page.waitForFunction((key) => window[key], key, { timeout: 60_000 })
  const bad = []
  let screens = 0
  const look = async (screen, allowed = '') => {
    screens++
    const seen = await page.evaluate(() => {
      const list = [document.body.innerText]
      for (const el of document.querySelectorAll('main, main *')) {
        for (const part of ['::before', '::after']) {
          const { content } = getComputedStyle(el, part)
          if (!['none', 'normal', '""'].includes(content)) list.push(content)
        }
        // A tooltip and a placeholder are texts too.
        list.push(el.getAttribute('title'), el.getAttribute('placeholder'))
      }
      return list.map((text) => text?.replace(/\s+/g, ' ').trim())
    })
    for (const text of seen) {
      if (text && text !== allowed) bad.push(`${locale}, ${screen}: "${text}"`)
    }
    // For a screen reader every button still has a name.
    const silent = await page.$$eval(
      'button',
      (all) => all.filter((b) => !b.getAttribute('aria-label')).length,
    )
    if (silent)
      bad.push(`${locale}, ${screen}: ${silent} buttons without a name`)
  }
  const name = key[0].toUpperCase() + key.slice(1)
  await look('title', name)
  const count = await page.evaluate((key) => window[key].levels.length, key)
  const dark = async () => {
    await page.locator('nav button').first().click()
    await page.waitForTimeout(150)
  }
  await page.evaluate((key) => window[key].open(0), key)
  await page.waitForTimeout(150)
  await dark()
  await look('levels, all dark')
  for (let i = 0; i < count; i++) {
    await page.evaluate(([key, i]) => window[key].open(i), [key, i])
    await page.waitForTimeout(150)
    await look(`level ${i + 1}`)
    await page.evaluate((key) => void window[key].game().help(), key)
    await page.waitForTimeout(150)
    await look(`level ${i + 1}, hint`)
    await page.evaluate((key) => window[key].game().won.setTrue(), key)
    // The reveal comes some time after the win.
    for (const ms of [300, 2200, 1500]) {
      await page.waitForTimeout(ms)
      await look(`level ${i + 1}, won`)
    }
  }
  await dark()
  await look('levels, all lit')
  await context.close()
  return { bad, screens }
}
const results = await Promise.all(['en-US', 'ru-RU'].map(run))
await browser.close()
const bad = results.flatMap((r) => r.bad)
const screens = results.reduce((sum, r) => sum + r.screens, 0)
if (bad.length) console.log(`✖ texts on the screen:\n  ${bad.join('\n  ')}`)
else console.log(`✔ no text on ${screens} screens, only the name and icons`)
process.exit(bad.length ? 1 : 0)
