import { compareD157 } from '../embedded.js'
import { errorFirst } from '../cache-scenarios.js'
import { tick } from '../revisit.js'

/** Day B always fails. `withCache` keeps the days that were loaded. */
function app({ action, withAsyncData, withCache, wrap }) {
  const fetchDay = action(async (id) => {
    await wrap(Promise.resolve())
    if (id === 'B') throw new Error('could not load day B')
    return `day ${id}`
  }, 'fetchDay').extend(
    withAsyncData({ initState: null, status: true }),
    withCache({ swr: false }),
  )
  const stop = fetchDay.status.subscribe()
  const load = (id) => fetchDay(id).catch(() => {})
  return { fetchDay, load, stop }
}

/** Opens the days in order and compares the error with the shown data. */
const check = (days, expected) => async (core) => {
  const { fetchDay, load, stop } = app(core)
  for (const day of days) await load(day)
  const error = fetchDay.error()?.message
  const { isRejected } = fetchDay.status()
  stop()
  const ok = error === expected && isRejected === Boolean(expected)
  return {
    value: `${fetchDay.data()}, ${error ? `error “${error}”` : 'no error'}`,
    ok,
    text: ok ? 'right' : 'the error of day B is still there',
  }
}

/** A refresh fails, and two components retry at once. A rejected status needs an error. */
async function checkRetries({ action, withAsyncData, withCache, wrap }) {
  let count = 0
  const loadInbox = action(async () => {
    const number = ++count
    await wrap(Promise.resolve())
    if (number === 2) throw new Error('offline')
    return `inbox ${number}`
  }, 'loadInbox').extend(withAsyncData({ status: true }), withCache())
  const stop = loadInbox.status.subscribe(() => {})
  await loadInbox()
  await loadInbox().catch(() => {})
  loadInbox().catch(() => {})
  loadInbox().catch(() => {})
  await tick()
  const { isRejected, error } = loadInbox.status()
  stop()
  const ok = !isRejected || error !== undefined
  return {
    value: `${isRejected ? 'rejected' : 'not rejected'}, ${error ? `error “${error.message}”` : 'no error'}`,
    ok,
    text: ok ? 'right' : 'rejected without an error',
  }
}

export default {
  title: 'Cached data next to the error of another call',
  summary:
    'Open day A, then day B, which fails, then day A again. The cache answers the last one. v1001 still shows the error of day B.',
  artifact: 'https://github.com/reatom/reatom/pull/1441/artifacts/1',
  builds: compareD157(
    'fix/cache-hit-resets-error',
    '89409e7281313345908dd57d44f4b9aff84d4fd3',
    'd21159d7b190cae9d3dc0392f2f43e7a74b72c000bf7cec5a59e866453c7a3fd',
  ),
  demoOrder: ['Open day A', 'Open day B (fails)', 'Open day A'],
  demo(core, _, root) {
    const { fetchDay, load, stop } = app(core)
    const data = document.createElement('div')
    const error = document.createElement('div')
    error.className = 'problem'
    root.replaceChildren(data, error)
    const show = () => {
      data.textContent = `Shown: ${fetchDay.data() ?? 'nothing yet'}`
      error.textContent = fetchDay.error()?.message ?? ''
    }
    const open = (id) => async () => {
      data.textContent = `Opening day ${id}…`
      await load(id)
      show()
    }
    show()
    return {
      steps: { 'Open day A': open('A'), 'Open day B (fails)': open('B') },
      stop,
    }
  },
  scenarios: [
    { name: 'Day A, day B, then day A from the cache', check: check(['A', 'B', 'A'], undefined) },
    { name: 'Day A, then day B, which fails', check: check(['A', 'B'], 'could not load day B') },
    { name: 'Day A, day B, then day C, which is not cached', check: check(['A', 'B', 'C'], undefined) },
    { name: 'A refresh fails, then two retries at once: a rejected status has an error', check: checkRetries },
    { name: 'Read the error banner first, then load C', check: errorFirst,
      group: { area: 'Known limit · needs #1468', expanded: true } },
  ],
  notes: ['This pull request is stacked on #1452 and #1473, so “This PR” contains all three. The base is v1001.'],
}
