import { v1001 } from '../builds.js'

/** Day B always fails. `withCache` keeps the days that were loaded. */
function app({ action, sleep, withAsyncData, withCache, wrap }, duration) {
  const fetchDay = action(async (id) => {
    await wrap(sleep(duration))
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
  const { fetchDay, load, stop } = app(core, 1)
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

export default {
  title: 'Cached data next to the error of another call',
  summary:
    'Open day A, then day B, which fails, then day A again. The cache answers the last one. “Before” still shows the error of day B.',
  artifact: 'https://github.com/reatom/reatom/pull/1441/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/cache-hit-resets-error',
      commit: '935b904f290dec26a90f0d1053e93b5f6ec8945d',
      packages: {
        '@reatom/core': 'b51ae176a45fd6a1214fe232493b2fcdc5555ec7a851f53838a0512390c59582',
      },
    },
  ],
  demoOrder: ['Open day A', 'Open day B (fails)', 'Open day A'],
  demo(core, _, root) {
    const { fetchDay, load, stop } = app(core, 300)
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
    { name: 'Day A, then day B, which fails', check: check(['A', 'B'], 'could not load day B') },
    { name: 'Day A, day B, then day A from the cache', check: check(['A', 'B', 'A'], undefined) },
    { name: 'Day A, day B, then day C, which is not cached', check: check(['A', 'B', 'C'], undefined) },
  ],
}
