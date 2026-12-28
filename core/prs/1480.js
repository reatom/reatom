import { compareD157 } from '../embedded.js'

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** A dialog that keeps its tab in the address. The address is a fake one. */
function settings({ atom, urlAtom, withSearchParams }, path) {
  urlAtom.sync.set(() => () => {}) // do not touch the address of this page
  urlAtom.set(new URL('https://example.invalid/'))
  const tab = atom('profile', 'tab').extend(
    withSearchParams('tab', { path, parse: (value = 'profile') => value }),
  )
  tab() // the user has opened the dialog before
  return tab
}

const check =
  ({ path, isOpen }) =>
  async (core) => {
    const { urlAtom } = core
    const tab = settings(core, path)
    const off = isOpen ? tab.subscribe() : () => {}
    urlAtom.go('/settings')
    await pause(10)
    tab.set('billing') // the button that opens the dialog
    await pause(10)
    const { search } = urlAtom()
    const value = tab()
    off()
    const ok = value === 'billing' && search === '?tab=billing'
    return {
      value: `tab “${value}”, address /settings${search}`,
      ok,
      text: ok ? 'right' : 'the write is lost',
    }
  }

/** A filter and “back to page 1” in one tick. A component shows the filter. */
async function checkTwoParams({ atom, searchParamsAtom, urlAtom, withSearchParams }) {
  urlAtom.sync.set(() => () => {}) // do not touch the address of this page
  urlAtom.set(new URL('https://example.invalid/?q=cats&page=3'))
  const filter = atom('', 'filter').extend(withSearchParams('q', (value = '') => value))
  const off = filter.subscribe(() => {})
  await pause(10)
  filter.set('dogs')
  searchParamsAtom.set('page', '1')
  await pause(10)
  const { search } = urlAtom()
  const value = filter()
  off()
  const ok = value === 'dogs' && search === '?q=dogs&page=1'
  return {
    value: `filter “${value}”, address /${search}`,
    ok,
    text: ok ? 'right' : 'the address keeps the old filter',
  }
}

// A closed filter was last read before the user went to page 2.
async function checkRollback({
  action, atom, notify, urlAtom, withAsync, withRollback, withSearchParams, withTransaction, wrap,
}) {
  urlAtom.sync.set(() => () => {})
  urlAtom.set(new URL('https://example.invalid/catalog?q=old'))
  notify()
  const filter = atom([''], 'filter').extend(
    withSearchParams('q', { parse: (s) => s.split(','), serialize: (items) => items.join(',') }),
    withRollback(),
  )
  filter()
  notify()
  urlAtom.go('/catalog?q=old&page=2')
  notify()
  // Reading the filter here would change the case.
  const refused = new Error('Server rejected the save')
  const save = action(async () => {
    filter.set(['coats'])
    await wrap(Promise.resolve())
    throw refused
  }, 'save').extend(withAsync(), withTransaction())
  const error = await wrap(save().catch((error) => error))
  if (error !== refused) throw error ?? new Error('Expected the save to fail')
  notify()
  const filterValue = filter().join(',')
  const { pathname, search, searchParams } = urlAtom()
  return {
    value: `Filter “${filterValue}” · ${pathname}${search}`,
    ok: filterValue === 'old' && searchParams.get('q') === 'old' && searchParams.get('page') === '2',
    text: 'Both should return to old on page 2',
  }
}

export default {
  title: 'A button opens a dialog on a tab, and the write is lost',
  summary:
    'Press “Go to /settings” and “Open the dialog on billing”. The dialog is closed at that moment, so no component reads the tab. “Before” does not write the tab to the address, so a reload or a shared link loses it. Also check what happens when the server rejects a filter change. This PR leaves the rejected value in the URL and the filter.',
  artifact: 'https://github.com/reatom/reatom/pull/1480/artifacts/1',
  builds: compareD157(
    'fix/search-params-unread-write',
    '3ba187af5825b87743bada4376d9d1da1a4b4513',
    'c9716870cd4bd67ca00cac533b7845e180e142d3abdf1ec6e99fe376abe6040b',
  ),
  demoHeight: '10rem',
  demoOrder: ['Go to /settings', 'Open the dialog on billing'],
  demo(core, _, root) {
    const { context, urlAtom } = core
    const frame = context.start()
    const tab = frame.run(() => settings(core))
    const address = document.createElement('div')
    const dialog = Object.assign(document.createElement('div'), { className: 'card' })
    root.replaceChildren(address, dialog)
    let off
    const show = () =>
      frame.run(() => {
        const { pathname, search } = urlAtom()
        // Do not read the tab while the dialog is closed: this is the case.
        const value = off && tab()
        const isLost = off && search !== `?tab=${value}`
        address.className = isLost ? 'banner failed' : 'banner'
        address.textContent = `Address: ${pathname}${search}`
        dialog.textContent = off ? `Dialog. The atom says: ${value}` : 'The dialog is closed'
      })
    show()
    return {
      steps: {
        'Go to /settings': () => {
          off?.()
          off = undefined
          frame.run(() => urlAtom.go('/settings'))
          setTimeout(show, 20)
        },
        'Open the dialog on billing': async () => {
          if (off) return
          frame.run(() => tab.set('billing'))
          await pause(20)
          off = frame.run(() => tab.subscribe(() => {}))
          setTimeout(show, 20)
        },
      },
      stop: () => off?.(),
    }
  },
  scenarios: [
    { name: 'The server rejects “coats”. Roll back the closed catalog filter and URL.', check: checkRollback },
    { name: 'The dialog is closed', check: check({}) },
    {
      name: 'The dialog is closed, and the param belongs to /settings',
      check: check({ path: '/settings' }),
    },
    { name: 'The dialog is open', check: check({ isOpen: true }) },
    { name: 'A new filter and “back to page 1” in one tick', check: checkTwoParams },
  ],
  notes: ['The address in each side is a fake one. The address of this page does not change.'],
}
