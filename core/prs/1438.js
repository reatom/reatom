import { v1001 } from '../builds.js'

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** A request that restarts when `source` changes, and a loading flag with two readers. */
function app({ atom, computed, sleep, withAsyncData, wrap }, duration) {
  const source = atom(0, 'source')
  const resource = computed(async () => {
    const value = source()
    await wrap(sleep(duration))
    return value
  }, 'resource').extend(withAsyncData())
  const loading = computed(() => {
    resource.data() // restarts `resource`, which writes `pending`
    source()
    return resource.pending() > 0
  }, 'loading')
  const header = computed(() => loading(), 'header')
  const page = computed(() => loading(), 'page')
  return { source, resource, header, page }
}

/** `late`: the page connects in the same pass as the change. */
const check = (late, changes) => async (core) => {
  const { source, resource, header, page } = app(core, 5)
  const seen = []
  const stops = [header.subscribe()]
  const connect = () => stops.push(page.subscribe((value) => seen.push(value)))
  if (!late) connect()
  await pause(30)
  for (let i = 1; i <= changes; i++) {
    source.set(i)
    if (late && i === 1) connect()
    await pause(30)
  }
  const shown = seen.at(-1)
  // After several changes the base has not restarted the request, and this read would.
  const pending = changes === 1 ? `${resource.pending()} pending, ` : ''
  for (const stop of stops) stop()
  const ok = shown === false
  return {
    value: `${pending}the page shows ${shown ? '“loading”' : '“ready”'}`,
    ok,
    text: ok ? 'right' : 'the indicator stays on forever',
  }
}

export default {
  title: 'A loading indicator that stays on forever',
  summary:
    'Press “Change the source and open the page”. The request ends after half a second. “Before” still shows “Loading…”, and later changes do not help.',
  artifact: 'https://github.com/reatom/reatom/pull/1438/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 't3/async-state-bugs-stale-pending-cached',
      commit: 'de05a7ee9a51dc2e36bb6ce95eb75ddb852db469',
      packages: {
        '@reatom/core': 'ec1e2e1b23c5c40436dc87b732e1f050066ef4be35582914174b557f39f297c0',
      },
    },
  ],
  demoOrder: ['Change the source and open the page', 'Change the source'],
  demo(core, _, root) {
    const { source, resource, header, page } = app(core, 500)
    const stops = [header.subscribe()]
    const show = (text) => {
      root.textContent = text
    }
    const change = () => source.set(source() + 1)
    let open = false
    show('The page is closed')
    return {
      steps: {
        'Change the source and open the page': () => {
          change()
          if (open) return
          open = true
          stops.push(page.subscribe((loading) => show(loading ? 'Loading…' : `Ready: ${resource.data()}`)))
        },
        'Change the source': change,
      },
      stop: () => stops.forEach((stop) => stop()),
    }
  },
  scenarios: [
    { name: 'The page connects in the same pass as the change', check: check(true, 1) },
    { name: 'The same, and two more changes', check: check(true, 3) },
    { name: 'The page connected before the change', check: check(false, 1) },
  ],
}
