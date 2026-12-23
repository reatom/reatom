// The page shows a small picture of the title until the game has started.
//
// Makes one self-contained file of the game, for a page that runs only classic
// scripts. `node tools/live.mjs out.html "names of the builds"`
import { writeFileSync } from 'node:fs'

import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { chromium } from 'playwright'
import { build } from 'vite'

const [, , out, builds = ''] = process.argv
const { output } = await build({
  logLevel: 'warn',
  build: {
    write: false,
    modulePreload: false,
    rolldownOptions: {
      input: 'src/index.tsx',
      output: { format: 'iife', codeSplitting: false },
    },
  },
})
const code = output.find((o) => o.type === 'chunk').code
const page = (poster) => `<!doctype html>
<!-- Winkwater. ${builds} -->
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#7fb8dc" />
    <title>Winkwater</title>
  </head>
  <body style="margin: 0; background: #7fb8dc ${poster} center / cover">
    <div id="app"></div>
    <script>console.info(${JSON.stringify(`Winkwater. ${builds}`)})</script>
    <script>${code.replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--')}</script>
  </body>
</html>
`
writeFileSync(out, page(''))
const browser = await chromium.launch({
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
})
const tab = await browser.newPage({ viewport: { width: 390, height: 844 } })
await tab.goto(pathToFileURL(resolve(out)).href)
await tab.waitForFunction(() => window.winkwater)
await tab.waitForTimeout(1200)
const shot = await tab.screenshot({ type: 'jpeg', quality: 55 })
await browser.close()
const html = page(`url(data:image/jpeg;base64,${shot.toString('base64')})`)
writeFileSync(out, html)
console.log(out, `${Math.round(html.length / 1024)} kB`)
