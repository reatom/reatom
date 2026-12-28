import { action } from '@reatom/core'
import { expect, inject, test, vi } from 'vitest'
import { withUrlSanitization } from '../urlPolicy.ts'
import { reatomTestTelemetry } from '../test-helpers.ts'
import { withWebAnalytics } from '../web-analytics/index.ts'
import { aggregateRequests, withBrowserNetworkMonkeypatch } from './index.ts'

for (const sampled of [true, false]) {
  test(`pending request preserves captured ${sampled ? 'sampled' : 'unsampled'} session across sampling policy changes`, async () => {
    const native = fetch,
      base = inject('otelCollectorUrl')
    const exported: string[] = []
    await native(base + '/control/hold', { method: 'POST' })
    const otel = reatomTestTelemetry({
      name: `network-session-${sampled}`,
      endpoint: null,
      batchInterval: 100000,
      sampling: { by: 'session', ratio: sampled ? 1 : 0 },
      transports: [
        async (batch) => {
          exported.push(JSON.stringify(batch.payload))
          return { accepted: batch.itemCount, rejected: 0 }
        },
      ],
    }).extend(
      withWebAnalytics({
        consent: true,
        persistSession: false,
        persistVisitor: false,
        autoPageViews: false,
        errors: false,
      }),
      withBrowserNetworkMonkeypatch(),
    )
    const url = base + `/collector/allow/pending-session-${sampled}/v1/traces`
    let request: Promise<Response> | undefined
    try {
      otel.analytics.pageView()
      expect(typeof otel.analytics.session().id).toBe('string')
      request = fetch(url, { method: 'POST', body: '{}' })
      otel.analytics.rotateSession()
      otel.set((current) => ({
        ...current,
        sampling: { by: 'trace', ratio: sampled ? 0 : 1 },
      }))
      await native(base + '/control/release', { method: 'POST' })
      await request
      await otel.flush()
      expect(JSON.stringify(otel.records())).toContain(url)
      expect(exported.join('').includes(url)).toBe(sampled)
    } finally {
      await native(base + '/control/release', { method: 'POST' })
      await request
      otel.dispose()
    }
  })
}

test('193 parallel requests share one queue slot and one propagated client span', async () => {
  const native = fetch
  const headers: (string | null)[] = []
  globalThis.fetch = async (input) => {
    headers.push((input as Request).headers.get('traceparent'))
    return new Response(null, { status: headers.length === 192 ? 503 : 200 })
  }
  const origin = 'https://network.test'
  const otel = reatomTestTelemetry({
    name: 'network-burst',
    endpoint: null,
    maxQueueSize: 4,
    maxBatchSize: 4,
  }).extend(
    withUrlSanitization({ uuid: true }),
    withBrowserNetworkMonkeypatch({
      aggregate: aggregateRequests(),
      propagateTraceparent: [origin],
      requestAttributes: (url, method) =>
        method === 'POST'
          ? { 'rpc.method': url.pathname.split('/')[3]! }
          : undefined,
    }),
  )
  const existing = '00-11111111111111111111111111111111-2222222222222222-01'
  try {
    const burst = action(
      () =>
        Promise.all(
          Array.from({ length: 193 }, (_, i) =>
            fetch(
              origin +
                '/api/sync/name/' +
                crypto.randomUUID() +
                '?token=private',
              {
                method: 'POST',
                headers: i ? undefined : { traceparent: existing },
              },
            ),
          ),
        ),
      'burst',
    ).extend(otel.withOTel())
    const response = burst()
    expect(otel.otlp.stats().active).toBeLessThanOrEqual(2)
    await response
    const spans = otel.records().filter((r) => r.type === 'span')
    const clients = spans.filter((r) => r.kind === 'client')
    expect(clients).toHaveLength(1)
    const client = clients[0]!
    expect(client.parentSpanId).toBe(
      spans.find((r) => r.name === 'burst')!.spanId,
    )
    expect(headers[0]).toBe(existing)
    expect(new Set(headers.slice(1))).toEqual(
      new Set([`00-${client.traceId}-${client.spanId}-01`]),
    )
    expect(client.status?.code).toBe('error')
    expect(client.attributes).toMatchObject({
      'rpc.method': 'name',
      'url.full': origin + '/api/sync/name/:uuid',
      'http.request.count': 193,
      'http.request.max_concurrency': 193,
      'http.request.error': 1,
      'http.request.success': 192,
      'http.request.aborted': 0,
      'http.request.errors': [{ status: 503 }],
      'http.request.duration': client.endTimeMs - client.startTimeMs,
    })
    expect(client.attributes['http.request.slowest']).toHaveLength(3)
    expect(otel.stats().dropped).toBe(0)
  } finally {
    otel.dispose()
    globalThis.fetch = native
  }
})

test('overlapping actions keep separate fetch and XHR groups and ordinary singletons', async () => {
  const base = inject('otelCollectorUrl')
  const otel = reatomTestTelemetry({
    name: 'network-actions',
    endpoint: null,
  }).extend(withBrowserNetworkMonkeypatch({ aggregate: aggregateRequests() }))
  try {
    const url = base + '/control/state'
    const run = action(() => {
      const first = fetch(url)
      const xhr = new XMLHttpRequest()
      xhr.open('GET', url)
      xhr.send()
      xhr.abort()
      return first
    }, 'load').extend(otel.withOTel())
    await Promise.all([run(), run()])
    await fetch(url)
    const spans = otel.records().filter((r) => r.type === 'span')
    const actions = spans.filter((r) => r.name === 'load')
    expect(actions).toHaveLength(2)
    for (const parent of actions) {
      const clients = spans.filter(
        (r) => r.parentSpanId === parent.spanId && r.kind === 'client',
      )
      expect(clients).toHaveLength(1)
      expect(clients[0]!.attributes).toMatchObject({
        'http.request.count': 2,
        'http.request.aborted': 1,
        'http.request.success': 1,
      })
    }
    expect(
      spans.filter(
        (r) =>
          r.kind === 'client' &&
          r.attributes['http.response.status_code'] === 200,
      ),
    ).toHaveLength(1)
  } finally {
    otel.dispose()
  }
})

for (const reason of ['timeout', 'flush', 'pagehide', 'disable']) {
  test(`aggregation releases a stalled group on ${reason} and ignores late replies`, async () => {
    const native = fetch
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    globalThis.fetch = async () => {
      await gate
      return new Response()
    }
    const otel = reatomTestTelemetry({
      name: 'stalled-' + reason,
      endpoint: null,
    }).extend(
      withBrowserNetworkMonkeypatch({
        aggregate: aggregateRequests({
          timeoutMs: reason === 'timeout' ? 5 : 30000,
        }),
      }),
    )
    try {
      const requests = Promise.all([fetch('/slow'), fetch('/slow')])
      expect(otel.otlp.stats().active).toBe(1)
      if (reason === 'disable') otel.browserNetwork.setFalse()
      if (reason === 'flush') await otel.flush()
      if (reason === 'pagehide') window.dispatchEvent(new Event('pagehide'))
      await expect.poll(() => otel.otlp.stats().active).toBe(0)
      release()
      await requests
      const clients = otel
        .records()
        .filter((r) => r.type === 'span' && r.kind === 'client')
      expect(clients).toHaveLength(reason === 'disable' ? 0 : 1)
      if (reason !== 'disable')
        expect(clients[0]!.attributes).toMatchObject({
          'http.request.count': 2,
          'http.request.pending': 2,
        })
    } finally {
      release()
      otel.dispose()
      globalThis.fetch = native
    }
  })
}

test('percentiles and limited examples use completed request durations', async () => {
  const native = fetch
  const replies: ((response: Response) => void)[] = []
  globalThis.fetch = () => new Promise((resolve) => replies.push(resolve))
  const otel = reatomTestTelemetry({
    name: 'network-durations',
    endpoint: null,
  }).extend(withBrowserNetworkMonkeypatch({ aggregate: aggregateRequests() }))
  const start = Date.now()
  const clock = vi.spyOn(Date, 'now').mockReturnValue(start)
  try {
    const requests = Array.from({ length: 20 }, () => fetch('/group'))
    for (const [i, reply] of replies.entries()) {
      clock.mockReturnValue(start + i + 1)
      reply(new Response(null, { status: i < 5 ? 500 : 200 }))
      await requests[i]
    }
    const client = otel
      .records()
      .find((r) => r.type === 'span' && r.kind === 'client')!
    expect(client.attributes).toMatchObject({
      'http.request.duration': 20,
      'http.request.duration.min': 1,
      'http.request.duration.max': 20,
      'http.request.duration.p50': 10,
      'http.request.duration.p95': 19,
      'http.request.error': 5,
      'http.request.slowest': [
        { duration: 20 },
        { duration: 19 },
        { duration: 18 },
      ],
    })
    expect(client.attributes['http.request.errors']).toHaveLength(3)
  } finally {
    clock.mockRestore()
    otel.dispose()
    globalThis.fetch = native
  }
})

test('195 requests retain a bounded chronological sample and export one OTLP span', async () => {
  const native = fetch
  let i = 0
  globalThis.fetch = async () =>
    new Response(null, { status: ++i === 195 ? 503 : 200 })
  const payloads: string[] = []
  const otel = reatomTestTelemetry({
    name: 'network-event-budget',
    endpoint: null,
    transports: [
      async (batch) => {
        payloads.push(JSON.stringify(batch.payload))
        return { accepted: batch.itemCount, rejected: 0 }
      },
    ],
  }).extend(
    withBrowserNetworkMonkeypatch({
      aggregate: aggregateRequests({ events: 'all', maxEvents: 195 }),
    }),
  )
  try {
    await Promise.all(
      Array.from({ length: 195 }, (_, n) => fetch('/api/files?private=' + n)),
    )
    await otel.flush()
    const clients = otel
      .records()
      .filter((r) => r.type === 'span')
      .filter((s) => s.kind === 'client')
    expect(clients).toHaveLength(1)
    const span = clients[0]!
    expect(span.attributes).toMatchObject({
      'http.request.count': 195,
      'http.request.success': 194,
      'http.request.error': 1,
    })
    expect(span.events).toHaveLength(32)
    expect(
      span.events.some(
        (e) => e.attributes?.['http.response.status_code'] === 503,
      ),
    ).toBe(true)
    const wire = payloads.find((s) => s.includes('resourceSpans'))!
    expect(/private|slowest|http\.request\.errors/.test(wire)).toBe(false)
    const spans = JSON.parse(wire).resourceSpans[0].scopeSpans[0].spans
    expect(spans).toHaveLength(1)
    expect(spans[0].events).toHaveLength(32)
    expect(spans[0].events[0].timeUnixNano).toBe(
      (BigInt(span.events[0]!.timeMs) * 1_000_000n).toString(),
    )
    expect(spans[0].droppedEventsCount).toBe(163)
  } finally {
    otel.dispose()
    globalThis.fetch = native
  }
})

test('a route filter opts out into distinct parent IDs, without losing ordinary spans', async () => {
  const native = fetch
  const headers: (string | null)[] = []
  globalThis.fetch = async (input) => {
    headers.push((input as Request).headers.get('traceparent'))
    return new Response(null)
  }
  const seen: string[] = []
  const otel = reatomTestTelemetry({
    name: 'network-event-filter',
    endpoint: null,
  }).extend(
    withUrlSanitization({ uuid: true }),
    withBrowserNetworkMonkeypatch({
      aggregate: aggregateRequests({
        events: 'all',
        filter: (url, method) => {
          seen.push(method + ' ' + url.pathname + url.search)
          return url.pathname.startsWith('/batch/')
        },
      }),
      propagateTraceparent: [location.origin],
    }),
  )
  try {
    await Promise.all(
      ['single', 'single', 'batch', 'batch'].map((path) =>
        fetch('/' + path + '/' + crypto.randomUUID() + '?private=1'),
      ),
    )
    expect(seen).toEqual([
      'GET /single/:uuid',
      'GET /single/:uuid',
      'GET /batch/:uuid',
      'GET /batch/:uuid',
    ])
    expect(headers.every(Boolean)).toBe(true)
    expect(new Set(headers).size).toBe(3)
    const spans = otel
      .records()
      .filter((r) => r.type === 'span')
      .filter((r) => r.kind === 'client')
    expect(spans).toHaveLength(3)
    expect(spans.map((s) => s.events.length)).toEqual([0, 0, 2])
  } finally {
    otel.dispose()
    globalThis.fetch = native
  }
})
