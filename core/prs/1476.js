import { v1001 } from '../builds.js'

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Two cached pages. After the first load, each answer for page A is slow. The API client
 * returns its promise directly, and `hasWrap` adds the `wrap` that the handbook asks for.
 */
function reader(
  { atom, computed, withAsyncData, withCache, wrap },
  { fast, slow, fails, hasWrap, onRefresh, refreshGate },
) {
  let isSlow = false
  const api = async (id) => {
    const isLate = isSlow && id === 'A'
    if (isLate) onRefresh?.('runs')
    if (isLate && refreshGate) await refreshGate
    else await pause(isLate ? slow : fast)
    if (isLate) onRefresh?.('ended')
    if (isLate && fails) throw new Error('page A is offline')
    return `text of page ${id}`
  }
  const page = atom('A', 'page')
  const article = computed(
    () => (hasWrap ? wrap(api(page())) : api(page())),
    'article',
  ).extend(withAsyncData(), withCache({ swr: true }))
  return {
    page,
    article,
    slowDown() {
      isSlow = true
    },
  }
}

/** Reads page B, opens page A again from the cache, and goes back to page B. */
const check =
  ({ fails, hasWrap } = {}) =>
  async (core) => {
    const late = Promise.withResolvers()
    const { page, article, slowDown } = reader(core, { fast: 5, refreshGate: late.promise, fails, hasWrap })
    const stops = [article.data.subscribe(() => {}), article.error.subscribe(() => {})]
    await pause(30)
    slowDown()
    for (const next of ['B', 'A', 'B']) {
      page.set(next)
      await pause(30)
    }
    late.resolve() // page A must finish after B, even with throttled timers
    await pause(0)
    const text = article.data()
    const error = article.error()?.message
    for (const stop of stops) stop()
    const ok = text === 'text of page B' && !error
    return {
      value: `page B: ${text}${error ? `, error “${error}”` : ''}`,
      ok,
      text: ok ? 'right' : `this ${error ? 'error' : 'text'} belongs to page A`,
    }
  }

export default {
  title: 'A late refresh of page A replaces the text of page B',
  summary:
    'Press “Open page B”, then “Open page A”, and go back with “Open page B” within 2.5 seconds. Page A comes from the cache, and a slow refresh of it starts. When this refresh ends, “Before” shows the text of page A on page B.',
  artifact: 'https://github.com/reatom/reatom/pull/1476/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/computed-late-refresh',
      commit: 'f1c8247fae0f8666d7464a374553faff058b0547',
      packages: {
        '@reatom/core': '23bdd14d649881755b2062d4dc42f1b2e049703fbf9b1300aced251b3eb8ecfe',
      },
    },
  ],
  demoHeight: '11rem',
  // The last press changes nothing. It only gives the slow refresh time to end.
  demoOrder: ['Open page B', 'Open page A', 'Open page B', 'Open page B'],
  demo(core, _, root) {
    let refresh = 'none'
    const { page, article, slowDown } = reader(core, {
      fast: 100,
      slow: 2500,
      onRefresh(state) {
        refresh = state
        setTimeout(show)
      },
    })
    const title = document.createElement('div')
    const content = document.createElement('div')
    const note = document.createElement('small')
    root.replaceChildren(title, content, note)
    let text = 'loading…'
    const show = () => {
      const isWrong = text.startsWith('text') && !text.endsWith(page())
      title.textContent = `Page ${page()}`
      content.className = isWrong ? 'banner failed' : 'banner'
      content.textContent = text
      note.textContent = `Slow refresh of page A: ${refresh}`
    }
    const stop = article.data.subscribe((data) => {
      if (data !== undefined) text = data
      setTimeout(show)
    })
    const firstPage = pause(300).then(slowDown)
    const open = (next) => async () => {
      await firstPage
      page.set(next)
      show()
    }
    show()
    return { steps: { 'Open page A': open('A'), 'Open page B': open('B') }, stop }
  },
  scenarios: [
    { name: 'The refresh of page A works, and ends late', check: check() },
    { name: 'The refresh of page A fails, and ends late', check: check({ fails: true }) },
    { name: 'The first case, and the request uses wrap', check: check({ hasWrap: true }) },
  ],
  notes: [
    'A choice for the maintainer: with wrap in the body, “Before” is right too, and the handbook asks for it. So the other way is one more sentence in the docs, without this code.',
    'This pull request is stacked on #1468, so “This PR” contains the whole stack: #1452, #1473, #1441, #1468 and this one. “Before” is v1001. #1468 alone does not repair this case.',
  ],
}
