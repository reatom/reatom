import { afterEach, expect, test, vi } from 'vitest'

import type { BrowserCapture } from '../browserCapture.ts'
import type { BrowserTelemetry } from '../captureEngine.ts'
import { reatomTestTelemetry } from '../test-helpers.ts'
import { createChildContext } from '../traceContext.ts'
import { aggregateRequests, withBrowserNetworkMonkeypatch } from './index.ts'
import { requestTimings } from './requestTimings.ts'

const size = 'http.response.transfer_size'
const count = size + '.count'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

test('one client span reports actual resource timings without query identifiers', async () => {
  const otel = reatomTestTelemetry({ name: 'transfer', endpoint: null }).extend(
    withBrowserNetworkMonkeypatch({
      aggregate: aggregateRequests({ transferSize: true }),
    }),
  )
  const urls = [1, 2].map(
    () =>
      new URL(
        '/src/browser-network/index.ts?raw&uid=' + crypto.randomUUID(),
        location.href,
      ).href,
  )
  try {
    await Promise.all(urls.map(async (url) => (await fetch(url)).text()))
    const clients = () =>
      otel.records().filter((r) => r.type === 'span' && r.kind === 'client')
    await expect.poll(() => clients().length).toBe(1)
    const timings = urls.map(
      (url) =>
        performance.getEntriesByName(
          url,
          'resource',
        )[0] as PerformanceResourceTiming,
    )
    const bytes = timings.reduce((sum, entry) => sum + entry.transferSize, 0)
    expect(bytes).toBeGreaterThan(0)
    expect(clients()[0]!.attributes).toMatchObject({
      [count]: 2,
      [size]: bytes,
    })
    expect(JSON.stringify(clients()).includes('uid=')).toBe(false)
  } finally {
    otel.dispose()
  }
})

function fixture(
  transferSize = true,
  options: Parameters<typeof aggregateRequests>[0] = {},
) {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  let now = 0
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  const entries: Partial<PerformanceResourceTiming>[] = []
  const read = vi
    .spyOn(performance, 'getEntriesByType')
    .mockImplementation(() => entries as PerformanceResourceTiming[])
  const context = createChildContext()
  const spans: {
    finish: ReturnType<typeof vi.fn>
    cancel: ReturnType<typeof vi.fn>
  }[] = []
  const capture = {
    span() {
      const span = {
        context,
        traceparent: String(spans.length),
        finish: vi.fn(),
        cancel: vi.fn(),
      }
      spans.push(span)
      return span
    },
  } as unknown as BrowserCapture
  const aggregate = aggregateRequests({ transferSize, ...options })(
    {} as BrowserTelemetry,
    capture,
  )
  const url = new URL('https://example.test/items/private?token=hidden')
  function start(
    time: number,
    view = 'a',
    interaction = 'x',
    initiator: 'fetch' | 'xmlhttprequest' = 'fetch',
  ) {
    now = time
    const handle = aggregate.start(
      {
        name: 'GET',
        startTimeMs: time,
        snapshot: { context, attributes: { 'view.id': view } },
        attributes: { 'interaction.id': interaction },
      },
      url.origin,
      '/items/:uuid',
      url,
      initiator,
    )!
    return (end: number, status = 200, aborted = false) => {
      now = end
      handle.finish({
        endTimeMs: end,
        error: status >= 400 || !status,
        aborted,
        attributes: { 'http.response.status_code': status },
      })
    }
  }
  function entry(
    startTime: number,
    transferSize: number,
    extra: Partial<PerformanceResourceTiming> = {},
  ) {
    entries.push({
      name: url.href,
      initiatorType: 'fetch',
      startTime,
      transferSize,
      ...extra,
    })
  }
  return { start, entry, spans, read, dispose: aggregate.dispose }
}

test('repeated URLs are partitioned by dispatch time across views, interactions and completed groups', () => {
  const { start, entry, spans } = fixture()
  const a = start(1),
    b = start(3, 'b'),
    c = start(5, 'a', 'y')
  const d = start(7),
    e = start(9, 'b'),
    f = start(11, 'a', 'y', 'xmlhttprequest')
  for (const done of [f, d, b, a, c, e]) done(15)
  const g = start(16),
    h = start(18)
  g(20)
  h(21)
  expect(spans).toHaveLength(4)
  expect(spans[0]!.finish).toHaveBeenCalledTimes(0)
  vi.advanceTimersByTime(100)
  entry(0, 900)
  entry(2, 10)
  entry(4, 20)
  entry(6, 30)
  entry(8, 40)
  entry(10, 50)
  entry(12, 60, { initiatorType: 'xmlhttprequest' })
  entry(17, 70)
  entry(19, 80)
  entry(22, 900)
  vi.advanceTimersByTime(300)
  for (const [i, bytes] of [50, 70, 90, 150].entries()) {
    const finish = spans[i]!.finish
    expect(finish).toHaveBeenCalledTimes(1)
    expect(finish.mock.calls[0]![0]).toMatchObject({
      endTimeMs: i === 3 ? 21 : 15,
      attributes: { [count]: 2, [size]: bytes },
    })
    expect(JSON.stringify(finish.mock.calls).includes('private')).toBe(false)
  }
})

test('missing, opaque and ambiguous entries do not imply zero bytes', () => {
  const { start, entry, spans } = fixture()
  const a = start(1),
    b = start(3),
    c = start(5)
  a(8)
  b(8)
  c(8)
  entry(2, 0)
  entry(4, 100)
  entry(4.5, 200)
  entry(6, 300, { name: 'https://example.test/items/private?token=other' })
  vi.advanceTimersByTime(300)
  const attrs = spans[0]!.finish.mock.calls[0]![0].attributes
  expect(attrs[count]).toBe(0)
  expect(Object.hasOwn(attrs, size)).toBe(false)
  const d = start(10),
    e = start(12)
  d(13)
  e(13)
  entry(11, 0, { decodedBodySize: 300 })
  vi.advanceTimersByTime(300)
  expect(spans[1]!.finish.mock.calls[0]![0].attributes).toMatchObject({
    [count]: 1,
    [size]: 0,
  })
})

test('disposal cancels waiting spans and leaves singletons immediate', () => {
  const { start, spans, read, dispose } = fixture()
  start(1)(2)
  expect(spans[0]!.finish).toHaveBeenCalledTimes(1)
  const a = start(3),
    b = start(4)
  a(5)
  b(6)
  dispose()
  vi.advanceTimersByTime(300)
  expect(spans[1]!.cancel).toHaveBeenCalledTimes(1)
  expect(spans[1]!.finish).toHaveBeenCalledTimes(0)
  expect(read).toHaveBeenCalledTimes(0)
})

test('disabled transfer tracking never reads timings or defers completion', () => {
  const { start, spans, read } = fixture(false)
  const a = start(1),
    b = start(2)
  a(3)
  b(4)
  expect(
    Object.hasOwn(spans[0]!.finish.mock.calls[0]![0].attributes, count),
  ).toBe(false)
  expect(read).toHaveBeenCalledTimes(0)
})

test('indistinguishable parallel starts cannot claim the only timing', () => {
  const { start, entry, spans } = fixture()
  const a = start(1),
    b = start(1, 'b'),
    c = start(4),
    d = start(6, 'b')
  for (const done of [a, b, c, d]) done(8)
  entry(2, 100)
  vi.advanceTimersByTime(300)
  for (const span of spans) {
    expect(span.finish.mock.calls[0]![0].attributes[count]).toBe(0)
  }
})

test('anomaly events start with the request and prioritize late errors over slow successes', () => {
  const { start, spans } = fixture(false, {
    events: 'anomalies',
    slowMs: 100,
    maxEvents: 3,
  })
  const slow = start(1),
    slower = start(2),
    failed = start(3),
    cancelled = start(4),
    fast = start(5)
  fast(60)
  slow(101)
  slower(103)
  cancelled(104, 0, true)
  failed(105, 503)
  const result = spans[0]!.finish.mock.calls[0]![0]
  expect(result.droppedEventsCount).toBe(1)
  expect(result.attributes).toMatchObject({
    'http.request.count': 5,
    'http.request.aborted': 1,
    'http.request.error': 1,
    'http.request.success': 3,
  })
  expect(result.events).toEqual(
    [
      [2, 101, 200, false],
      [3, 102, 503, false],
      [4, 100, 0, true],
    ].map(([timeMs, duration, status, aborted]) => ({
      name: 'http.request',
      timeMs,
      attributes: {
        'http.request.duration': duration,
        'http.response.status_code': status,
        'http.request.aborted': aborted,
      },
    })),
  )
  expect(
    /hidden|private|token|slowest|http\.request\.errors/.test(
      JSON.stringify(result),
    ),
  ).toBe(false)
})

test('incomplete requests stay pending and ineligible completions do not count as dropped events', () => {
  const { start, spans } = fixture(false, {
    events: 'anomalies',
    maxEvents: 0,
    timeoutMs: 40,
  })
  const fast = start(1),
    late = start(2),
    failure = start(3)
  fast(4)
  failure(5, 0)
  vi.advanceTimersByTime(40)
  late(60, 500)
  expect(spans[0]!.finish).toHaveBeenCalledTimes(1)
  expect(spans[0]!.finish.mock.calls[0]![0]).toMatchObject({
    events: [],
    droppedEventsCount: 1,
    attributes: {
      'http.request.pending': 1,
      'http.request.error': 1,
      'http.request.success': 1,
    },
  })
})

test('optional timing summary separates pre-request delay, TTFB, transfer and mergeable buckets', () => {
  const { start, entry, spans } = fixture(false, { timings: requestTimings() })
  const a = start(1),
    b = start(4),
    c = start(7)
  a(51)
  b(205)
  c(6000)
  const phases = {
    domainLookupStart: 2,
    domainLookupEnd: 6,
    connectStart: 6,
    connectEnd: 14,
    secureConnectionStart: 8,
    requestStart: 20,
    responseStart: 70,
    responseEnd: 73,
    nextHopProtocol: 'h2',
    decodedBodySize: 40,
    encodedBodySize: 20,
  }
  entry(2, 100, phases)
  entry(5, 0, {
    ...phases,
    requestStart: 30,
    responseStart: 131,
    responseEnd: 135,
  })
  entry(8, 0, { decodedBodySize: 0 })
  vi.advanceTimersByTime(251)
  const attrs = spans[0]!.finish.mock.calls[0]![0].attributes
  expect(attrs).toMatchObject({
    [size]: 100,
    [count]: 2,
    'network.timing.count': 2,
    'network.protocol': 'h2',
    'network.dns.sum': 8,
    'network.connect.sum': 16,
    'network.tls.sum': 12,
    'network.download.sum': 7,
    'network.before_request.sum': 43,
    'network.cache_hits': 1,
    'http.response.encoded_body_size': 40,
    'http.response.decoded_body_size': 80,
    'network.ttfb.p50': 50,
    'network.ttfb.p95': 101,
    'http.request.duration.buckets': [1, 0, 1, 0, 0, 0, 0, 1],
    'network.ttfb.buckets': [1, 0, 1, 0, 0, 0, 0, 0],
  })
  expect(JSON.stringify(attrs).includes('hidden')).toBe(false)
})
