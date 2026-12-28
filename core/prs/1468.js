import { compareD157 } from '../embedded.js'
import { tick, example } from '../revisit.js'
import { checkReader, late, banner, errorFirst, overlappingRetries } from '../cache-scenarios.js'

/** A cached request with the default options, and the text that a component shows. */
function app({ action, computed, withAsyncData, withCache, wrap }, gate, { fails, onRequest } = {}) {
  const loadProfile = action(async () => {
    onRequest?.()
    await wrap(gate.promise)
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
function inbox({ action, withAsyncData, withCache, wrap }) {
  let requests = 0
  const loadInbox = action(async () => {
    const number = ++requests
    await wrap(Promise.resolve())
    return `inbox ${number}`
  }, 'loadInbox').extend(withAsyncData({ status: true }), withCache())
  const refresh = () => loadInbox().catch(() => {})
  return { loadInbox, refresh, requests: () => requests }
}

const checkInbox = (times) => async (core) => {
  const { loadInbox, refresh, requests } = inbox(core)
  await refresh()
  for (let i = 0; i < times; i++) refresh()
  await tick()
  const expected = 'inbox 2' // refreshes at the same time share one request
  const ok = loadInbox.data() === expected
  return {
    value: `“${loadInbox.data()}”, ${requests()} requests`,
    ok,
    text: ok ? 'right' : `should be “${expected}”, the refresh is lost`,
  }
}

/** Four polls start before the server delivers the first page. */
const checkPolling = (hasWrap) => async ({ action, withAsyncData, withCache, wrap }) => {
  const gate = Promise.withResolvers()
  let requests = 0
  const load = action(() => {
    requests++
    return hasWrap ? wrap(gate.promise) : gate.promise
  }).extend(withAsyncData(), withCache())
  for (let i = 0; i < 4; i++) {
    load().catch(() => {})
    await tick()
  }
  gate.resolve('list')
  await tick()
  return { value: requests + (requests === 1 ? ' request · ' : ' requests · ') + (load.data() || 'empty'), ok: load.data() === 'list' }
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
  await tick()
  server = 'new'
  refreshing = false
  await loadList.cacheAtom.invalidate()
  // Release the old response last even when the browser throttles timers.
  slow.resolve('old')
  await tick()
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
  await tick()
  await loadPage('B').catch(() => {}) // the user opens page B
  slow.resolve('page A')
  await tick()
  const ok = loadPage.data() === 'page B'
  return { value: `“${loadPage.data()}”`, ok, text: ok ? 'right' : 'page B is open, but page A replaced it' }
}

const check =
  ({ calls, later = false, fails, expected }) =>
  async (core) => {
    let requests = 0
    const gate = Promise.withResolvers()
    const { mount, page } = app(core, gate, { fails, onRequest: () => requests++ })
    let shown
    const stop = page.subscribe((text) => (shown = text))
    for (let i = 0; i < calls; i++) {
      mount()
      if (later) await tick()
    }
    gate.resolve()
    await tick()
    stop()
    const ok = shown === expected
    return {
      value: `“${shown}”, ${requests} ${requests === 1 ? 'request' : 'requests'}`,
      ok,
      text: ok ? 'right' : `should be “${expected}”`,
    }
  }

const group = { area: 'Known limits of #1468', expanded: true }
export default {
  title: 'Can the header and sidebar load the same profile?',
  summary: 'Both ask for Ann at once. They should share one request and show her name. A background poll and a manual refresh can still leave the list showing old data. See the two retries below.',
  artifact: 'https://github.com/reatom/reatom/pull/1468/artifacts/1',
  builds: compareD157(
    'fix/cache-join-aborted',
    'cbeabce9091b17ec6f5229d5da379c7ff682627b',
    '8b2cdbba67fe0d2bcefc201edaeeb8270981d4c077e3d0dc609243917bf4c79d',
  ),
  ...example('Open the page', 'Header and sidebar closed', check({ calls: 2, expected: 'hello, Ann' })),
  scenarios: [
    { ...overlappingRetries, group: { area: 'Regression · two retries', expanded: true } },
    { name: 'The header and the sidebar mount at once', check: check({ calls: 2, expected: 'hello, Ann' }) },
    { name: 'The same, and the request fails', check: check({ calls: 2, fails: true, expected: 'error: no connection' }) },
    { name: 'The sidebar mounts a moment later', check: check({ calls: 2, later: true, expected: 'hello, Ann' }) },
    { name: 'Only the header', check: check({ calls: 1, expected: 'hello, Ann' }) },
    { name: 'Polling faster than the server', check: checkPolling(true) },
    { name: 'The same, and the request does not use wrap', check: checkPolling(false) },
    { name: 'Go back to a cached page while another page prefetches', check: checkReader(false) },
    { name: 'Two refreshes of the inbox at once', check: checkInbox(2) },
    { name: 'One refresh of the inbox', check: checkInbox(1) },
    { name: 'The user opens page B while page A refreshes slowly', check: checkLateRefresh },
    { name: 'Save during a slow refresh, then cacheAtom.invalidate()', check: checkSave },
    { name: 'Read the error banner before the list', check: errorFirst },
    { name: 'Open A, B and A. Show the failure of A, then clear it on C.', check: banner },
    {
      group, name: 'The first caller leaves while the sidebar waits',
      async check({ action, withAsyncData, withCache, withAbort, wrap }) {
        const gate = Promise.withResolvers()
        const load = action(() => wrap(gate.promise)).extend(withAsyncData({ status: true }), withCache())
        const mount = () => action(() => load()).extend(withAbort())
        const header = mount(), sidebar = mount()
        const done = Promise.allSettled([header(), sidebar()])
        await tick()
        header.abort()
        await tick()
        gate.resolve('Ann')
        const [, result] = await done
        await tick()
        return { value: load.data() ?? result.reason?.name ?? 'Empty', ok: load.data() === 'Ann' }
      },
    },
    {
      group, name: 'Two components show a refresh indicator at once',
      async check({ action, withAsyncData, withCache, wrap }) {
        const gate = Promise.withResolvers()
        let count = 0
        const load = action(() => ++count === 1 ? Promise.resolve('old') : wrap(gate.promise))
          .extend(withAsyncData({ status: true }), withCache())
        await load()
        load().catch(() => {})
        load().catch(() => {})
        await tick()
        const shown = load.status().isSWR
        gate.resolve('new')
        await tick()
        return { value: (shown ? 'Visible' : 'Hidden') + ' · ' + load.data(), ok: shown && load.data() === 'new' }
      },
    },
    {
      group, name: 'Save during a refresh, then call load() instead of invalidate()',
      async check({ action, withAsyncData, withCache }) {
        const pending = Promise.withResolvers()
        let server = 'old', refresh = false
        const load = action(() => refresh ? pending.promise : Promise.resolve(server))
          .extend(withAsyncData(), withCache())
        await load()
        refresh = true
        load().catch(() => {})
        await tick()
        server = 'new'
        refresh = false
        load().catch(() => {})
        pending.resolve('old')
        await tick()
        return { value: load.data() + ' data', ok: load.data() === server }
      },
    },
    { group, name: 'A computed refresh of A fails after B opens (#1476)', check: late(true) },
  ],
  notes: [
    'The poll and Refresh both call retry() with swr: true, ignoreAbort: false and withSuspense(). The request uses wrap(). The list starts at “old”. On #1441 (89409e72), all three reads also return “new2”, as on v1001.',
    'Know this before you choose: calls for the same data share one request. If a refresh already runs, load() after a save waits for it and can return the data from before the save. After a save, use cacheAtom.invalidate().',
    'This pull request is stacked on #1452, #1473 and #1441, so “This PR” contains all four. The base is v1001.',
  ],
}
