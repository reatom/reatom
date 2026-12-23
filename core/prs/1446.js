import { v1001 } from '../builds.js'

const pause = (ms) => new Promise((resolve) => nativeSetTimeout(resolve, ms))
const nativeSetTimeout = globalThis.setTimeout.bind(globalThis)
const nativeClearTimeout = globalThis.clearTimeout.bind(globalThis)

/** Every timer of this iframe that has not fired and was not cleared: id → delay. */
const timers = new Map()
/** Starts to count. `sleep` finds these functions through the global scope. */
function countTimers() {
  globalThis.setTimeout = (callback, delay, ...args) => {
    const id = nativeSetTimeout(() => {
      timers.delete(id)
      callback(...args)
    }, delay)
    timers.set(id, delay)
    return id
  }
  globalThis.clearTimeout = (id) => {
    timers.delete(id)
    nativeClearTimeout(id)
  }
}
function clearTimers() {
  for (const id of timers.keys()) nativeClearTimeout(id)
  timers.clear()
}

/** Waits after each letter. A new letter aborts the previous wait. */
const reatomSearch = ({ action, sleep, withAbort, wrap }, delay, onSearch) =>
  action(async (text) => {
    await wrap(sleep(delay))
    onSearch(text)
  }, 'search').extend(withAbort())

const live = (expected, run) => async (core) => {
  countTimers()
  clearTimers()
  run(core)
  await pause(20)
  const { size } = timers
  clearTimers()
  return {
    value: `${size} live ${size === 1 ? 'timer' : 'timers'}`,
    ok: size === expected,
    text: size === expected ? 'right' : size - expected === 1 ? '1 belongs to an aborted wait' : `${size - expected} belong to aborted waits`,
  }
}
const ignore = () => {}

/** The browser waits for a `sleep` promise, and an aborted call waits for it too. */
const browserWaits = (consume) => async ({ action, sleep, withAbort, wrap }) => {
  const shared = sleep(50)
  let done = false
  consume(shared).then(() => (done = true))
  const wait = action(async () => wrap(shared), 'wait').extend(withAbort())
  wait().catch(ignore)
  wait.abort()
  await pause(300)
  return {
    value: done ? 'it continues' : 'it never ends',
    ok: done,
    text: done ? 'right' : 'the promise never resolves for the browser',
  }
}

export default {
  title: 'sleep clears its timer after an abort: an idea that is not safe',
  state:
    'This is not a proposed fix. It clears the timers, but it breaks browser features that wait for the same promise. See the last two rows.',
  summary:
    'A search field waits 3 seconds after each letter, and a new letter aborts the wait before. Type in the fields or press the buttons, and watch the number of live timers.',
  artifact: 'https://github.com/reatom/reatom/pull/1446/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 't3/sleep-clears-timer-on-abort',
      commit: 'a3355d619445e1c001ff0bdd40313f45bfa955cb',
      packages: {
        '@reatom/core': '0a481695a319e7985acfb38c3572061bb109caac201af107f83c0586eb10af7b',
      },
    },
  ],
  demoHeight: '9rem',
  demoOrder: ['Type 10 letters', 'Abort the search'],
  demo(core, _, root) {
    countTimers()
    clearTimers()
    const search = reatomSearch(core, 3000, (text) => {
      result.textContent = `Searched for “${text}”`
    })
    const input = Object.assign(document.createElement('input'), {
      ariaLabel: 'Search',
      placeholder: 'Search',
      oninput: () => {
        result.textContent = 'Waiting…'
        search(input.value).catch(ignore)
      },
    })
    const count = document.createElement('div')
    const result = document.createElement('small')
    result.textContent = 'Nothing searched yet'
    root.replaceChildren(input, count, result)
    let stopped = false
    const show = () => {
      if (stopped) return
      count.textContent = `Live timers: ${timers.size}`
      nativeSetTimeout(show, 100)
    }
    show()
    return {
      steps: {
        'Type 10 letters': () => {
          for (const letter of 'reatomatom') {
            input.value += letter
            input.oninput()
          }
        },
        'Abort the search': () => {
          search.abort()
          result.textContent = 'Aborted'
        },
      },
      stop() {
        stopped = true
        search.abort()
        clearTimers()
      },
    }
  },
  scenarios: [
    {
      name: 'Wait 5 seconds, abort immediately',
      check: live(0, (core) => {
        const search = reatomSearch(core, 5000, ignore)
        search('r').catch(ignore)
        search.abort()
      }),
    },
    {
      name: 'Type 10 letters in the search field',
      check: live(1, (core) => {
        const search = reatomSearch(core, 5000, ignore)
        for (let i = 0; i < 10; i++) search('r').catch(ignore)
      }),
    },
    {
      name: 'Another await of the same sleep, after the abort',
      async check({ action, sleep, withAbort, wrap }) {
        const shared = sleep(50)
        const wait = action(async () => wrap(shared), 'wait').extend(withAbort())
        let done = false
        wait().catch(ignore)
        shared.then(() => (done = true))
        wait.abort()
        await pause(150)
        return { value: done ? 'it continues' : 'it hangs', ok: done }
      },
    },
    {
      name: 'navigator.locks waits for the same sleep, after the abort',
      check: browserWaits((shared) =>
        navigator.locks.request(`sleep-${crypto.randomUUID()}`, () => shared),
      ),
    },
    {
      name: 'A ReadableStream starts with the same sleep, after the abort',
      check: browserWaits((shared) =>
        new ReadableStream({ start: () => shared, pull: (stream) => stream.close() })
          .getReader()
          .read(),
      ),
    },
  ],
  notes: [
    'The change finds other consumers through JavaScript code that a promise runs when somebody awaits it. The browser subscribes to a promise without that code, so the change does not see it and clears the timer.',
    'The page counts the timers by replacing setTimeout and clearTimeout inside each iframe, in the same way on both sides.',
  ],
}
