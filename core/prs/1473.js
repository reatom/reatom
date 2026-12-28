import { compareD157 } from '../embedded.js'
import { tick } from '../revisit.js'
import { checkReader, drawReader, late } from '../cache-scenarios.js'

/** The server loads the profile and saves its cache. The browser restores the cache. */
async function checkServerRendering(core) {
  const { action, context, createMemStorage, reatomPersist, withAsyncData, withCache, wrap } = core
  const name = `restored-${crypto.randomUUID()}`
  const storage = createMemStorage({ name, subscribe: false })
  const loadProfile = action(async () => 'Ann', `${name}.loadProfile`).extend(
    withAsyncData({ status: true }),
    withCache({ swr: false, withPersist: reatomPersist(storage) }),
  )
  const saved = await context.start(async () => {
    await wrap(loadProfile())
    await wrap(tick())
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
      ok: isFulfilled && data === 'Ann',
      text: isFulfilled ? 'right' : 'a page that waits for the status stays empty',
    }
  })
}

/** A call fails, and the next one is aborted. */
async function checkAbortAfterFailure({ action, withAsyncData, wrap }) {
  const save = action(async (fails) => {
    await wrap(Promise.resolve())
    if (fails) throw new Error('offline')
  }, 'save').extend(withAsyncData({ status: true }))
  const stop = save.status.subscribe(() => {})
  await save(true).catch(() => {})
  save(false).catch(() => {})
  save.abort()
  await tick()
  const { isRejected, error } = save.status()
  stop()
  const ok = isRejected && error?.message === 'offline'
  return {
    value: `${isRejected ? 'rejected' : 'not rejected'}, ${error ? `error “${error.message}”` : 'no error'}`,
    ok,
    text: ok ? 'right' : 'status().error.message crashes',
  }
}

/** A computed that reads its own status. It must run once for each key. */
async function checkOwnStatus({ atom, computed, withAsyncData, wrap }) {
  let runs = 0
  const id = atom(0, 'id')
  const resource = computed(async () => {
    // A circle could run without an end.
    if (++runs > 20) throw new Error('stopped after 20 runs')
    const key = id()
    if (key === 1) resource.status()
    await wrap(Promise.resolve())
    return key
  }, 'resource').extend(withAsyncData({ status: true }))
  const stop = resource.status.subscribe(() => {})
  for (const key of [0, 1, 2]) {
    id.set(key)
    await resource().catch(() => {})
    await tick()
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

const reset = (reject) => async ({ action, withAsync, withAbort }) => {
  const a = Promise.withResolvers(), b = Promise.withResolvers()
  const save = action((promise) => promise).extend(withAsync({ status: true }), withAbort('manual'))
  save(a.promise).catch(() => {})
  await tick()
  save.status.reset()
  save(b.promise).catch(() => {})
  if (reject) a.reject(Error('Old failure'))
  else a.resolve('Old result')
  await tick()
  const pending = save.status()
  save.abort()
  await tick()
  const end = save.status()
  b.resolve()
  const inherited = end.isRejected || end.isFulfilled || end.isEverSettled
  return {
    value: (pending.isFirstPending ? 'First request' : 'Later request') + (inherited ? ' · old result' : ' · reset'),
    ok: pending.isFirstPending && !pending.isEverSettled && !inherited,
  }
}

// Dismissing an error should survive a retry that never gets a response.
const dismiss = (resetStatus) => async ({ action, withAsync, withAbort, wrap }) => {
  const requests = []
  const save = action(() => {
    const request = Promise.withResolvers()
    requests.push(request)
    return wrap(request.promise)
  }, 'save').extend(withAsync({ status: true }), withAbort())
  const stop = save.status.subscribe()
  try {
    save().catch(() => {})
    requests[0].reject(Error('offline'))
    await tick()
    const first = save.status().error?.message
    save.error.set(undefined)
    if (resetStatus) save.status.reset()
    await tick()
    const cleared = save.status().error
    save().catch(() => {})
    await tick()
    save.abort()
    requests[1].resolve()
    await tick()
    const status = save.status().error?.message, error = save.error()?.message
    return {
      value: `status().error = ${status ?? 'empty'} · error() = ${error ?? 'empty'}`,
      ok: first === 'offline' && !cleared && !status && !error,
      text: 'Both should stay empty after dismissal',
    }
  } finally {
    stop()
  }
}

export default {
  title: 'A spinner that never stops',
  summary:
    'The reader shows page 0. Press “Open page 1 and go back”: page 1 prefetches page 2 while the user returns to the cached page 0. All requests end, but v1001 shows “loading…” for ever.',
  artifact: 'https://github.com/reatom/reatom/pull/1473/artifacts/1',
  builds: compareD157(
    'fix/derived-async-status',
    '5b228f64ae3cd38879ca815e8267b9041adca9b9',
    'f178ae65bbe535f83ca027c0d2e001de6d6bb10c175cf009e2191c309e64e1a9',
  ),
  demoHeight: '9rem',
  demoOrder: ['Open page 1 and go back'],
  demo(core, _, root) {
    root.replaceChildren()
    const { goBack, stop } = drawReader(core, root)
    return { steps: { 'Open page 1 and go back': goBack }, stop }
  },
  scenarios: [
    { name: 'Dismiss offline with error.set(undefined), retry and cancel', check: dismiss(false) },
    { name: 'Dismiss offline, also call status.reset(), retry and cancel', check: dismiss(true) },
    { name: 'Go back to a cached page while another page prefetches', check: checkReader(false) },
    { name: 'The same, and something reads the status between the two calls', check: checkReader(true) },
    { name: 'A call fails, and the next one is aborted', check: checkAbortAfterFailure },
    { name: 'The server saved the cache, and the browser restores it', check: checkServerRendering },
    { name: 'A computed reads its own status', check: checkOwnStatus },
    { name: 'Reset, start B, finish A and cancel B', check: reset(false) },
    { name: 'Reset, start B, reject A and cancel B', check: reset(true) },
    ...[null, undefined].map((parsed) => ({
      name: 'Keep the original error when parseError returns ' + parsed,
      async check({ action, withAsync }) {
        const send = action(async () => { throw Error('Offline') })
          .extend(withAsync({ status: true, parseError: () => parsed }))
        await send().catch(() => {})
        await tick()
        const status = send.status()
        return { value: status.error?.message ?? 'Missing', ok: status.isRejected && status.error?.message === 'Offline' }
      },
    })),
    { name: 'A refresh of A fails after B opens without wrap', check: late(true),
      group: { area: 'Known limit · late computed refresh', expanded: true } },
  ],
  notes: [
    'This pull request is stacked on #1452, so “This PR” contains both. The base is v1001.',
    'The row with the aborted call is a choice for the maintainer: the status keeps the old error after an abort, and error() is empty.',
  ],
}
