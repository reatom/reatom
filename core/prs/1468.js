import { v1001 } from '../builds.js'
import { checkReader, drawReader } from '../cache-scenarios.js'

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

/** An inbox that two events refresh at once. Each answer has a new number. */
function inbox({ action, sleep, withAsyncData, withCache, wrap }, ms) {
  let requests = 0
  const loadInbox = action(async () => {
    const number = ++requests
    await wrap(sleep(ms))
    return `inbox ${number}`
  }, 'loadInbox').extend(withAsyncData({ status: true }), withCache())
  const refresh = () => loadInbox().catch(() => {})
  return { loadInbox, refresh, requests: () => requests }
}

const checkInbox = (times) => async (core) => {
  const { loadInbox, refresh, requests } = inbox(core, 5)
  await refresh()
  for (let i = 0; i < times; i++) refresh()
  await pause(40)
  const expected = `inbox ${times + 1}`
  const ok = loadInbox.data() === expected
  return {
    value: `“${loadInbox.data()}”, ${requests()} requests`,
    ok,
    text: ok ? 'right' : `should be “${expected}”, the refresh is lost`,
  }
}

/** `swr: true`, and a body that returns the request directly, so an abort does not stop it. */
async function checkLateRefresh({ action, withAsyncData, withCache }) {
  let slow = false
  const loadPage = action(
    (page) =>
      new Promise((resolve) => setTimeout(resolve, slow && page === 'A' ? 40 : 2, `page ${page}`)),
    'loadPage',
  ).extend(withAsyncData(), withCache({ swr: true }))
  await loadPage('A')
  slow = true
  loadPage('A').catch(() => {}) // page A refreshes slowly
  await pause(5)
  loadPage('B').catch(() => {}) // the user opens page B
  await pause(80)
  const ok = loadPage.data() === 'page B'
  return { value: `“${loadPage.data()}”`, ok, text: ok ? 'right' : 'page B is open, but page A replaced it' }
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
  title: 'Cached requests: an empty page, an endless spinner, and a lost refresh',
  summary:
    'Press the three buttons. 1: a header and a sidebar load the same profile, and “Before” stays empty. 2: the user goes back to a cached page, and the spinner of “Before” never stops. 3: the window focus and a timer refresh the inbox at once, and “Before” keeps the old inbox.',
  state: 'Work in progress: a review found a regression with polling in this commit. A new one will follow.',
  artifact: 'https://github.com/reatom/reatom/pull/1468/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/cache-join-aborted',
      commit: 'bafd16c54b5b1ef5740fe6198ec23a1db8cdcbdf',
      packages: {
        '@reatom/core': 'b7e135a7ee6a9158ad01824c8008cf9a5ed343f496a300da02b71efb519ae3a6',
      },
    },
  ],
  demoHeight: '25rem',
  demoOrder: ['Open the page', 'Open page 1 and go back', 'Refresh the inbox twice'],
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
    root.replaceChildren(header, sidebar, count, document.createElement('hr'))
    const pages = drawReader(core, root)

    const mail = inbox(core, 300)
    const mailState = make('banner')
    const mailNote = document.createElement('small')
    root.append(document.createElement('hr'), mailState, mailNote)
    const showMail = () => {
      mailState.textContent = `Inbox: ${mail.loadInbox.data() ?? 'loading…'}`
      mailNote.textContent = `Requests to the server: ${mail.requests()}`
    }
    const stopMail = mail.loadInbox.data.subscribe(() => setTimeout(showMail))
    const firstMail = mail.refresh().then(showMail)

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
        'Open page 1 and go back': pages.goBack,
        'Refresh the inbox twice': async () => {
          await firstMail
          mail.refresh() // the window gets the focus
          mail.refresh() // the timer ends
          setTimeout(showMail, 400)
        },
      },
      stop() {
        stop()
        pages.stop()
        stopMail()
      },
    }
  },
  scenarios: [
    { name: 'The header and the sidebar mount at once', check: check({ calls: 2, expected: 'hello, Ann' }) },
    { name: 'The same, and the request fails', check: check({ calls: 2, fails: true, expected: 'error: no connection' }) },
    { name: 'The sidebar mounts a moment later', check: check({ calls: 2, delay: 5, expected: 'hello, Ann' }) },
    { name: 'Only the header', check: check({ calls: 1, expected: 'hello, Ann' }) },
    { name: 'Go back to a cached page while another page prefetches', check: checkReader(false) },
    { name: 'Two refreshes of the inbox at once', check: checkInbox(2) },
    { name: 'One refresh of the inbox', check: checkInbox(1) },
    { name: 'The user opens page B while page A refreshes slowly', check: checkLateRefresh },
  ],
  notes: [
    'The price is visible: two components, or two refreshes, send two requests. “Before” sends fewer, but their result is lost.',
    'This pull request is stacked on #1452, #1473 and #1441, so “This PR” contains all four. “Before” is v1001.',
  ],
}
