import { v1001 } from '../builds.js'

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Page 2 always fails. */
function app({ atom, computed, sleep, withAsyncData, wrap }, ms) {
  const page = atom(1, 'page')
  const list = computed(async () => {
    const current = page()
    await wrap(sleep(ms))
    if (current === 2) throw new Error('could not load page 2')
    return `page ${current}`
  }, 'list').extend(withAsyncData())
  return { page, list }
}

/** `first`: the part of the page that renders first. */
const check = (first, pages, expected) => async (core) => {
  const { page, list } = app(core, 5)
  let banner
  const parts = [
    () => list.error.subscribe((error) => (banner = error?.message)),
    () => list.data.subscribe(() => {}),
  ]
  if (first === 'data') parts.reverse()
  const stops = parts.map((render) => render())
  await pause(30)
  for (const next of pages) {
    page.set(next)
    await pause(30)
  }
  const data = list.data()
  for (const stop of stops) stop()
  const ok = banner === expected
  return {
    value: `${data}, ${banner ? `banner “${banner}”` : 'no banner'}`,
    ok,
    text: ok ? 'right' : 'the banner is from an earlier request',
  }
}

export default {
  title: 'An error banner that stays after the next page loads',
  summary:
    'The page renders its error banner before the data. Press “Go to page 2”, which fails, then “Go to page 3”, which loads. “Before” still shows the error of page 2.',
  state: 'Not recommended: see the PR text for what it breaks.',
  artifact: 'https://github.com/reatom/reatom/pull/1453/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/error-read-first',
      commit: '06e2825d0109990d848e9f31ccf4f3807495a1fb',
      packages: {
        '@reatom/core': 'b048c0f1278c9c54fa88f789bb325a8eb982773030e5a6c833f66e7618512f04',
      },
    },
  ],
  demoHeight: '10rem',
  demoOrder: ['Go to page 2 (fails)', 'Go to page 3'],
  demo(core, _, root) {
    const { page, list } = app(core, 300)
    const banner = document.createElement('div')
    const content = Object.assign(document.createElement('div'), { className: 'card' })
    root.replaceChildren(banner, content)
    let data
    const show = (loading) => {
      content.textContent = loading ? `Loading page ${page()}…` : `Content: ${data ?? 'nothing yet'}`
    }
    const stops = [
      // The banner renders first.
      list.error.subscribe((error) => {
        banner.className = error ? 'banner failed' : ''
        banner.textContent = error?.message ?? ''
      }),
      list.data.subscribe((next) => {
        data = next
        show(false)
      }),
    ]
    const go = (next) => async () => {
      page.set(next)
      show(true)
      await pause(400)
      show(false)
    }
    return {
      steps: { 'Go to page 2 (fails)': go(2), 'Go to page 3': go(3), 'Go to page 1': go(1) },
      stop: () => stops.forEach((stop) => stop()),
    }
  },
  scenarios: [
    { name: 'The banner renders first: page 2 fails, page 3 loads', check: check('banner', [2, 3], undefined) },
    { name: 'The data renders first: the same pages', check: check('data', [2, 3], undefined) },
    { name: 'The banner renders first: page 2 fails', check: check('banner', [2], 'could not load page 2') },
  ],
}
