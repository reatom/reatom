import { v1001 } from '../builds.js'

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Two tabs with one fake storage. The storage event reaches the other tab a moment later. */
function shop({ atom, reatomPersistWebStorage }) {
  const data = new Map()
  const views = []
  const openTab = (name) => {
    const view = {
      getItem: (key) => data.get(key) ?? null,
      removeItem: (key) => void data.delete(key),
      setItem(key, newValue) {
        data.set(key, newValue)
        for (const other of views)
          if (other !== view)
            setTimeout(() =>
              dispatchEvent(Object.assign(new Event('storage'), { key, newValue, storageArea: other })),
            )
      },
    }
    views.push(view)
    const cart = atom([], `cart of tab ${name}`).extend(
      reatomPersistWebStorage(`tab ${name}`, view)('cart'),
    )
    return { cart, add: (item) => cart.set((items) => [...items, item]) }
  }
  return {
    a: openTab('A'),
    b: openTab('B'),
    saved: () => (data.has('cart') ? JSON.parse(data.get('cart')).data : []),
  }
}

const check = (isShown) => async (core) => {
  const { a, b, saved } = shop(core)
  const offs = [b.cart.subscribe(), isShown ? a.cart.subscribe() : () => {}]
  a.add('milk')
  await pause(20)
  b.add('bread')
  await pause(20)
  a.add('eggs')
  await pause(20)
  offs.forEach((off) => off())
  const value = saved().join(', ')
  const ok = value === 'milk, bread, eggs'
  return { value, ok, text: ok ? 'right' : 'the bread of tab B is lost' }
}

export default {
  title: 'One tab deletes what another tab saved',
  summary:
    'A shop is open in two tabs with one storage. Press the three buttons from left to right. Tab A is a product page: it has “Add” buttons, but it does not show the cart. Its last click deletes the bread that tab B saved.',
  artifact: 'https://github.com/reatom/reatom/pull/1483/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/persist-stale-tab',
      commit: '2f27f4044bb48a2fd13fa89f70d79bd9df7e3427',
      packages: {
        '@reatom/core': '9b3baf8056dc7804924d7840ffda1731433f139025691439e6cd4bbbdb582c79',
      },
    },
  ],
  demoHeight: '17rem',
  demoOrder: ['Tab A: add milk', 'Tab B: add bread', 'Tab A: add eggs'],
  demo(core, _, root) {
    const element = (tag, props, ...children) => {
      const node = Object.assign(document.createElement(tag), props)
      node.append(...children)
      return node
    }
    const { a, b, saved } = shop(core)
    const added = []
    const storage = element('div', {})
    const cart = element('div', {})
    const show = () => {
      const items = saved()
      const lost = added.filter((item) => !items.includes(item))
      storage.className = lost.length ? 'banner failed' : 'banner'
      storage.textContent = `Saved: ${items.join(', ') || 'nothing'}${lost.length ? `. Lost: ${lost.join(', ')}` : ''}`
    }
    const add = (tab, item) => {
      added.push(item)
      ;(tab === 'A' ? a : b).add(item)
      setTimeout(show, 20)
    }
    const button = (tab, item) =>
      element('button', { textContent: `Add ${item}`, onclick: () => add(tab, item) })
    root.replaceChildren(
      storage,
      element(
        'div',
        { style: 'display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem' },
        element('div', { className: 'card' }, element('strong', {}, 'Tab A: products'), element('p', {}, 'This page does not show the cart.'), button('A', 'milk'), ' ', button('A', 'eggs')),
        element('div', { className: 'card' }, element('strong', {}, 'Tab B: cart'), element('p', {}, cart), button('B', 'bread')),
      ),
    )
    // Only tab B shows the cart. Tab A has no subscriber: this is the case.
    const off = b.cart.subscribe((items) => {
      cart.textContent = items.join(', ') || 'The cart is empty.'
    })
    show()
    return {
      steps: {
        'Tab A: add milk': () => add('A', 'milk'),
        'Tab B: add bread': () => add('B', 'bread'),
        'Tab A: add eggs': () => add('A', 'eggs'),
      },
      stop: off,
    }
  },
  scenarios: [
    { name: 'Tab A does not show the cart', check: check(false) },
    { name: 'Tab A shows the cart', check: check(true) },
  ],
  notes: [
    'The two tabs and their storage are fake ones inside of each side. The page does not use the real storage of your browser.',
  ],
}
