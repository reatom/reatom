import { compare } from '../embedded.js'
import { element, pause } from '../demo.js'

const limit = 20
const repair = { area: 'Observable', expanded: true }
const limits = { area: 'Known limits of #1501', expanded: true }

// One connection per run. Only the last case uses a store that stays silent
// when the observable itself writes. External changes always notify listeners.
async function run({ context, reatomObservable }, task) {
  const frame = context.start()
  const listeners = new Set()
  let value = 0
  let shown
  let calls = 0
  let immediate
  const set = (n, report = true) => {
    value = n
    if (report) for (const listener of listeners) listener(n)
  }
  const source = reatomObservable({
    initState: 0,
    getState: () => value,
    subscribe(fn) {
      listeners.add(fn)
      fn(value)
      return () => listeners.delete(fn)
    },
    next(n) {
      if (++calls > limit) return
      set(n, task !== 'race')
    },
  })
  const off = frame.run(() => source.subscribe((n) => (shown = n)))
  try {
    await pause(0)
    frame.run(() => {
      if (task === 'outside') return set(2)
      if (task === 'twice') {
        source.set((n) => n + 1)
        source.set((n) => n + 1)
        return
      }
      source.set(1)
      if (task === 'read') immediate = source()
      if (task === 'race') set(2)
    })
    await pause(0)
    // Reading the atom again here could hide the difference from the subscriber.
    return { value, shown, calls, immediate }
  } finally {
    off()
  }
}

const callCount = (calls) => calls > limit
  ? `stopped after ${limit} calls`
  : `${calls} ${calls === 1 ? 'call' : 'calls'}`
const values = ({ value, shown }) => `Store ${value} · subscriber ${shown}`

export default {
  title: 'One write can keep a connected store busy forever',
  summary: 'The last group lists the known limits of #1501.',
  artifact: 'https://github.com/reatom/reatom/pull/1501/artifacts/1',
  builds: compare(
    'fix/observable-loop',
    'packages/core/d011a14eed9a2fdd03648a0c850e0aa9c8e80ea7/index.js.gz',
    '59f832ef22ac81715f158a746cb4f82dd399b96b0a91a26f569c2bc2936ef462',
  ),
  demoHeight: '11rem',
  demoOrder: ['Write 1'],
  demo(core, _, root) {
    const status = element('div', { className: 'banner busy' }, 'Ready to write')
    const result = element('div', { className: 'card' }, 'Each run starts at 0')
    root.replaceChildren(status, result)
    let busy = false
    return {
      steps: {
        async 'Write 1'() {
          if (busy) return
          busy = true
          const state = await run(core, 'write')
          status.className = state.calls === 1 ? 'banner' : 'banner failed'
          status.textContent = 'next · ' + callCount(state.calls)
          result.textContent = values(state)
          busy = false
        },
      },
      stop() {},
    }
  },
  scenarios: [
    {
      group: repair,
      name: 'One write ends',
      async check(core) {
        const { calls, value, shown } = await run(core, 'write')
        return { value: callCount(calls), ok: calls === 1 && value === 1 && shown === 1 }
      },
    },
    {
      group: repair,
      name: 'Change the store to 2 from outside',
      async check(core) {
        const state = await run(core, 'outside')
        return { value: values(state), ok: state.value === 2 && state.shown === 2 }
      },
    },
    {
      group: limits,
      name: 'Both builds read 0 instead of 1 immediately after set(1).',
      async check(core) {
        const { immediate } = await run(core, 'read')
        return { value: `read ${immediate}`, ok: immediate === 1, text: 'expected 1' }
      },
    },
    {
      group: limits,
      name: 'Neither build reaches 2 after two increments in one tick.',
      async check(core) {
        const { value, calls } = await run(core, 'twice')
        return { value: `store ${value} · ${callCount(calls)}`, ok: value === 2, text: 'expected 2' }
      },
    },
    {
      group: limits,
      name: 'After set(1), v1001 keeps an outside change to 2 in the same tick, but #1501 overwrites it with 1.',
      async check(core) {
        const state = await run(core, 'race')
        const ok = state.value === 2 && state.shown === 2
        return { value: values(state), ok, text: ok ? 'right' : 'wrong · the queued write replaced 2' }
      },
    },
  ],
  notes: [
    'The last row shows a regression. This store reports outside changes only. The outside change happens before the queued write runs. With this PR the store goes back to 1 while the subscriber still shows 2. A later network or tab event comes after the write.',
    'Press Write 1 to try the first check. On v1001, the observable sends each value back to the store. The demo stops the loop by ignoring calls to next after the first 20. The table shows the store value at that point.',
  ],
}
