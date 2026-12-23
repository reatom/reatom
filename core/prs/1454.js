import { v1001 } from '../builds.js'

/** The setup guides call `clearStack()`. Here it is undone, so the other rows are not affected. */
async function withoutDefaultContext({ STACK, clearStack, context }, run) {
  const frames = STACK.slice()
  clearStack()
  try {
    return await context.start(run)
  } finally {
    STACK.splice(0, STACK.length, ...frames)
  }
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const settle = (promise) =>
  Promise.race([
    Promise.resolve(promise).then(
      (value) => `${value}`,
      (error) => `error: ${error.message}`,
    ),
    pause(300).then(() => 'never settles'),
  ])

const scenarios = [
  {
    name: 'After clearStack(), the map of take reads an atom',
    async check({ STACK, atom, clearStack, computed, context, sleep, take, wrap }) {
      const frames = STACK.slice()
      clearStack()
      try {
        const value = await context.start(() => {
          const quantity = atom(3, 'quantity')
          const price = computed(async () => {
            await wrap(sleep(10))
            return 10
          }, 'price')
          return settle(take(price, (value) => value * quantity()))
        })
        return { value, ok: value === '30', text: 'expected: 30' }
      } finally {
        STACK.splice(0, STACK.length, ...frames)
      }
    },
  },
  {
    name: 'The action is aborted before the price arrives',
    async check({ action, atom, computed, take, withAbort, wrap }) {
      const request = Promise.withResolvers()
      const price = computed(() => request.promise, 'price')
      const total = atom(0, 'total')
      const load = action(async () => {
        await wrap(take(price, (value) => total.set(value)))
      }, 'load').extend(withAbort())
      load().catch(() => {})
      await pause(10)
      load.abort()
      request.resolve(10)
      await pause(10)
      const value = `total is ${total()}`
      return { value, ok: total() === 0, text: 'expected: total is 0' }
    },
  },
  {
    name: 'Not changed: the first request fails, a retry succeeds',
    async check({ atom, take }) {
      const price = atom(Promise.reject(new Error('offline')), 'price')
      const result = take(price, (value) => value * 3)
      await pause(10)
      price.set(Promise.resolve(10))
      const value = await settle(result)
      return { value, ok: value === '30', text: 'expected: 30' }
    },
  },
  {
    name: 'Not changed: context.reset() before the price arrives',
    async check({ atom, context, notify, take }) {
      const request = Promise.withResolvers()
      const price = atom(request.promise, 'price')
      const result = take(price, (value) => value * 3)
      notify()
      context.reset()
      request.resolve(10)
      const value = await settle(result)
      return { value, ok: value === '30', text: 'expected: 30' }
    },
  },
]

export default {
  title: 'take loses the context in its map function',
  summary:
    'A cart waits for a price with take(price, map), and the map multiplies it by the quantity. The app calls clearStack(), as the React setup guide shows. Press “Load the price”: “Before” waits forever.',
  artifact: 'https://github.com/reatom/reatom/pull/1454/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 't3/unwrapped-awaits-that-lose-the-context',
      commit: '00125239e5ce4fa2a62718323067fd90f3ce2e7c',
      packages: {
        '@reatom/core': '08444736a23c55ed76daec6ac33523daffbbfc1cb71a199383f5236904f66df0',
      },
    },
  ],
  demoHeight: '10rem',
  demoOrder: ['Load the price'],
  demo(core, _, root) {
    const { atom, computed, sleep, take, wrap } = core
    const state = document.createElement('div')
    const cart = Object.assign(document.createElement('div'), { className: 'card' })
    root.replaceChildren(state, cart)
    const show = (text, busy) => {
      state.className = busy ? 'banner busy' : 'banner'
      state.textContent = text
    }
    show('Nothing is loading', false)
    cart.textContent = '3 items. Total: unknown'
    return {
      steps: {
        'Load the price': async () => {
          show('Loading the price…', true)
          cart.textContent = '3 items. Total: unknown'
          const total = await withoutDefaultContext(core, () => {
            const quantity = atom(3, 'quantity')
            const price = computed(async () => {
              await wrap(sleep(300))
              return 10
            }, 'price')
            return Promise.race([
              take(price, (value) => value * quantity()),
              // The request ends after 300 ms. Stop here, so a new press can start again.
              pause(700),
            ])
          })
          if (total === undefined) return
          show('Ready', false)
          cart.textContent = `3 items × 10. Total: ${total}`
        },
      },
      stop() {},
    }
  },
  scenarios,
  notes: [
    'The pull request also fixes @reatom/opentelemetry and @reatom/admin. They have no published builds, so they are not on this page.',
  ],
}
