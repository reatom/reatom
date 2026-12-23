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

/** Cached pages. The reader shows the loading state of `status()`. */
function reader({ action, notify, sleep, withAsyncData, withCache, wrap }, ms) {
  const loadPage = action(async (page) => {
    await wrap(sleep(ms))
    return `page ${page}`
  }, 'loadPage').extend(withAsyncData({ status: true }), withCache())
  const load = (page) => loadPage(page).catch(() => {})
  return {
    loadPage,
    load,
    /** Opens page 1. While it loads, it prefetches page 2, and the user goes back to page 0. */
    openAndGoBack(between) {
      load(1)
      notify()
      load(2)
      between?.()
      load(0)
    },
  }
}

const checkReader = (hasRead) => async (core) => {
  const { loadPage, load, openAndGoBack } = reader(core, 5)
  const stop = loadPage.status.subscribe(() => {})
  await load(0)
  openAndGoBack(hasRead ? () => loadPage.status() : undefined)
  await pause(40)
  const { isPending } = loadPage.status()
  const value = `${loadPage.data()}, ${isPending ? 'loading' : 'ready'}, ${loadPage.pending()} open requests`
  stop()
  return { value, ok: !isPending, text: isPending ? 'the spinner never stops' : 'right' }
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
  title: 'Cached requests: an empty page, and a spinner that never stops',
  summary:
    'Press “Open the page”: a header and a sidebar load the same profile, and “Before” loses the result. Then press “Open page 1 and go back”: page 1 prefetches page 2 while the user returns to the cached page 0, and “Before” shows the spinner for ever.',
  artifact: 'https://github.com/reatom/reatom/pull/1468/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/cache-join-aborted',
      commit: '3bbf58ac34d5b399a6740b3e149cb9662f3cb446',
      packages: {
        '@reatom/core': '639814d0cbab2218543acac401a49f0160133b8ed023cc30fce03808a90638ac',
      },
    },
  ],
  demoHeight: '19rem',
  demoOrder: ['Open the page', 'Open page 1 and go back'],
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
    const pages = make('banner')
    const pagesNote = document.createElement('small')
    root.replaceChildren(header, sidebar, count, document.createElement('hr'), pages, pagesNote)

    const { loadPage, load, openAndGoBack } = reader(core, 300)
    const showPages = () => {
      const { isPending } = loadPage.status()
      pages.className = isPending ? 'banner busy' : 'banner'
      pages.textContent = `Reader: ${loadPage.data() ?? 'no page yet'}, ${isPending ? 'loading…' : 'ready'}`
      pagesNote.textContent = `Open requests: ${loadPage.pending()}`
    }
    const stopPages = loadPage.status.subscribe(() => setTimeout(showPages))
    const firstPage = load(0).then(showPages)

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
        'Open page 1 and go back': async () => {
          await firstPage
          openAndGoBack()
          setTimeout(showPages, 400)
        },
      },
      stop() {
        stop()
        stopPages()
      },
    }
  },
  scenarios: [
    { name: 'The header and the sidebar mount at once', check: check({ calls: 2, expected: 'hello, Ann' }) },
    { name: 'The same, and the request fails', check: check({ calls: 2, fails: true, expected: 'error: no connection' }) },
    { name: 'The sidebar mounts a moment later', check: check({ calls: 2, delay: 5, expected: 'hello, Ann' }) },
    { name: 'Only the header', check: check({ calls: 1, expected: 'hello, Ann' }) },
    { name: 'Go back to a cached page while another page prefetches', check: checkReader(false) },
    { name: 'The same, and something reads the status between the two calls', check: checkReader(true) },
  ],
  notes: [
    'The price of the first fix is visible: two components send two requests. This branch also contains #1441 and #1452, because the fix needs them.',
    'Not covered by this pull request: if the data is already loaded and two components refresh it at once, both refreshes are still lost, and the old data stays.',
  ],
}
