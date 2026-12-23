import { afterEach, expect, test, vi } from 'vitest'
import type { BrowserCapture } from '../browserCapture.ts'
import type { BrowserTelemetry } from '../captureEngine.ts'
import { reatomTestTelemetry } from '../test-helpers.ts'
import { createChildContext } from '../traceContext.ts'
import { aggregateRequests, withBrowserNetworkMonkeypatch } from './index.ts'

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

function fixture(transferSize = true) {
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
  const aggregate = aggregateRequests({ transferSize })(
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
    return (end: number) => {
      now = end
      handle.finish({ endTimeMs: end })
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
