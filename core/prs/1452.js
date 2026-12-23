import { v1001 } from '../builds.js'

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * The list and the header ask for the same page. `withCache` joins the second call.
 * `onServer` is told about each request that is really sent, and when it ends.
 */
const reatomPages = ({ action, sleep, withAsyncData, withCache, wrap }, ms, onServer = () => {}) =>
  action(async (page) => {
    onServer(1)
    try {
      await wrap(sleep(ms))
      return `page ${page}`
    } finally {
      onServer(-1)
    }
  }, 'loadPage').extend(withAsyncData(), withCache({ ignoreAbort: true }))

const check = (pages) => async (core) => {
  const loadPage = reatomPages(core, 5)
  for (const page of pages) loadPage(page)
  await pause(40)
  const pending = loadPage.pending()
  return {
    value: `${pending} pending`,
    ok: pending === 0,
    text: pending === 0 ? 'right' : 'all requests are finished, so the indicator stays on',
  }
}

export default {
  title: 'A loading indicator that stays on after all requests',
  summary:
    'Press “Open the page”. The list and the header ask for page 1, and a prefetch asks for page 2. All requests end after half a second. “Before” still shows “Loading…”, and “Open page 3” does not help.',
  artifact: 'https://github.com/reatom/reatom/pull/1452/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/joined-call-pending',
      commit: '8c03dfe9539a3b322258e94a69b04d8cf9444768',
      packages: {
        '@reatom/core': 'a1565567fcd9a71b5ac83deb1cfd5571d1befd90513aebf0e925ae56462ed26f',
      },
    },
  ],
  demoHeight: '10rem',
  demoOrder: ['Open the page', 'Open page 3'],
  demo(core, _, root) {
    let open = 0
    let finished = 0
    const indicator = document.createElement('div')
    const server = Object.assign(document.createElement('div'), { className: 'card' })
    root.replaceChildren(indicator, server)
    const show = () => {
      const loading = loadPage.pending() > 0
      indicator.className = loading ? 'banner busy' : 'banner'
      indicator.textContent = loading ? 'Loading…' : 'Ready'
      server.textContent = `Requests: ${open} open, ${finished} finished`
    }
    const loadPage = reatomPages(core, 500, (change) => {
      open += change
      if (change < 0) finished++
      setTimeout(show)
    })
    const stop = loadPage.pending.subscribe(() => setTimeout(show))
    // A later call aborts the promise of an earlier one, but not its request.
    const load = (...pages) => pages.forEach((page) => loadPage(page).catch(() => {}))
    return {
      steps: {
        'Open the page': () => load(1, 1, 2), // the list, the header, the prefetch
        'Open page 3': () => load(3),
      },
      stop,
    }
  },
  scenarios: [
    { name: 'Page 1 twice, then a prefetch of page 2', check: check([1, 1, 2]) },
    { name: 'Page 1 twice, no prefetch', check: check([1, 1]) },
    { name: 'Page 1, then page 2', check: check([1, 2]) },
  ],
}
