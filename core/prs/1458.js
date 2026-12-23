import { v1001 } from '../builds.js'

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** A mail panel. Each folder polls the server while someone shows it. */
function app({ action, atom, computed, withConnectHook }, period) {
  const polls = { inbox: 0, archive: 0 }
  const timers = {}
  const feed = (name) =>
    atom([], name).extend(
      withConnectHook(() => {
        timers[name] = setInterval(() => polls[name]++, period)
        return () => {
          clearInterval(timers[name])
          delete timers[name]
        }
      }),
    )
  const inbox = feed('inbox')
  const archive = feed('archive')
  const folder = atom('inbox', 'folder')
  const letters = computed(() => (folder() === 'inbox' ? inbox() : archive()), 'letters')
  const label = computed(() => `${letters().length} letters`, 'label')
  const openFolder = action((name, read) => {
    folder.set(name)
    if (read) return letters().length
  }, 'openFolder')
  return { polls, timers, label, openFolder }
}

/** The click opens the archive and closes the panel, or keeps it. */
const check =
  ({ close, read }) =>
  async (core) => {
    const { timers, label, openFolder } = app(core, 5)
    const off = label.subscribe()
    await pause(20)
    // React runs the click handler first and removes the panel before the queued updates.
    openFolder('archive', read)
    if (close) off()
    await pause(20)
    // Do not count the polls: a browser slows down the timers of a frame that is not visible.
    const active = 'archive' in timers
    if (!close) off()
    const ok = active === !close
    return { value: `the archive ${active ? 'polls' : 'is quiet'}`, ok, text: ok ? 'right' : 'nobody shows it' }
  }

/** A query is reset, and its component unmounts in the same tick. */
async function checkReset({ atom, computed, withAsyncData, withConnectHook }) {
  let isPolling = false
  const source = atom('letters', 'source').extend(
    withConnectHook(() => {
      isPolling = true // the start of a timer, and the cleanup stops it
      return () => {
        isPolling = false
      }
    }),
  )
  const query = computed(async () => source(), 'query').extend(withAsyncData())
  const off = query.ready.subscribe(() => {})
  await query()
  await pause(20)
  const hasStarted = isPolling
  query.reset()
  off()
  await pause(20)
  const ok = hasStarted && !isPolling
  return {
    value: `the source ${isPolling ? 'polls' : 'is quiet'}`,
    ok,
    text: ok ? 'right' : 'nobody shows it',
  }
}

export default {
  title: 'A folder that polls after its panel is closed',
  summary:
    'One click closes the mail panel, opens the archive and reads the number of letters. “Before” polls the archive for ever, although nobody shows it. The last row of the table is a query that is reset and unmounted in one tick: an earlier version of this PR did not close its connection.',
  artifact: 'https://github.com/reatom/reatom/pull/1458/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'Earlier version',
      branch: 'fix/disconnect-switched-dependency',
      commit: '4756d5e86cde1e57f6ba0db1b5333623fafb0e75',
      packages: { '@reatom/core': 'd5b5222d3c5c9c461d2e31eda0a534bf43eb642eeaf6daa708f471e8fcf23bb4' },
    },
    {
      label: 'This PR',
      branch: 'fix/disconnect-switched-dependency',
      commit: '9ea81574e0a80e8a1892511071371329ce9cf2d2',
      packages: { '@reatom/core': '2aa418ba9fe8645d888ac9d32669df885f1638bc4f39dde244046f3649027f8d' },
    },
  ],
  demoHeight: '15rem',
  demoOrder: ['Close the panel and open the archive'],
  demo(core, _, root) {
    const period = 300
    const { polls, label, openFolder } = app(core, period)
    const make = (className) => Object.assign(document.createElement('div'), { className })
    const panel = make('card')
    const folders = { inbox: make('banner'), archive: make('banner') }
    root.replaceChildren(panel, folders.inbox, folders.archive)
    let isOpen = true
    const off = label.subscribe((text) => (panel.textContent = `Mail panel: ${text}`))
    const seen = { inbox: [0, 0], archive: [0, 0] } // the last count, and when it changed
    const show = () => {
      for (const [name, element] of Object.entries(folders)) {
        if (seen[name][0] !== polls[name]) seen[name] = [polls[name], performance.now()]
        const active = seen[name][0] > 0 && performance.now() - seen[name][1] < 2 * period
        element.className = active ? 'banner busy' : 'banner'
        element.textContent = `${name}: ${polls[name]} polls, ${active ? 'polls the server' : 'quiet'}`
      }
    }
    show()
    const timer = setInterval(show, 100)
    return {
      steps: {
        'Close the panel and open the archive': () => {
          if (!isOpen) return
          isOpen = false
          openFolder('archive', true)
          off()
          panel.textContent = 'The mail panel is closed. Nobody shows a folder.'
        },
      },
      stop() {
        clearInterval(timer)
        if (isOpen) off()
      },
    }
  },
  scenarios: [
    { name: 'Close the panel, open the archive, read the number', check: check({ close: true, read: true }) },
    { name: 'The same without the read', check: check({ close: true, read: false }) },
    { name: 'Open the archive and keep the panel', check: check({ close: false, read: true }) },
    { name: 'Reset a query and unmount its component in the same tick', check: checkReset },
  ],
  notes: [
    'The last row was wrong in the first version of this pull request. So the page shows that version too.',
    'This pull request is stacked on #1450, so “This PR” contains both. “Before” is v1001.',
  ],
}
