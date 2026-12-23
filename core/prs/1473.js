import { v1001 } from '../builds.js'
import { checkReader, drawReader } from '../cache-scenarios.js'

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** The server loads the profile and saves its cache. The browser restores the cache. */
async function checkServerRendering(core) {
  const { action, context, createMemStorage, reatomPersist, sleep, withAsyncData, withCache, wrap } = core
  const name = `restored-${crypto.randomUUID()}`
  const storage = createMemStorage({ name, subscribe: false })
  const loadProfile = action(async () => 'Ann', `${name}.loadProfile`).extend(
    withAsyncData({ status: true }),
    withCache({ swr: false, withPersist: reatomPersist(storage) }),
  )
  const saved = await context.start(async () => {
    await wrap(loadProfile())
    await wrap(sleep())
    return storage.snapshotAtom()
  })
  return context.start(async () => {
    storage.snapshotAtom.set(saved)
    const stop = loadProfile.status.subscribe(() => {})
    await wrap(loadProfile())
    const { isFulfilled } = loadProfile.status()
    const data = loadProfile.data()
    stop()
    return {
      value: `${data}, ${isFulfilled ? 'fulfilled' : 'not fulfilled'}`,
      ok: isFulfilled,
      text: isFulfilled ? 'right' : 'a page that waits for the status stays empty',
    }
  })
}

/** A call fails, and the next one is aborted. */
async function checkAbortAfterFailure({ action, sleep, withAsyncData, wrap }) {
  const save = action(async (fails) => {
    await wrap(sleep(5))
    if (fails) throw new Error('offline')
  }, 'save').extend(withAsyncData({ status: true }))
  const stop = save.status.subscribe(() => {})
  await save(true).catch(() => {})
  save(false).catch(() => {})
  save.abort()
  await pause(20)
  const { isRejected, error } = save.status()
  stop()
  const ok = !isRejected || error !== undefined
  return {
    value: `${isRejected ? 'rejected' : 'not rejected'}, ${error ? `error “${error.message}”` : 'no error'}`,
    ok,
    text: ok ? 'right' : 'status().error.message crashes',
  }
}

/** A computed that reads its own status. It must run once for each key. */
async function checkOwnStatus({ atom, computed, sleep, withAsyncData, wrap }) {
  let runs = 0
  const id = atom(0, 'id')
  const resource = computed(async () => {
    // A circle could run without an end.
    if (++runs > 20) throw new Error('stopped after 20 runs')
    const key = id()
    if (key === 1) resource.status()
    await wrap(sleep())
    return key
  }, 'resource').extend(withAsyncData({ status: true }))
  const stop = resource.status.subscribe(() => {})
  for (const key of [0, 1, 2]) {
    id.set(key)
    await resource().catch(() => {})
    await pause(10)
  }
  const pending = resource.pending()
  stop()
  const ok = runs === 3 && pending === 0
  return {
    value: `${runs} runs for 3 keys, pending ${pending}`,
    ok,
    text: ok ? 'right' : 'should be 3 runs, pending 0',
  }
}

export default {
  title: 'A spinner that never stops',
  summary:
    'The reader shows page 0. Press “Open page 1 and go back”: page 1 prefetches page 2 while the user returns to the cached page 0. All requests end, but “Before” shows “loading…” for ever.',
  artifact: 'https://github.com/reatom/reatom/pull/1473/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'Earlier version',
      branch: 'fix/derived-async-status',
      commit: 'd762233dacc4e7ec241cb3c1c76d473fa28c4ebd',
      packages: {
        '@reatom/core': '4644ae789aa717946862d4b7ce77e488aed6c72759d9b15b03b964fa88b20db5',
      },
    },
    {
      label: 'This PR',
      branch: 'fix/derived-async-status',
      commit: 'c244f4864fd24ff90bde6a9ac174a24c8c8cc3a8',
      packages: {
        '@reatom/core': '583132b702300e97cfbae009ba00077724244afeed70de53d3c10f926af3059f',
      },
    },
  ],
  demoHeight: '9rem',
  demoOrder: ['Open page 1 and go back'],
  demo(core, _, root) {
    root.replaceChildren()
    const { goBack, stop } = drawReader(core, root)
    return { steps: { 'Open page 1 and go back': goBack }, stop }
  },
  scenarios: [
    { name: 'Go back to a cached page while another page prefetches', check: checkReader(false) },
    { name: 'The same, and something reads the status between the two calls', check: checkReader(true) },
    { name: 'A call fails, and the next one is aborted', check: checkAbortAfterFailure },
    { name: 'The server saved the cache, and the browser restores it', check: checkServerRendering },
    { name: 'A computed reads its own status', check: checkOwnStatus },
  ],
  notes: [
    'The last row was wrong in an earlier version of this pull request. So the page shows that version too.',
    'This pull request is stacked on #1452, so “This PR” contains both. “Before” is v1001.',
    'The row with the aborted call is a choice for the maintainer: the status keeps the old error after an abort, and error() is empty.',
  ],
}
