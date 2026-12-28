import { beforeEach, expect, test, vi } from 'test'

import { computed } from '../core'
import { wrap } from '../methods'
import { reatomRoute } from '../routing'
import { sleep } from '../utils'
import { urlAtom } from './url'

beforeEach(() => {
  urlAtom.routes = {}
  document.body.innerHTML = ''
  if (window.location.href !== 'http://localhost/') {
    window.history.replaceState(null, '', '/')
  } else {
    window.history.replaceState(null, '', window.location.href)
  }
})

test.skip('urlAtom synchronizes history immediately', () => {
  urlAtom.go('/history-sync')

  expect(urlAtom().pathname).toBe('/history-sync')
  expect(window.location.pathname).toBe('/history-sync')
})

test('catchLinks dispatches hashchange for same-page anchors and pushes null state', async () => {
  const hashChanges: Array<string> = []
  const trackHashChange = () => hashChanges.push(window.location.hash)
  window.addEventListener('hashchange', trackHashChange)

  try {
    document.body.innerHTML = '<a id="hash-link" href="#section">section</a>'
    urlAtom.catchLinks.set(true)
    urlAtom.init()
    urlAtom.go('/', { replace: true, state: { panel: 'ports' } })
    await wrap(sleep())

    const link = document.getElementById('hash-link')
    if (!(link instanceof HTMLAnchorElement)) {
      throw new Error('Expected hash link element')
    }

    link.click()
    await wrap(sleep())

    expect(window.location.hash).toBe('#section')
    expect(hashChanges).toEqual(['#section'])
    expect(window.history.state).toBeNull()
    expect(urlAtom.state()).toBeNull()
  } finally {
    window.removeEventListener('hashchange', trackHashChange)
    document.body.innerHTML = ''
  }
})

test('init reads history.state and replace without state preserves it', async () => {
  window.history.replaceState({ panel: 'ports' }, '', window.location.href)
  urlAtom.init()

  expect(urlAtom.state()).toEqual({ panel: 'ports' })

  urlAtom.set((url) => {
    const next = new URL(url)
    next.searchParams.set('q', '1')
    return next
  }, true)
  await wrap(sleep())

  expect(window.location.search).toBe('?q=1')
  expect(window.history.state).toEqual({ panel: 'ports' })
  expect(urlAtom.state()).toEqual({ panel: 'ports' })
})

test('replace without state preserves externally replaced history.state', async () => {
  urlAtom.init()
  window.history.replaceState({ panel: 'ports' }, '', window.location.href)

  urlAtom.set((url) => {
    const next = new URL(url)
    next.searchParams.set('q', '2')
    return next
  }, true)
  await wrap(sleep())

  expect(window.location.search).toBe('?q=2')
  expect(window.history.state).toEqual({ panel: 'ports' })
})

test('push without state writes null and popstate restores URL and state in one transaction', async () => {
  urlAtom.init()

  urlAtom.go('/a', { state: { panel: 'ports' } })
  await wrap(sleep())
  expect(window.location.pathname).toBe('/a')
  expect(window.history.state).toEqual({ panel: 'ports' })
  expect(urlAtom.state()).toEqual({ panel: 'ports' })

  urlAtom.go('/b')
  await wrap(sleep())
  expect(window.location.pathname).toBe('/b')
  expect(window.history.state).toBeNull()
  expect(urlAtom.state()).toBeNull()

  const snapshots: Array<[string, unknown]> = []
  const snapshotAtom = computed(
    () => [urlAtom().pathname, urlAtom.state()] as [string, unknown],
    'urlStateSnapshot',
  )
  const unsubscribe = snapshotAtom.subscribe((value) => snapshots.push(value))

  try {
    const popstatePromise = new Promise<void>((resolve) => {
      window.addEventListener('popstate', () => resolve(), { once: true })
    })
    window.history.back()
    await wrap(popstatePromise)
    await wrap(sleep())

    expect(urlAtom().pathname).toBe('/a')
    expect(urlAtom.state()).toEqual({ panel: 'ports' })
    expect(snapshots).toEqual([
      ['/b', null],
      ['/a', { panel: 'ports' }],
    ])
  } finally {
    unsubscribe()
  }
})

test('same-URL navigation pushes when state is passed and stays a no-op without state', async () => {
  urlAtom.init()
  urlAtom.go('/same')
  await wrap(sleep())

  const lengthAfterFirst = window.history.length
  const syncSpy = vi.spyOn(window.history, 'pushState')

  try {
    urlAtom.go('/same')
    await wrap(sleep())
    expect(window.history.length).toBe(lengthAfterFirst)
    expect(syncSpy).not.toHaveBeenCalled()

    urlAtom.go('/same', { state: { step: 2 } })
    await wrap(sleep())
    expect(window.history.length).toBe(lengthAfterFirst + 1)
    expect(window.history.state).toEqual({ step: 2 })
    expect(urlAtom.state()).toEqual({ step: 2 })

    const popstatePromise = new Promise<void>((resolve) => {
      window.addEventListener('popstate', () => resolve(), { once: true })
    })
    window.history.back()
    await wrap(popstatePromise)
    await wrap(sleep())

    expect(urlAtom().pathname).toBe('/same')
    expect(urlAtom.state()).toBeNull()

    urlAtom.go('/same', { replace: true, state: { replaced: true } })
    await wrap(sleep())
    expect(window.history.state).toEqual({ replaced: true })
    expect(urlAtom.state()).toEqual({ replaced: true })

    urlAtom.go('/same', { replace: true, state: null })
    await wrap(sleep())
    expect(window.history.state).toBeNull()
    expect(urlAtom.state()).toBeNull()
  } finally {
    syncSpy.mockRestore()
  }
})

test('route.go and route.go.relative forward UrlWrite options', async () => {
  urlAtom.init()
  const parentRoute = reatomRoute('items/:id', 'itemsRoute')
  const childRoute = parentRoute.reatomRoute('tab/:tab', 'itemTabRoute')

  parentRoute.go({ id: '42' }, { state: { from: 'list' } })
  await wrap(sleep())
  expect(window.location.pathname).toBe('/items/42')
  expect(window.history.state).toEqual({ from: 'list' })
  expect(urlAtom.state()).toEqual({ from: 'list' })

  childRoute.go.relative({ tab: 'details' }, { state: { from: 'parent' } })
  await wrap(sleep())
  expect(window.location.pathname).toBe('/items/42/tab/details')
  expect(window.history.state).toEqual({ from: 'parent' })
  expect(urlAtom.state()).toEqual({ from: 'parent' })

  childRoute.go.relative({ tab: 'logs' }, { replace: true })
  await wrap(sleep())
  expect(window.location.pathname).toBe('/items/42/tab/logs')
  expect(window.history.state).toEqual({ from: 'parent' })
  expect(urlAtom.state()).toEqual({ from: 'parent' })
})
