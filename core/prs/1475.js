import { v1001 } from '../builds.js'

const LIMIT = 1500

/**
 * Starts a worker with the build of this side. A freeze stays inside of the worker, and
 * `terminate()` ends it. The page itself never runs the dangerous code.
 */
function startWorker(coreUrl, strategy, code) {
  const text = `
    import { atom, computed, withAbort, withAsync } from ${JSON.stringify(coreUrl)}
    let failed = false
    addEventListener('unhandledrejection', (event) => {
      event.preventDefault()
      failed = true
    })
    const id = atom(0)
    const resource = computed(async () => id())
      .extend(withAbort(${JSON.stringify(strategy)}), withAsync())
    ${code}`
  const url = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }))
  const worker = new Worker(url, { type: 'module' })
  return {
    worker,
    stop() {
      worker.terminate()
      URL.revokeObjectURL(url)
    },
  }
}

const check = (strategy) => (_, { coreUrl }) =>
  new Promise((resolve) => {
    const { worker, stop } = startWorker(
      coreUrl,
      strategy,
      `postMessage('ready')
       setTimeout(() => {
         resource() // one read, no subscription
         setTimeout(() => postMessage({ pending: resource.pending(), failed }), 50)
       }, 20)`,
    )
    const end = (value, ok, text) => {
      clearTimeout(timer)
      stop()
      resolve({ value, ok, text })
    }
    let timer = setTimeout(() => end('no result', false, 'the worker did not start'), 20_000)
    worker.onmessage = ({ data }) => {
      if (data === 'ready') {
        // The limit starts here, so that a slow start does not look like a freeze.
        clearTimeout(timer)
        timer = setTimeout(
          () => end('frozen, no timer runs', false, `the page stopped the worker after ${LIMIT / 1000} s`),
          LIMIT,
        )
        return
      }
      const { pending, failed } = data
      const ok = pending === 0 && !failed
      end(
        `the timer runs, ${pending} pending${failed ? ', an unhandled error' : ''}`,
        ok,
        ok ? 'right' : 'the read ends with an AbortError',
      )
    }
    worker.onerror = (event) => end(`error: ${event.message}`, false, 'the worker did not start')
  })

export default {
  title: 'One read of an async computed freezes the page',
  summary:
    'The clock and the computed run in a worker, so your tab is safe. Press “Read the computed once”. The worker of “Before” freezes: its clock stops, and no timer runs there any more. The page then stops this worker on purpose after 1.5 seconds. In a real app, this is the page itself.',
  artifact: 'https://github.com/reatom/reatom/pull/1475/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/abort-strategy-freeze',
      commit: '0fc7115773d2863e5fcf3d1fdb3797fb2d618242',
      packages: {
        '@reatom/core': 'd7286f18f87eeda11ad6895a4149a676840cf3cd8aa344e233159995c37ed7e2',
      },
    },
  ],
  demoHeight: '12rem',
  demoOrder: ['Read the computed once', 'Read the computed once'],
  demo(_, { coreUrl }, root) {
    const clock = document.createElement('div')
    const page = Object.assign(document.createElement('div'), { className: 'card' })
    const note = document.createElement('small')
    root.replaceChildren(clock, page, note)

    const { worker, stop } = startWorker(
      coreUrl,
      'manual',
      `let ticks = 0
       setInterval(() => postMessage(++ticks), 100)
       onmessage = () => resource() // one read, no subscription`,
    )
    let ticks = 0
    let lastTick = performance.now()
    let reads = 0
    let state = 'starts…'
    worker.onmessage = ({ data }) => {
      ticks = data
      lastTick = performance.now()
      if (state === 'starts…') state = 'runs'
    }
    worker.onerror = (event) => {
      state = `failed: ${event.message}`
    }
    let pageTicks = 0
    const timer = setInterval(() => {
      pageTicks++
      const silence = performance.now() - lastTick
      if (state === 'runs' && reads && silence > LIMIT) {
        stop()
        state = 'was frozen, and the page stopped it on purpose'
      }
      const isSilent = state === 'runs' && silence > 400
      clock.className = state !== 'runs' ? 'banner failed' : isSilent ? 'banner busy' : 'banner'
      if (state === 'starts…') clock.className = 'banner busy'
      clock.textContent = `Clock in the worker: ${(ticks / 10).toFixed(1)} s. The worker ${isSilent ? 'does not answer' : state}`
      page.textContent = `Clock of this page: ${(pageTicks / 10).toFixed(1)} s`
      note.textContent = `Reads: ${reads}`
    }, 100)
    return {
      steps: {
        'Read the computed once': () => {
          if (state !== 'runs') return
          reads++
          worker.postMessage('read')
        },
      },
      stop() {
        clearInterval(timer)
        stop()
      },
    }
  },
  scenarios: [
    { name: 'withAbort(“manual”): one read', check: check('manual') },
    { name: 'withAbort(“finally”): one read', check: check('finally') },
    { name: 'withAbort(“first-in-win”): one read', check: check('first-in-win') },
    { name: 'withAbort(“last-in-win”), the default: one read', check: check('last-in-win') },
  ],
  notes: [
    'Each row runs in its own worker. The page stops a worker on purpose if no timer has run there for 1.5 seconds.',
    'A subscribed computed does not freeze. The case needs withAbort("manual") or withAbort("finally") together with withAsync(), and a read without a subscriber, for example a component that is unmounted before the answer.',
  ],
}
