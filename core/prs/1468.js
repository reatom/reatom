import { v1001 } from '../builds.js'

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** A cached request with the default options, and the text that a component shows. */
function app({ action, computed, sleep, withAsyncData, withCache, wrap }, ms, { fails, onRequest } = {}) {
  const loadProfile = action(async () => {
    onRequest?.()
    await wrap(sleep(ms))
    if (fails) throw new Error('no connection')
    return 'Ann'
  }, 'loadProfile').extend(withAsyncData({ status: true }), withCache())
  const page = computed(() => {
    const status = loadProfile.status()
    if (status.isPending) return 'loading…'
    if (status.isRejected) return `error: ${status.error.message}`
    return status.isFulfilled ? `hello, ${status.data}` : 'empty'
  }, 'page')
  // Each component calls it while it mounts. A later call aborts an earlier one.
  const mount = () => loadProfile().catch(() => {})
  return { mount, page }
}

const check =
  ({ calls, delay = 0, fails, expected }) =>
  async (core) => {
    let requests = 0
    const { mount, page } = app(core, 20, { fails, onRequest: () => requests++ })
    let shown
    const stop = page.subscribe((text) => (shown = text))
    for (let i = 0; i < calls; i++) {
      mount()
      if (delay) await pause(delay)
    }
    await pause(80)
    stop()
    const ok = shown === expected
    return {
      value: `“${shown}”, ${requests} ${requests === 1 ? 'request' : 'requests'}`,
      ok,
      text: ok ? 'right' : `should be “${expected}”`,
    }
  }

export default {
  title: 'A page that stays empty after a successful request',
  summary:
    'Press “Open the page”. A header and a sidebar both load the same profile while they mount. “Before” sends one request, but its result is lost, and both stay empty. This pull request sends two requests, and both parts show the profile.',
  artifact: 'https://github.com/reatom/reatom/pull/1468/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/cache-join-aborted',
      commit: '460084c4b626c0e4636c8d6d3d3b786f793053df',
      packages: {
        '@reatom/core': '39114f71e5e2ac0f2e83a93a578a2041f802c5b5834a8b8e4567f5b50f8e146c',
      },
    },
  ],
  demoHeight: '14rem',
  demoOrder: ['Open the page'],
  demo(core, _, root) {
    let requests = 0
    const { mount, page } = app(core, 500, {
      onRequest: () => {
        requests++
        show()
      },
    })
    const make = (className) => Object.assign(document.createElement('div'), { className })
    const header = make('banner')
    const sidebar = make('card')
    const count = document.createElement('small')
    root.replaceChildren(header, sidebar, count)
    let isOpen = false
    let text = 'empty'
    const show = () => {
      header.textContent = isOpen ? `Header: ${text}` : 'The page is not open yet'
      header.className = text.startsWith('hello') ? 'banner' : 'banner busy'
      sidebar.textContent = isOpen ? `Sidebar: ${text}` : ''
      sidebar.hidden = !isOpen
      count.textContent = `Requests to the server: ${requests}`
    }
    const stop = page.subscribe((next) => {
      text = next
      show()
    })
    return {
      steps: {
        'Open the page': () => {
          if (isOpen) return
          isOpen = true
          mount() // the header
          mount() // the sidebar
          show()
        },
      },
      stop,
    }
  },
  scenarios: [
    { name: 'The header and the sidebar mount at once', check: check({ calls: 2, expected: 'hello, Ann' }) },
    { name: 'The same, and the request fails', check: check({ calls: 2, fails: true, expected: 'error: no connection' }) },
    { name: 'The sidebar mounts a moment later', check: check({ calls: 2, delay: 5, expected: 'hello, Ann' }) },
    { name: 'Only the header', check: check({ calls: 1, expected: 'hello, Ann' }) },
  ],
  notes: [
    'Not covered by this pull request: if the data is already loaded and two components refresh it at once, both refreshes are still lost, and the old data stays.',
  ],
}
