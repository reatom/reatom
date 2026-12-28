import { compareD157 } from '../embedded.js'

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Two tabs with one fake storage. The storage event reaches the other tab a moment later. */
function shop({ atom, reatomPersistWebStorage }, optionsOfA) {
  const data = new Map()
  const views = []
  const openTab = (name, options) => {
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
      reatomPersistWebStorage(`tab ${name}`, view)({ key: 'cart', ...options }),
    )
    return { cart, add: (item) => cart.set((items) => [...items, item]) }
  }
  return {
    a: openTab('A', optionsOfA),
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

/** Tab B has a newer version of the app. It saves the cart in a format that tab A cannot read. */
async function checkNewerFormat(core) {
  const { a, b, saved } = shop(core, {
    fromSnapshot(cart) {
      if (!Array.isArray(cart)) throw new Error('unknown format of the cart')
      return cart
    },
  })
  // The new version writes a warning about this record.
  const { warn, log } = console
  console.warn = console.log = () => {}
  a.add('milk')
  await pause(20)
  b.cart.set({ version: 2, items: ['milk', 'bread'] })
  await pause(20)
  let shown
  try {
    a.add('eggs')
    shown = a.cart().join(', ')
  } catch (error) {
    shown = `error: ${error.message}`
  }
  await pause(20)
  Object.assign(console, { warn, log })
  const record = saved()
  const isKept = !Array.isArray(record)
  const ok = isKept && shown === 'milk, eggs'
  return {
    value: `saved: ${isKept ? `version 2, ${record.items.join(', ')}` : record.join(', ')}. Tab A: ${shown}`,
    ok,
    text: ok ? 'right' : 'tab A replaced the newer data',
  }
}

// Advance time only inside this side. No browser storage or real wait is needed.
const legacy = (raw) => async ({ atom, reatomPersistWebStorage }) => {
  const now = Date.now
  let time = now(), text = null
  const storage = {
    getItem: () => text,
    setItem: (_, value) => { text = value },
    removeItem: () => { text = null },
  }
  const warn = console.warn
  const warnings = []
  try {
    Date.now = () => time
    console.warn = (...args) => warnings.push(args.join(' '))
    const cart = atom([]).extend(reatomPersistWebStorage('legacy', storage)({
      key: 'cart', version: 1, time: 60000,
      fromSnapshot(items) {
        if (!Array.isArray(items)) throw Error('Unknown cart format')
        return items
      },
    }))
    const add = async (item) => {
      cart.set((items) => [...items, item])
      await pause(0)
    }
    await add('milk')
    time += 10
    await add('bread')
    time += 61000
    text = JSON.stringify(raw)
    await pause(0)
    time += 10
    await add('eggs')
    const saved = JSON.parse(text)?.data?.join(', ')
    return {
      value: saved || 'No cart saved',
      ok: saved === 'milk, bread, eggs' && warnings.length === 0,
      text: warnings.length ? warnings[0] : 'Expected all three items without a warning',
    }
  } finally {
    Date.now = now
    console.warn = warn
  }
}

export default {
  title: 'One tab deletes what another tab saved',
  summary:
    'A shop is open in two tabs with one storage. Press the three buttons from left to right. Tab A is a product page: it has “Add” buttons, but it does not show the cart. On the base, its last click deletes the bread that tab B saved.',
  artifact: 'https://github.com/reatom/reatom/pull/1483/artifacts/1',
  builds: compareD157(
    'fix/persist-stale-tab',
    '8d1fb8d8abd5f6909dca3f6b20fb1e06f62445aa',
    'a12f7b850b4436e1d2111eb8b2f7548c77b289b9e15edb1d07da9cb62a9d2d91',
  ),
  demoHeight: '24rem',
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
    { name: 'After expiry, an older app writes a JSON string. Add eggs.', check: legacy('milk'),
      combinedReason: 'The old storage value prevents the cart from keeping all three items.' },
    { name: 'After expiry, an older app writes a JSON number. Add eggs.', check: legacy(42),
      combinedReason: 'The old storage value prevents the cart from keeping all three items.' },
    { name: 'Tab A does not show the cart', check: check(false) },
    { name: 'Tab A shows the cart', check: check(true) },
    { name: 'Tab B has a newer app and saves a format that tab A cannot read. Tab A adds eggs', check: checkNewerFormat },
  ],
  notes: [
    'After a newer, unreadable cart record, the changes of tab A stay only in this tab, and a reload loses them.',
    'The two tabs and their storage are fake ones inside of each side. The page does not use the real storage of your browser.',
  ],
}
