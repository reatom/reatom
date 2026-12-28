// No screen shows a word, in English and in Russian. Every button has a name
// for a screen reader. `node test/quiet.mjs [url]`
import { chromium } from 'playwright'

const url = process.argv[2] ?? 'http://localhost:5361/'
const browser = await chromium.launch()
const run = async (locale) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    locale,
  })
  const page = await context.newPage()
  await page.goto(url)
  await page.waitForFunction(() => window.winkwater)
  const bad = []
  let screens = 0
  const look = async (name) => {
    screens++
    const { texts, silent } = await page.evaluate(() => {
      const texts = [document.body.innerText]
      for (const el of document.querySelectorAll('main, main *')) {
        for (const part of ['::before', '::after']) {
          const { content } = getComputedStyle(el, part)
          if (!['none', 'normal', '""'].includes(content)) texts.push(content)
        }
        texts.push(el.getAttribute('title'), el.getAttribute('placeholder'))
        if (el.localName === 'text') texts.push(el.textContent)
      }
      const silent = [...document.querySelectorAll('button')].filter(
        (b) => !b.getAttribute('aria-label'),
      )
      return { texts: texts.filter((t) => t?.trim()), silent: silent.length }
    })
    for (const text of texts) bad.push(`${locale}, ${name}: "${text}"`)
    if (silent) bad.push(`${locale}, ${name}: ${silent} buttons without a name`)
  }
  await look('title')
  const count = await page.evaluate(() => window.winkwater.levels.length)
  for (let i = 0; i < count; i++) {
    await page.evaluate((i) => window.winkwater.open(i), i)
    await page.waitForTimeout(150)
    await look(`garden ${i + 1}`)
    await page.evaluate(() => void window.winkwater.game().help())
    await page.waitForTimeout(150)
    await look(`garden ${i + 1}, help`)
    await page.evaluate(() => window.winkwater.game().won.setTrue())
    await page.waitForTimeout(400)
    await look(`garden ${i + 1}, won`)
  }
  if (await page.evaluate(() => window.winkwater.game().level.id === 'mega')) {
    await page.getByLabel('Next').click()
    await page.waitForSelector('[data-finale]')
    await look('finale')
  }
  if (count > 1) {
    await page.getByLabel('Gardens', { exact: true }).click()
    await page.waitForTimeout(150)
    await look('menu')
    await page.getByLabel('Turning gardens', { exact: true }).click()
    await look('turning garden map')
    await page.locator('[data-plot]').first().click()
    await page.waitForSelector('[data-turns]')
    await look('turning garden')
  }
  // The test itself can fail: a word on the screen is found.
  const before = bad.length
  await page.evaluate(() => document.querySelector('main').append('word'))
  await look('proof')
  if (bad.length === before) bad.push(`${locale}: the test finds nothing`)
  else bad.length = before
  await context.close()
  return { bad, screens }
}
const results = await Promise.all(['en-US', 'ru-RU'].map(run))
await browser.close()
const bad = results.flatMap((r) => r.bad)
console.log(
  bad.length
    ? `✖ words on the screen:\n  ${bad.join('\n  ')}`
    : `✔ no word on ${results.reduce((n, r) => n + r.screens, 0)} screens`,
)
process.exit(bad.length ? 1 : 0)
