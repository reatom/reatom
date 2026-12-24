import { v1001 } from '../builds.js'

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

export default {
  title: 'A button opens a dialog on a tab, and the write is lost',
  summary:
    'Press “Go to /settings” and “Open the dialog on billing”. The dialog is closed at that moment, so no component reads the tab. “Before” does not write the tab to the address, so a reload or a shared link loses it.',
  artifact: 'https://github.com/reatom/reatom/pull/1480/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/search-params-unread-write',
      commit: '3ba187af5825b87743bada4376d9d1da1a4b4513',
      packages: {
        '@reatom/core': 'c9716870cd4bd67ca00cac533b7845e180e142d3abdf1ec6e99fe376abe6040b',
      },
    },
  ],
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
