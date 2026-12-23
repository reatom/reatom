// Shared by the pull requests about cached requests: #1473 and #1468.
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Cached pages with the default options. The reader shows the loading state of `status()`. */
export function reader({ action, notify, sleep, withAsyncData, withCache, wrap }, ms) {
  const loadPage = action(async (page) => {
    await wrap(sleep(ms))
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
  const { loadPage, load, openAndGoBack } = reader(core, 5)
  const stop = loadPage.status.subscribe(() => {})
  await load(0)
  openAndGoBack(hasRead ? () => loadPage.status() : undefined)
  await pause(40)
  const { isPending } = loadPage.status()
  const value = `${loadPage.data()}, ${isPending ? 'loading' : 'ready'}, ${loadPage.pending()} open requests`
  stop()
  return { value, ok: !isPending, text: isPending ? 'the spinner never stops' : 'right' }
}

/** Draws the reader into `root`. Returns its button and `stop`. */
export function drawReader(core, root) {
  const { loadPage, load, openAndGoBack } = reader(core, 300)
  const state = document.createElement('div')
  const note = document.createElement('small')
  root.append(state, note)
  const show = () => {
    const { isPending } = loadPage.status()
    state.className = isPending ? 'banner busy' : 'banner'
    state.textContent = `Reader: ${loadPage.data() ?? 'no page yet'}, ${isPending ? 'loading…' : 'ready'}`
    note.textContent = `Open requests: ${loadPage.pending()}`
  }
  const stop = loadPage.status.subscribe(() => setTimeout(show))
  const firstPage = load(0).then(show)
  return {
    async goBack() {
      await firstPage
      openAndGoBack()
      setTimeout(show, 400)
    },
    stop,
  }
}
