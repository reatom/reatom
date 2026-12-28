import { compareD157 } from '../embedded.js'
import { element } from '../demo.js'
import { oneAtATime } from '../telemetry.js'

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

async function collect({ STACK, clearStack, context }, libs, kinds, outside = false) {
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
    const create = () => reatomOpentelemetry({ name: 'cart', serviceName: 'shop' })
    if (outside) tracer = create()
    app = context.start()
    app.run(() => {
      tracer ??= create()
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
    if (kinds.includes('span')) {
      const span = app.run(() => tracer.startSpan({ name: 'purchase' }))
      await Promise.resolve()
      span.finish()
    }
    if (kinds.includes('error')) window.dispatchEvent(new ErrorEvent('error', { message: 'Cart unavailable' }))
    if (kinds.includes('request')) await fetch('https://shop.invalid/items')
    if (kinds.includes('click')) {
      // Deliver the inactivity timer after the DOM observer, without a clock race.
      const { setTimeout, clearTimeout } = window
      const pending = new Map()
      try {
        window.setTimeout = (fn, delay, ...args) => {
          if (delay !== 100) return setTimeout(fn, delay, ...args)
          const id = Symbol()
          pending.set(id, () => fn(...args))
          return id
        }
        window.clearTimeout = (id) => { if (!pending.delete(id)) clearTimeout(id) }
        button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
        button.click()
        await Promise.resolve()
        for (const fn of [...pending.values()]) fn()
      } finally {
        Object.assign(window, { setTimeout, clearTimeout })
      }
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

async function endpoint({ context }, { reatomOpentelemetry, withOTLP }) {
  const app = context.start()
  const urls = []
  const tracer = app.run(() => reatomOpentelemetry({ name: 'shop' }).extend(
    withOTLP({
      endpoint: 'https://app.invalid', useBeacon: false,
      async fetch(url) { urls.push(String(url)); return Response.json({}) },
    }),
  ))
  try {
    tracer.otlp.set({ endpoint: 'https://other.invalid' })
    tracer.startSpan({ name: 'purchase' }).finish()
    await tracer.flush()
    const own = urls[0]?.startsWith('https://app.invalid/')
    return { value: own ? 'App endpoint' : urls.length ? 'Other endpoint' : 'Missing', ok: !!own }
  } finally {
    app.run(() => tracer.dispose())
  }
}

export default {
  title: 'Does the collector receive the cart events?',
  summary: 'Run the browser events after clearStack(). The collector and the shop run in this page. No request leaves it.',
  evidenceLabel: 'the original telemetry report on #1454',
  artifact: 'https://github.com/reatom/reatom/pull/1454/artifacts/1',
  builds: compareD157(
    'fix/otel-clear-stack',
    'b2d27e600142f13a072ac5240e5ea19510349ab1',
    'c144e1f65180e7d9b054238dfbd546c248c11642ad67f6cd95e2e525773cd5e7',
    {
      'opentelemetry': [
        '6eaebd920a3853cce31f92e5711cf1ad65de96c8112bab9cc7d7de2296d4eb54',
        '5cf3b6fb038a269740cc04168ff82d39b07899b132de014eb209aa9e16ebaf98',
      ],
    },
  ),
  libs: ['@reatom/opentelemetry'],
  demoHeight: '15rem',
  demoOrder: ['Run browser events'],
  demo(core, libs, root) {
    const count = element('strong', {}, 'Local collector')
    const list = element('div', {}, 'Run the browser events to see the records.')
    const raw = element('pre', { style: 'font-size: 0.8rem; max-height: 10rem' })
    const details = element('details', { hidden: true }, element('summary', {}, 'View records'), raw)
    root.replaceChildren(element('div', { className: 'card' }, count, list, details))
    return {
      steps: {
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
  scenarios: [
    ...delivery,
    {
      name: 'Finish a purchase span after an await',
      async check(core, libs) {
        const records = await collect(core, libs, ['span'])
        const ok = records.some((item) => item.name === 'purchase')
        return { value: ok ? 'Received' : 'Missing', ok }
      },
    },
    { name: 'Change the endpoint outside the app', check: endpoint },
    {
      name: 'Create the tracer outside any context',
      group: { area: 'Known limit of #1510', expanded: true },
      async check(core, libs) {
        const records = await collect(core, libs, ['error'], true)
        const ok = records.some((item) => describe(item)[0] === 'error')
        return { value: ok ? 'Received' : 'Missing', ok }
      },
    },
  ].map(({ check, ...row }) => ({
    ...row, check: (core, libs) => oneAtATime(() => check(core, libs)),
  })),
  notes: [
    'The table checks the exported records. For the click, the demo runs the inactivity callback after the DOM change.',
    'Create the tracer and install the exporter together in the app context. A tracer created outside any context still loses events.',
  ],
}
