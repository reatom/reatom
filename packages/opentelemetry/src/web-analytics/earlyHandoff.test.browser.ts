import { context } from '@reatom/core'
import { afterEach, expect, test, vi } from 'vitest'
import {
  installEarlyWebAnalytics,
  readEarlyWebAnalytics,
  reatomOpentelemetry,
  withWebAnalytics,
  type WebAnalyticsOptions,
} from '../index.ts'

const key = Symbol.for('reatom.early.v1')
const host = window as Window & { [key]?: () => unknown[][] }
const startUrl = location.href
const state = history.state
const swap = (path: string) => {
  history.replaceState(null, '', path)
  document.dispatchEvent(new Event('swap'))
}
const begin = () => {
  swap('/first?utm_source=ref&private=secret#secret')
  return installEarlyWebAnalytics({ consent: true, navigationEvent: 'swap' })
}
const reject = () => window.dispatchEvent(new Event('unhandledrejection'))
const start = (options: WebAnalyticsOptions = {}) => {
  const otel = reatomOpentelemetry({
    name: 'early',
    serviceName: 'early',
    skipGlobalExtension: true,
    keepRecords: true,
  }).extend(
    withWebAnalytics({
      consent: true,
      navigation: 'manual',
      early: readEarlyWebAnalytics(),
      persistVisitor: false,
      persistSession: false,
      ...options,
    }),
  )
  const logs = () => otel.records().filter((r) => r.type === 'log')
  const paths = () =>
    logs()
      .filter((r) => r.eventName === 'app.page_view')
      .map((r) => r.attributes['page.path'])
  return { otel, logs, paths }
}

afterEach(() => {
  vi.restoreAllMocks()
  host[key]?.()
  delete host[key]
  history.replaceState(state, '', startUrl)
})

test('replays a return navigation once with original times, paths and one session', () => {
  begin()
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([
    { name: location.href } as PerformanceNavigationTiming,
  ])
  window.dispatchEvent(
    new ErrorEvent('error', { message: 'secret', lineno: 12, colno: 34 }),
  )
  swap('/second')
  reject()
  const img = document.createElement('img')
  document.body.append(img)
  for (let i = 0; i < 10; i++) img.dispatchEvent(new Event('error'))
  img.remove()
  swap('/first')
  const latest = Math.round(performance.timeOrigin + performance.now()) + 1
  context.start(() => {
    const { otel, logs, paths } = start({ captureErrorDetails: true })
    try {
      expect(paths()).toEqual(['/first', '/second', '/first'])
      const early = logs().filter((r) => r.attributes['app.early'])
      expect(early.map((r) => r.eventName)).toEqual([
        'app.page_view',
        'exception',
        'app.page_view',
        'exception',
        'browser.resource_error',
        'app.page_view',
      ])
      expect(early.every((r) => r.timeMs <= latest)).toBe(true)
      expect(early.map((r) => r.timeMs)).toEqual(
        early.map((r) => r.timeMs).sort((a, b) => a - b),
      )
      expect(
        early.every(
          (r) => r.attributes['session.id'] === otel.analytics.session().id,
        ),
      ).toBe(true)
      const ids = early.map((record) => record.attributes['view.id'])
      expect(new Set(ids).size).toBe(3)
      expect(ids).toEqual([
        ids[0],
        ids[0],
        ids[2],
        ids[2],
        ids[2],
        otel.analytics.page().id,
      ])
      expect(early[0]?.attributes['app.utm.source']).toBe('ref')
      expect(otel.analytics.attribution().source).toBe('ref')
      expect(early[1]?.attributes).toMatchObject({
        'exception.source': 'window.error',
        'code.line.number': 12,
        'code.column.number': 34,
        'page.path': '/first',
      })
      expect(early[3]?.attributes).toMatchObject({
        'exception.source': 'unhandledrejection',
        'page.path': '/second',
      })
      expect(early[4]?.attributes).toMatchObject({
        'resource.tag': 'IMG',
        'error.count': 10,
        'page.path': '/second',
      })
      expect(JSON.stringify(early)).not.toContain('secret')
      expect(host[key]?.()).toEqual([])
      swap('/live')
      otel.analytics.pageView()
      expect(paths()).toEqual(['/first', '/second', '/first', '/live'])
      expect(logs().at(-1)?.attributes['app.early']).toBeUndefined()
    } finally {
      otel.dispose()
    }
  })
})

test('filters views with their failures and survives a throwing predicate', () => {
  begin()
  reject()
  swap('/private')
  reject()
  context.start(() => {
    const { otel, logs, paths } = start({
      early: readEarlyWebAnalytics({
        filter(kind, path) {
          if (kind === 'rejection' && path === '/first')
            throw Error('failed filter')
          return path !== '/private'
        },
      }),
    })
    try {
      expect(paths()).toEqual(['/first'])
      expect(logs().filter((r) => r.eventName === 'exception')).toHaveLength(0)
      expect(otel.analytics.page().path).toBe('/private')
      swap('/next')
      otel.analytics.pageView()
      expect(paths()).toEqual(['/first', '/next'])
    } finally {
      otel.dispose()
    }
  })
})

test('preserves current campaign without exporting query or fragment', () => {
  begin()
  context.start(() => {
    const { otel, logs } = start({ captureQuery: true })
    try {
      const view = logs().find((r) => r.eventName === 'app.page_view')
      expect(view?.attributes['app.utm.source']).toBe('ref')
      expect(view?.attributes['url.full']).toBe(location.origin + '/first')
      expect(JSON.stringify(logs())).not.toContain('secret')
    } finally {
      otel.dispose()
    }
  })
})

test.each([
  [{ consent: false }, 0, 0],
  [{ errors: false }, 1, 0],
  [{ errorSampling: 0 }, 1, 0],
  [{ autoPageViews: false }, 0, 2],
  [{ rateLimit: { errorsPerMin: 1 } }, 1, 1],
] as const)('respects %j on replay', (options, views, errors) => {
  begin()
  reject()
  reject()
  context.start(() => {
    const { otel, logs, paths } = start(options)
    try {
      expect(paths()).toHaveLength(views)
      expect(logs().filter((r) => r.eventName === 'exception')).toHaveLength(
        errors,
      )
      expect(host[key]?.()).toEqual([])
    } finally {
      otel.dispose()
    }
  })
})

test('falls back to live view without a queue and reconciles unobserved navigation', () => {
  begin()
  history.replaceState(null, '', '/live')
  context.start(() => {
    const { otel, paths } = start()
    try {
      expect(paths()).toEqual(['/first', '/live'])
    } finally {
      otel.dispose()
    }
    swap('/next')
    const second = start()
    try {
      expect(second.paths()).toEqual(['/next'])
    } finally {
      second.otel.dispose()
    }
  })
})

test('uses the original timestamp and skips the immediate urlAtom notification', () => {
  swap('/first')
  host[key] = () => [[0, 'view', '/first']]
  context.start(() => {
    const { otel, logs, paths } = start({ navigation: 'urlAtom' })
    try {
      expect(paths()).toEqual(['/first'])
      const view = logs().find((r) => r.eventName === 'app.page_view')
      expect(view?.timeMs).toBe(Math.round(performance.timeOrigin))
    } finally {
      otel.dispose()
    }
  })
})

test('drops malformed rows and gives a denied reader no access to the filter', () => {
  const filter = vi.fn(() => true)
  begin()
  reject()
  context.start(() => {
    const { otel, logs } = start({
      consent: false,
      early: readEarlyWebAnalytics({ filter }),
    })
    try {
      expect(logs()).toHaveLength(0)
      expect(filter).not.toHaveBeenCalled()
      expect(host[key]?.()).toEqual([])
    } finally {
      otel.dispose()
    }
  })
  host[key] = () => [
    [0, 'view', '/first'],
    [NaN, 'rejection'],
    [0, 'resource', 'INPUT'],
    [0, 'unsupported'],
  ]
  const accept = vi.fn()
  readEarlyWebAnalytics()(() => true, accept)
  expect(accept).toHaveBeenCalledTimes(1)
})
