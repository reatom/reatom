import { element } from '../demo.js'
import { oneAtATime, telemetryBuilds } from '../telemetry.js'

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
    name: 'After clearStack(), the map function in take reads an atom',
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
    name: 'The first request fails and a retry succeeds',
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
    name: 'The app calls context.reset() before the price arrives',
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

const events = {
  error: 'Window error',
  request: 'Plain fetch of /items',
  click: 'Click Save cart',
}

function attribute(record, key) {
  return record.attributes.find((entry) => entry.key === key)?.value.stringValue
}

// Read the exported OTLP bodies. An entry in the tracer's local history does
// not prove that the collector received it.
function describe(record) {
  if (record.eventName === 'exception' && attribute(record, 'exception.source') === 'window.error')
    return ['error', 'exception · window.error']
  if (attribute(record, 'http.request.method') === 'GET' && attribute(record, 'url.full')?.endsWith('/items'))
    return ['request', 'GET /items']
  if (record.eventName === 'browser.user_action' && attribute(record, 'action.name') === 'Save cart')
    return ['click', 'browser.user_action · Save cart']
  return []
}

async function collect({ STACK, clearStack, context }, libs, kinds) {
  const { reatomOpentelemetry, withOTLP, withBrowserErrors, withBrowserNetworkMonkeypatch, withBrowserActions } = libs
  const frames = STACK.slice()
  const originalFetch = window.fetch
  const records = []
  const button = element('button', { hidden: true, textContent: 'Save cart' })
  button.dataset.action = 'Save cart'
  button.onclick = () => { button.textContent = 'Saved' }
  document.body.append(button)
  clearStack()
  let app, tracer
  try {
    // The real network instrumentation wraps a local response. The exporter
    // has its own transport, which never calls the browser's network stack.
    window.fetch = async () => Response.json([{ quantity: 3 }])
    app = context.start()
    app.run(() => {
      tracer = reatomOpentelemetry({ name: 'cart', serviceName: 'shop' })
      tracer.extend(
        withOTLP({
          endpoint: 'https://collector.invalid',
          batchInterval: 100000,
          useBeacon: false,
          async fetch(_, init) {
            const body = JSON.parse(init.body)
            for (const resource of body.resourceLogs ?? [])
              for (const scope of resource.scopeLogs) records.push(...scope.logRecords)
            for (const resource of body.resourceSpans ?? [])
              for (const scope of resource.scopeSpans) records.push(...scope.spans)
            return Response.json({})
          },
        }),
        withBrowserErrors(),
        withBrowserNetworkMonkeypatch(),
        withBrowserActions({ attribute: 'data-action', frustration: false }),
      )
    })
    if (kinds.includes('error')) window.dispatchEvent(new ErrorEvent('error', { message: 'Cart unavailable' }))
    if (kinds.includes('request')) await fetch('https://shop.invalid/items')
    if (kinds.includes('click')) {
      button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      button.click()
      // The action observer waits for 100 ms of inactivity after the DOM change.
      await pause(160)
    }
    await app.run(() => tracer.flush())
    return records
  } finally {
    try {
      if (tracer) app.run(() => tracer.dispose())
    } finally {
      button.remove()
      window.fetch = originalFetch
      STACK.splice(0, STACK.length, ...frames)
    }
  }
}

const delivery = Object.entries(events).map(([kind, name]) => ({
  name,
  async check(core, libs) {
    const records = await collect(core, libs, [kind])
    const match = records.map(describe).find(([key]) => key === kind)
    return { value: match ? 'Received' : 'Missing', ok: !!match }
  },
}))

export default {
  title: 'Does the cart keep its context after clearStack()?',
  summary: 'Load the price for three items. Then run the browser events. The collector stays in this page. No request leaves the browser.',
  artifact: 'https://github.com/reatom/reatom/pull/1454/artifacts/1',
  builds: telemetryBuilds(
    't3/unwrapped-awaits-that-lose-the-context', '4f4ac5b7845f50d334241c8ae7f6099f74f10f91',
    '84cb1073e6f27534208b423643fd074b43e476f0a5eff6988befa87f67a671e0',
    '5cf3b6fb038a269740cc04168ff82d39b07899b132de014eb209aa9e16ebaf98',
  ),
  libs: ['@reatom/opentelemetry'],
  demoHeight: '21rem',
  demoOrder: ['Load the price', 'Run browser events'],
  demo(core, libs, root) {
    const { atom, computed, sleep, take, wrap } = core
    const state = document.createElement('div')
    const cart = Object.assign(document.createElement('div'), { className: 'card' })
    const count = element('strong', {}, 'Local collector')
    const list = element('div', {}, 'Run the browser events to see the records.')
    const raw = element('pre', { style: 'font-size: 0.8rem; max-height: 10rem' })
    const details = element('details', { hidden: true }, element('summary', {}, 'View records'), raw)
    root.replaceChildren(state, cart, element('div', { className: 'card' }, count, list, details))
    const show = (text, busy) => {
      state.className = busy ? 'banner busy' : 'banner'
      state.textContent = text
    }
    show('Nothing is loading', false)
    cart.textContent = '3 items. Total: unknown'
    return {
      steps: {
        'Load the price': () => oneAtATime(async () => {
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
          if (total === undefined) {
            state.className = 'banner failed'
            state.textContent = 'Still waiting for the total'
            return
          }
          show('Ready', false)
          cart.textContent = `3 items × 10. Total: ${total}`
        }),
        'Run browser events': () => oneAtATime(async () => {
          count.textContent = 'Collecting…'
          const records = await collect(core, libs, Object.keys(events))
          count.textContent = 'Local collector · ' + records.length + ' records'
          list.replaceChildren(...records.map((record) =>
            element('div', {}, describe(record)[1] ?? record.eventName ?? record.name),
          ))
          if (!records.length) list.textContent = 'No events arrived.'
          details.hidden = !records.length
          details.open = false
          raw.textContent = JSON.stringify(records, null, 2)
        }),
      },
      stop() {},
    }
  },
  scenarios: [...scenarios, ...delivery].map(({ name, check }) => ({
    name,
    check: (core, libs) => oneAtATime(() => check(core, libs)),
  })),
  notes: [
    'The cart waits up to 700 ms for the total. The price arrives after 300 ms. The map function in take reads the quantity.',
    'The demo simulates a window error, a fetch with a local response and a click on Save cart. The collector shows only records that the exporter sends. The table tests each event separately.',
  ],
}
