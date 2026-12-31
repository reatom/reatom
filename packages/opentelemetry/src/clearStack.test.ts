// @vitest-environment jsdom
import {
  action,
  atom,
  clearStack,
  context,
  type Fn,
  reatomForm,
  STACK,
  wrap,
} from '@reatom/core'
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest'

import { reatomOpentelemetry as reatomBrowserTelemetry } from './browser/index.ts'
import { withBrowserActions } from './browser-actions/index.ts'
import { withBrowserErrors } from './browser-errors/index.ts'
import {
  aggregateRequests,
  withBrowserNetworkMonkeypatch,
} from './browser-network/index.ts'
import {
  withFormAnalytics,
  withJsxInteractions,
} from './jsx-interactions/index.ts'
import { reatomAnalyticsLite } from './lite/index.ts'
import { type OTLPInput, withOTLP } from './otlp/index.ts'
import { withReactiveSpanEvents } from './reactiveEvents.ts'
import { reatomOpentelemetry } from './reatomOpentelemetry.ts'
import { withUrlSanitization } from './urlPolicy.ts'
import { withWatchHealth } from './watchHealth.ts'

const frames = STACK.slice()
beforeEach(clearStack)
afterEach(() => {
  STACK.splice(0, STACK.length, ...frames)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function setup(options: Partial<OTLPInput> = {}) {
  const app = context.start()
  const bodies: string[] = []
  const otel = app.run(() =>
    reatomOpentelemetry({ name: 'shop', serviceName: 'shop' }).extend(
      withOTLP({
        endpoint: 'https://collector.invalid',
        batchInterval: 100_000,
        fetch: async (_, init) => {
          bodies.push(String(init!.body))
          return new Response('{}')
        },
        ...options,
      }),
    ),
  )
  onTestFinished(() => app.run(() => otel.dispose()))
  return { app, otel, bodies }
}

test.each([
  ['full', reatomOpentelemetry],
  ['browser', reatomBrowserTelemetry],
] as const)('a %s tracer can be created before the app starts', (_, create) => {
  const otel = create({ name: 'shop', serviceName: 'shop' })
  const app = context.start()
  onTestFinished(() => app.run(() => otel.dispose()))
  app.run(() =>
    otel.extend(withOTLP({ endpoint: 'https://collector.invalid' })),
  )
  expect(STACK).toHaveLength(0)
})

test('delivery reads the endpoint in the context that installed OTLP', async () => {
  STACK.push(...frames)
  const sent: string[] = []
  const { app, otel } = setup({
    fetch: async (url) => {
      sent.push(String(url))
      return new Response('{}')
    },
  })
  otel.otlp.set({ endpoint: 'https://default.example' })
  const buy = app.run(() => action(() => 1, 'buy'))
  app.run(buy)
  await app.run(otel.flush)
  app.run(() => otel.otlp.set({ endpoint: 'https://next.example' }))
  app.run(buy)
  await app.run(otel.flush)
  expect(sent).toEqual([
    'https://collector.invalid/v1/traces',
    'https://next.example/v1/traces',
  ])
})

test.each(['default', 'cleared'])(
  'browser error callbacks use the right root with the %s stack',
  async (stack) => {
    if (stack === 'default') STACK.push(...frames)
    const site = atom('default', 'site')
    const { app, otel, bodies } = setup()
    app.run(() => {
      site.set('app')
      otel.extend(
        withUrlSanitization({
          transform(url) {
            url.pathname = site()
            return url
          },
        }),
        withBrowserErrors({ fingerprint: () => 'error-' + site() }),
      )
    })
    window.dispatchEvent(
      new ErrorEvent('error', { message: 'https://shop.invalid/path?secret' }),
    )
    await app.run(() => otel.flush())
    const expected = stack === 'default' ? 'default' : 'app'
    expect(bodies.join()).toContain('error-' + expected)
    expect(bodies.join()).toContain('https://shop.invalid/' + expected)
    expect(bodies.join().includes('secret')).toBe(false)
  },
)

test('a native action and its request arrive without a frame', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', async () => new Response())
  const { app, otel, bodies } = setup()
  app.run(() =>
    otel.extend(withBrowserActions(), withBrowserNetworkMonkeypatch()),
  )
  const button = document.createElement('button')
  button.setAttribute('data-faro-user-action-name', 'save')
  document.body.append(button)
  onTestFinished(() => button.remove())
  button.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  await fetch('https://shop.invalid/items')
  await vi.advanceTimersByTimeAsync(150)
  await app.run(() => otel.flush())
  expect(bodies.join()).toContain('browser.user_action')
  expect(bodies.join()).toContain('http.request.method')
  expect(STACK).toHaveLength(0)
})

test('a request keeps its own root and parent when the tracer belongs to another root', async () => {
  vi.stubGlobal('fetch', async () => new Response())
  const site = atom('tracer', 'site')
  const seen: string[] = []
  const { app, otel, bodies } = setup({
    priority: () => seen.push(site()),
  })
  app.run(() => {
    otel.set((options) => ({ ...options, signals: { traces: false } }))
    otel.extend(withBrowserNetworkMonkeypatch())
  })
  await fetch('https://shop.invalid/disabled')
  expect(seen).toEqual([])
  const request = context.start()
  const parent = request.run(() => {
    site.set('request')
    return otel.startSpan({ name: 'parent' })!
  })
  await request.run(() =>
    otel.traceVar.run(parent.context, () =>
      fetch('https://shop.invalid/items'),
    ),
  )
  parent.cancel()
  await app.run(() => otel.flush())
  expect(seen).toEqual(['request'])
  expect(bodies.join()).toContain(`"parentSpanId":"${parent.context.spanId}"`)
})

test('freeze runs beforeUnload and exports the health report', async () => {
  const { app, otel, bodies } = setup()
  app.run(() => {
    otel.extend(withWatchHealth())
    action(() => 42, 'work')()
  })
  document.dispatchEvent(new Event('freeze'))
  await vi.waitFor(() => expect(bodies.join()).toContain('watch.health'))
  expect(bodies.join()).toContain('work')
  expect(app.run(() => otel.otlp.stats().attemptedBytes)).toBeGreaterThan(0)
})

test('pageshow resumes an offline queue', async () => {
  let online = false
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online)
  const { app, bodies } = setup({ maxBatchSize: 1 })
  app.run(() => action(() => 42, 'queued')())
  expect(bodies).toEqual([])
  online = true
  window.dispatchEvent(new Event('pageshow'))
  await vi.waitFor(() => expect(bodies.join()).toContain('queued'))
})

test('reactive events classify a rejected action in its context', async () => {
  const { app, otel, bodies } = setup()
  const fail = app.run(() => {
    const event = atom('denied', 'event')
    const traced = otel.extend(
      withReactiveSpanEvents({
        classifyError: () => ({ outcome: 'denied', event: event() }),
      }),
    )
    return action(async () => {
      await wrap(Promise.resolve())
      traced.spanEvent('started')
      throw Error('failure')
    }, 'save')
  })
  await expect(app.run(() => fail())).rejects.toThrow('failure')
  await app.run(() => otel.flush())
  expect(bodies.join()).toContain('started')
  expect(bodies.join()).toContain('"name":"denied"')
})

test('a JSX interaction follows a form through async submission', async () => {
  const { app, otel } = setup()
  const results: string[] = []
  await app.run(() => {
    const jsxEvent = action(
      (_name: string, event: Event, _node: Node, handler: Fn) => handler(event),
      'jsx._event',
    )
    const form = reatomForm({ field: '' }, { onSubmit: async () => 42 })
    const route = atom('checkout', 'route')
    const track = (name: string, attrs: Record<string, unknown>) =>
      results.push([route(), attrs['interaction.name'], name].join(':'))
    otel.extend(
      withJsxInteractions(jsxEvent),
      () => ({ analytics: { track } }),
      withFormAnalytics(form, 'shop'),
    )
    return jsxEvent('buy', new Event('submit'), document.body, () =>
      form.submit(),
    )
  })
  expect(results).toContain('checkout:buy:app.form_submit_start')
  expect(results).toContain('checkout:buy:app.form_outcome')
})

test('lite sends navigation and custom events on its timer and pagehide', async () => {
  vi.useFakeTimers()
  const post = vi.fn(async (_url: string, _init: RequestInit) => new Response())
  vi.stubGlobal('fetch', post)
  const app = context.start()
  const client = app.run(() =>
    reatomAnalyticsLite({ endpoint: '/a', consent: true }),
  )
  onTestFinished(() => app.run(() => client.dispose()))
  history.pushState(null, '', '/shop')
  await vi.advanceTimersByTimeAsync(2000)
  expect(post.mock.calls[0]?.[1].body).toContain('/shop')
  app.run(() => client.track('sale'))
  window.dispatchEvent(new Event('pagehide'))
  expect(post.mock.calls[1]?.[1].body).toContain('sale')
})

test.each(['response', 'timeout'])(
  'request groups finish on %s',
  async (trigger) => {
    vi.useFakeTimers()
    const response = Promise.withResolvers<Response>()
    vi.stubGlobal('fetch', () => response.promise)
    const { app, otel, bodies } = setup()
    const requests = app.run(() => {
      otel.extend(
        withBrowserNetworkMonkeypatch({
          aggregate: aggregateRequests({ timeoutMs: 100 }),
        }),
      )
      const url = 'https://shop.invalid/items'
      return Promise.all([fetch(url), fetch(url)])
    })
    if (trigger === 'timeout') {
      await vi.advanceTimersByTimeAsync(100)
      expect(app.run(() => otel.otlp.stats().queued)).toBe(1)
    }
    response.resolve(new Response())
    await requests
    expect(app.run(() => otel.otlp.stats().queued)).toBe(1)
    await app.run(() => otel.flush())
    expect(bodies.join()).toContain('http.request.count')
  },
)

test('priority can read an atom when a span finishes outside the stack', async () => {
  const score = atom(0, 'score')
  const { app, otel, bodies } = setup({
    priority: (record) =>
      record.type === 'span' && record.name === 'purchase' ? score() : 4,
    maxQueueSize: 1,
  })
  const span = app.run(() => {
    score.set(6)
    otel.startSpan({ name: 'ordinary' })!.finish()
    return otel.startSpan({ name: 'purchase' })!
  })
  span.finish()
  await app.run(() => otel.flush())
  expect(bodies.join()).toContain('"name":"purchase"')
  expect(app.run(() => otel.otlp.stats().droppedByReason.capacity)).toBe(1)
})
