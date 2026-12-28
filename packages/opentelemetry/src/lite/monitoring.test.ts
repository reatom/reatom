// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import {
  type AnalyticsLite,
  type AnalyticsLiteOptions,
  analyticsLiteToOtlp,
  liteMonitoring,
  reatomAnalyticsLite,
} from './index.ts'

const callbacks = vi.hoisted(() => new Map<string, (metric: unknown) => void>())
vi.mock('web-vitals', () =>
  Object.fromEntries(
    ['CLS', 'FCP', 'LCP', 'INP', 'TTFB'].map((name) => [
      'on' + name,
      (fn: (metric: unknown) => void) => callbacks.set(name, fn),
    ]),
  ),
)
const observers: Observer[] = []
class Observer {
  type?: string
  disconnect = vi.fn()
  constructor(readonly callback: PerformanceObserverCallback) {}
  observe(options: PerformanceObserverInit) {
    this.type = options.type
    observers.push(this)
  }
  emit(...entries: object[]) {
    this.callback(
      {
        getEntries: () => entries.map((e) => ({ entryType: this.type, ...e })),
      } as PerformanceObserverEntryList,
      this as unknown as PerformanceObserver,
    )
  }
}
const clients: AnalyticsLite[] = []
const monitoring = liteMonitoring()
const post = vi.fn(async (_url: string, _init: RequestInit) => new Response())
function start(options: Partial<AnalyticsLiteOptions> = {}) {
  const client = reatomAnalyticsLite({
    endpoint: '/a?secret',
    consent: true,
    monitoring,
    ...options,
  })
  clients.push(client)
  return client
}
const logs = () =>
  post.mock.calls.flatMap(
    ([, init]) =>
      analyticsLiteToOtlp(String(init.body), 'test').resourceLogs[0]!
        .scopeLogs[0]!.logRecords,
  )
beforeEach(() => {
  vi.stubGlobal('PerformanceObserver', Observer)
  vi.stubGlobal('fetch', post)
  history.replaceState(null, '', '/home')
})
afterEach(() => {
  clients.splice(0).forEach((c) => c.dispose())
  observers.length = 0
  post.mockClear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  Reflect.deleteProperty(document, 'prerendering')
})

test('prerender defers collection and revoked or disposed clients never activate', async () => {
  const page = Object.assign(document, { prerendering: true })
  const push = history.pushState
  const a = start(),
    b = start(),
    c = start()
  a.setConsent(false)
  b.dispose()
  c.track('secret')
  c.pageView()
  await c.flush()
  expect(post).not.toHaveBeenCalled()
  expect(history.pushState).toBe(push)
  expect(observers).toHaveLength(0)
  page.prerendering = false
  document.dispatchEvent(new Event('prerenderingchange'))
  expect(observers).toHaveLength(2)
  await c.flush()
  expect(logs().map((l) => l.eventName)).toEqual(['app.page_view'])
})

test('filters resource timings by start, latency, HTTP status and all Lite endpoints without patching', async () => {
  const xhr = XMLHttpRequest.prototype.open
  const client = start()
  start({ endpoint: '/b', monitoring: undefined })
  expect(fetch).toBe(post)
  expect(XMLHttpRequest.prototype.open).toBe(xhr)
  const resource = observers.find((o) => o.type === 'resource')!
  const slow = {
    duration: 1000,
    initiatorType: 'fetch',
    name: new URL('/secret?q=secret', location.href).href,
    startTime: performance.now(),
  }
  resource.emit(
    slow,
    {
      ...slow,
      initiatorType: 'xmlhttprequest',
      responseStatus: 503,
      duration: 1,
    },
    { ...slow, duration: 999, responseStatus: 0 },
    { ...slow, duration: 1, responseStatus: 200 },
    { ...slow, startTime: -1 },
    { ...slow, duration: NaN },
    ...['/a', '/b'].map((path) => ({
      ...slow,
      name: new URL(path, location.href).href,
    })),
  )
  await client.flush()
  expect(logs().map((l) => l.eventName)).toEqual([
    'app.page_view',
    'browser.performance.resource',
    'browser.performance.resource',
  ])
  expect(JSON.stringify(logs())).not.toContain('secret')
  expect(
    logs()[2]!
      .attributes.slice(2)
      .map((a) => a.value),
  ).toEqual([
    { stringValue: 'xmlhttprequest' },
    { intValue: '1' },
    { intValue: '503' },
  ])
  client.setConsent(false)
  expect(resource.disconnect).toHaveBeenCalledOnce()
  client.setConsent(true)
  resource.emit({ ...slow, startTime: performance.now() })
  await client.flush()
  expect(logs()).toHaveLength(4)
})

test('shared profile isolates routes, error events and document metrics across consent lifetimes', async () => {
  const a = start({ mapPath: () => '/private' })
  const b = start({ mapPath: (p) => (p === '/skip' ? null : p) })
  a.setConsent(false)
  history.pushState(null, '', '/next')
  const vital = () =>
    callbacks.get('CLS')!({
      name: 'CLS',
      value: 0.123,
      rating: 'needs-improvement',
      entries: ['secret'],
    })
  vital()
  observers
    .findLast((o) => o.type === 'navigation')!
    .emit({
      type: 'navigate',
      duration: 75,
      responseStart: 5,
      domContentLoadedEventEnd: 30,
    })
  window.dispatchEvent(
    new ErrorEvent('error', { message: 'secret', error: new Error('secret') }),
  )
  window.dispatchEvent(
    Object.assign(new Event('unhandledrejection'), { reason: 'secret' }),
  )
  history.pushState(null, '', '/skip')
  vital()
  await Promise.all([a.flush(), b.flush()])
  expect(
    logs().map((l) => [l.eventName, l.attributes[1]!.value.stringValue]),
  ).toEqual([
    ['app.page_view', '/home'],
    ['app.page.engagement', '/home'],
    ['app.page_view', '/next'],
    ['measurement', '/home'],
    ['browser.performance.navigation', '/home'],
    ['exception', '/next'],
    ['exception', '/next'],
    ['app.page.engagement', '/next'],
  ])
  expect(logs()[3]!.attributes).toContainEqual({
    key: 'web_vital.value',
    value: { doubleValue: 0.123 },
  })
  expect(JSON.stringify(logs())).not.toMatch(/secret|private/)
  b.dispose()
  vital()
  await b.flush()
  expect(post).toHaveBeenCalledTimes(1)
})

test('hidden vitals share a batch after engagement', async () => {
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  const client = start()
  hidden.mockReturnValue(true)
  document.dispatchEvent(new Event('visibilitychange'))
  for (const [name, fn] of callbacks) fn({ name, value: 1, rating: 'good' })
  await client.flush()
  expect(post).toHaveBeenCalledTimes(2)
  expect(logs().filter((l) => l.eventName === 'measurement')).toHaveLength(5)
})
