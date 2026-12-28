// Shared checks for the cache and status stack.
import { tick } from './revisit.js'

/** Cached pages with the default options. The reader shows the loading state of `status()`. */
export function reader({ action, notify, withAsyncData, withCache, wrap }) {
  const loadPage = action(async (page) => {
    await wrap(Promise.resolve())
    return `page ${page}`
  }, 'loadPage').extend(withAsyncData({ status: true }), withCache())
  const load = (page) => loadPage(page).catch(() => {})
  return {
    loadPage,
    load,
    /** Opens page 1. While it loads, it prefetches page 2, and the user goes back to page 0. */
    openAndGoBack(between) {
      load(1)
      notify()
      load(2)
      between?.()
      load(0)
    },
  }
}

/** `hasRead`: something reads the status between the prefetch and the way back. */
export const checkReader = (hasRead) => async (core) => {
  const { loadPage, load, openAndGoBack } = reader(core)
  const stop = loadPage.status.subscribe(() => {})
  await load(0)
  openAndGoBack(hasRead ? () => loadPage.status() : undefined)
  await tick()
  const { isPending } = loadPage.status()
  const ok = !isPending && loadPage.pending() === 0 && loadPage.data() === 'page 0'
  const value = `${loadPage.data()}, ${isPending ? 'loading' : 'ready'}, ${loadPage.pending()} open requests`
  stop()
  return { value, ok, text: ok ? 'right' : 'expected page 0, ready, 0 open requests' }
}

/** Draws the reader into `root`. Returns its button and `stop`. */
export function drawReader(core, root) {
  const { loadPage, load, openAndGoBack } = reader(core)
  const state = document.createElement('div')
  const note = document.createElement('small')
  root.append(state, note)
  const show = () => {
    const { isPending } = loadPage.status()
    state.className = isPending ? 'banner busy' : 'banner'
    state.textContent = `Reader: ${loadPage.data() ?? 'no page yet'}, ${isPending ? 'loading…' : 'ready'}`
    note.textContent = `Open requests: ${loadPage.pending()}`
  }
  const stop = loadPage.status.subscribe(() => queueMicrotask(show))
  const firstPage = load(0).then(show)
  return {
    async goBack() {
      await firstPage
      openAndGoBack()
      await tick()
      show()
    },
    stop,
  }
}

// A banner reads error before the list reads data. Return to A before
// the original request settles, fail its replacement and then load C.
export async function banner({ atom, computed, withAsyncData, withCache, wrap }) {
  const page = atom('A'), queue = []
  const list = computed(() => {
    const gate = Promise.withResolvers()
    queue.push({ ...gate, id: page() })
    return wrap(gate.promise)
  }).extend(withAsyncData({ status: true }), withCache({ ignoreAbort: true, swr: false }))
  const off = list.data.subscribe()
  const read = (id) => {
    page.set(id)
    list.error()
    list().catch(() => {})
  }
  read('B')
  read('A')
  queue[2].reject(Error('A failed'))
  await tick()
  const before = list.error()?.message
  read('C')
  queue[3].resolve('C')
  await tick()
  const error = list.error()?.message
  const ok = before === 'A failed' && list.data() === 'C' && !error && list.status().isFulfilled
  const value = (before || 'No error') + ' → ' + list.data() + ' · ' + (error || 'clear')
  queue[0].resolve('old A')
  queue[1].resolve('old B')
  await tick()
  off()
  return { value, ok, text: 'expected A failed → C · clear' }
}

// Keep the refresh of A open until the user gets back to B.
export const late = (fails = false, wrapped = false) => async ({ atom, computed, withAsyncData, withCache, wrap }) => {
  const page = atom('A'), replies = []
  const article = computed(() => {
    const reply = Promise.withResolvers()
    replies.push({ ...reply, id: page() })
    return wrapped ? wrap(reply.promise) : reply.promise
  }).extend(withAsyncData({ status: true }), withCache({ swr: true }))
  const stops = [article.data.subscribe(), article.status.subscribe()]
  replies[0].resolve('A')
  await tick()
  page.set('B')
  await tick()
  replies[1].resolve('B')
  await tick()
  page.set('A')
  await tick()
  page.set('B')
  await tick()
  replies[3].resolve('new B')
  await tick()
  if (fails) replies[2].reject(Error('A offline'))
  else replies[2].resolve('new A')
  await tick()
  const result = article.data(), error = article.error()?.message
  const status = article.status().isFulfilled ? 'ready' : article.status().isRejected ? 'failed' : 'waiting'
  stops.forEach((stop) => stop())
  return {
    value: 'Page B · ' + result + ' · ' + (error ? error + ' · ' : '') + status,
    ok: result === 'new B' && !error && status === 'ready',
  }
}

export async function errorFirst({ atom, computed, withAsyncData, withCache, wrap }) {
  const page = atom('A')
  let answer
  const list = computed(async () => {
    page()
    answer = Promise.withResolvers()
    return await wrap(answer.promise)
  }).extend(withAsyncData({ status: true }), withCache({ swr: false }))
  for (const id of ['A', 'B', 'C']) {
    page.set(id)
    list.error()
    list.data()
    list.error()
    if (id === 'B') answer.reject(Error('B failed'))
    else answer.resolve(id)
    await tick()
  }
  const error = list.error()?.message
  return { value: list.data() + ' · ' + (error || 'clear'), ok: list.data() === 'C' && !error }
}

// The background poll and the Refresh button both retry the same cached list.
export const overlappingRetries = {
  name: 'Two retry() calls. Refresh returns new2 before the poll returns new1.',
  async check({ computed, withAsyncData, withCache, withSuspense, wrap }) {
    const replies = []
    const list = computed(() => {
      const reply = Promise.withResolvers()
      replies.push(reply)
      return wrap(reply.promise)
    }).extend(
      withAsyncData({ status: true }),
      withCache({ swr: true, ignoreAbort: false }),
      withSuspense(),
    )
    const view = computed(() => {
      try {
        return list.suspended()
      } catch (error) {
        if (error instanceof Promise) return 'loading'
        throw error
      }
    })
    const stopData = list.data.subscribe()
    const stopView = view.subscribe()
    try {
      replies[0].resolve('old')
      await tick()
      list.retry() // background poll
      await tick()
      list.retry() // Refresh
      await tick()
      if (replies.length !== 3) {
        return { value: replies.length + ' requests', ok: false, text: 'expected 3 requests' }
      }
      replies[2].resolve('new2')
      await tick()
      replies[1].resolve('new1')
      await tick()
      const data = list.data(), shown = view(), result = await list()
      return {
        value: `data() = ${data} · suspended() = ${shown} · await list() = ${result}`,
        ok: [data, shown, result].every((item) => item === 'new2'),
        text: 'All three should return new2',
      }
    } finally {
      stopView()
      stopData()
    }
  },
}
