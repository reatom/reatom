import { v1001 } from '../builds.js'
import { checkReader } from '../cache-scenarios.js'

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
  // Each component calls it while it mounts.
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
  const expected = 'inbox 2' // refreshes at the same time share one request
  const ok = loadInbox.data() === expected
  return {
    value: `“${loadInbox.data()}”, ${requests()} requests`,
    ok,
    text: ok ? 'right' : `should be “${expected}”, the refresh is lost`,
  }
}

/** A list that is polled faster than the server answers. */
function polling({ action, sleep, withAsyncData, withCache, wrap }, ms, { hasWrap = true, onRequest } = {}) {
  let requests = 0
  const loadList = action(async () => {
    const version = ++requests
    onRequest?.()
    await (hasWrap ? wrap(sleep(ms)) : sleep(ms))
    return version
  }, 'loadList').extend(withAsyncData(), withCache())
  return { loadList, poll: () => loadList().catch(() => {}), requests: () => requests }
}

const checkPolling = (hasWrap) => async (core) => {
  const { loadList, poll, requests } = polling(core, 70, { hasWrap })
  const seen = []
  for (let i = 0; i < 10; i++) {
    poll()
    await pause(20)
    seen.push(loadList.data())
  }
  const ok = seen.some((data) => data !== undefined)
  return {
    value: `${requests()} requests, ${ok ? 'data appears' : 'never any data'}`,
    ok,
    text: ok ? 'right' : 'the list stays empty while it is polled',
  }
}

/** A slow refresh runs, the user saves, and `invalidate()` loads the saved data. */
async function checkSave({ action, withAsyncData, withCache }) {
  let server = 'old'
  const slow = Promise.withResolvers()
  let refreshing = false
  const loadList = action(
    () => refreshing ? slow.promise : Promise.resolve(server),
    'loadList',
  ).extend(withAsyncData(), withCache())
  await loadList()
  refreshing = true
  loadList().catch(() => {})
  await pause(0)
  server = 'new'
  refreshing = false
  await loadList.cacheAtom.invalidate()
  // Release the old response last even when the browser throttles timers.
  slow.resolve('old')
  await pause(0)
  const ok = loadList.data() === 'new'
  return { value: `the ${loadList.data()} data`, ok, text: ok ? 'right' : 'the old answer replaced the saved data' }
}

/** `swr: true`, and a body that returns the request directly, so an abort does not stop it. */
async function checkLateRefresh({ action, withAsyncData, withCache }) {
  const slow = Promise.withResolvers()
  let refreshing = false
  const loadPage = action(
    (page) => refreshing && page === 'A' ? slow.promise : Promise.resolve(`page ${page}`),
    'loadPage',
  ).extend(withAsyncData(), withCache({ swr: true }))
  await loadPage('A')
  refreshing = true
  loadPage('A').catch(() => {}) // page A refreshes slowly
  await pause(0)
  await loadPage('B').catch(() => {}) // the user opens page B
  slow.resolve('page A')
  await pause(0)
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
  title: 'Cached requests: an empty page, and polling without data',
  summary:
    'Press “Open the page”: a header and a sidebar load the same profile, and “Before” stays empty. Then press “Poll the list”: the page asks every 0.1 seconds, and the server needs 0.35 seconds. The list of “Before” never gets any data.',
  artifact: 'https://github.com/reatom/reatom/pull/1468/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/cache-join-aborted',
      commit: '283e9a7ea01025b425828b5596b40840b28296ec',
      packages: {
        '@reatom/core': 'acc21f11f85dba9f3a982052ce2d7f0d63a349e5d21bc1d402d5ad295446da29',
      },
    },
  ],
  demoHeight: '19rem',
  demoOrder: ['Open the page', 'Poll the list'],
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
    let polls = 0
    let isPolling = false
    const list = polling(core, 350, { onRequest: () => setTimeout(showList) })
    const listState = make('banner')
    const listNote = document.createElement('small')
    root.append(listState, listNote)
    const showList = () => {
      const data = list.loadList.data()
      listState.className = data === undefined ? 'banner busy' : 'banner'
      listState.textContent = data === undefined ? 'List: no data' : `List: version ${data}`
      listNote.textContent = `Polls: ${polls}. Requests to the server: ${list.requests()}${isPolling ? '. The polling runs…' : ''}`
    }
    const stopList = list.loadList.data.subscribe(() => setTimeout(showList))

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
        'Poll the list': async () => {
          if (isPolling) return
          isPolling = true
          for (let i = 0; i < 30 && isPolling; i++) {
            polls++
            list.poll()
            showList()
            await pause(100)
          }
          isPolling = false
          setTimeout(showList, 400)
        },
      },
      stop() {
        isPolling = false
        stop()
        stopList()
      },
    }
  },
  scenarios: [
    { name: 'The header and the sidebar mount at once', check: check({ calls: 2, expected: 'hello, Ann' }) },
    { name: 'The same, and the request fails', check: check({ calls: 2, fails: true, expected: 'error: no connection' }) },
    { name: 'The sidebar mounts a moment later', check: check({ calls: 2, delay: 5, expected: 'hello, Ann' }) },
    { name: 'Only the header', check: check({ calls: 1, expected: 'hello, Ann' }) },
    { name: 'Polling faster than the server', check: checkPolling(true) },
    { name: 'The same, and the request does not use wrap', check: checkPolling(false) },
    { name: 'Go back to a cached page while another page prefetches', check: checkReader(false) },
    { name: 'Two refreshes of the inbox at once', check: checkInbox(2) },
    { name: 'One refresh of the inbox', check: checkInbox(1) },
    { name: 'The user opens page B while page A refreshes slowly', check: checkLateRefresh },
    { name: 'Save during a slow refresh, then cacheAtom.invalidate()', check: checkSave },
  ],
  notes: [
    'Know this before you choose: calls for the same data share one request. If a refresh already runs, load() after a save waits for it and can return the data from before the save. After a save, use cacheAtom.invalidate().',
    'This pull request is stacked on #1452, #1473 and #1441, so “This PR” contains all four. “Before” is v1001.',
  ],
}
