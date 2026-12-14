import { context } from '@reatom/core'
import { beforeEach, expect, test, vi } from 'vitest'

import {
  otlpTransport,
  reatomBrowserTelemetry,
  withFaro,
  withGDPR,
  withOTLP,
} from '../index.ts'

beforeEach(() => context.reset())

const config = { name: 'delivery', serviceName: 'app' }
const endpoint = 'https://collector.invalid'

test.each(['endpoint', 'transport'])(
  '%s counts rejected log records without retrying',
  async (mode) => {
    const fetch = vi.fn(async () =>
      Response.json({ partialSuccess: { rejectedLogRecords: '1' } }),
    )
    const otel = reatomBrowserTelemetry({
      ...config,
      signals: { traces: false },
    }).extend(
      withOTLP(
        mode === 'endpoint'
          ? { endpoint, fetch }
          : {
              endpoint: null,
              transports: [otlpTransport({ endpoint, fetch })],
            },
      ),
    )
    try {
      otel.log('first')
      otel.log('second')
      await otel.flush()
      expect(fetch).toHaveBeenCalledTimes(1)
      expect(otel.otlp.stats()).toMatchObject({
        exported: 1,
        dropped: 1,
        droppedByReason: { export: 1 },
      })
    } finally {
      otel.dispose()
    }
  },
)

test('log queue enforces maxQueueSize below the default', () => {
  const otel = reatomBrowserTelemetry({
    ...config,
    signals: { traces: false },
  }).extend(withOTLP({ endpoint, maxQueueSize: 1 }))
  try {
    for (let i = 0; i < 5; i++) otel.log('event')
    expect(otel.otlp.stats()).toMatchObject({
      queued: 1,
      droppedByReason: { capacity: 4 },
    })
  } finally {
    otel.dispose()
  }
})

test.each(['dispose', 'deadline'])(
  'primary failure retains secondary transport until %s',
  async (stop) => {
    vi.useFakeTimers()
    let signal!: AbortSignal
    const otel = reatomBrowserTelemetry(config).extend(
      withOTLP({
        endpoint: null,
        exportTimeoutMs: 100,
        transports: [
          async () => {
            throw new Error('primary failed')
          },
          async (batch) => {
            signal = batch.abort
            await new Promise<void>((resolve) =>
              signal.addEventListener('abort', () => resolve(), { once: true }),
            )
            return { accepted: 0, rejected: batch.itemCount }
          },
        ],
      }),
    )
    try {
      otel.startSpan({ name: 'fanout' })!.finish()
      const flushed = otel.flush()
      await vi.advanceTimersByTimeAsync(1)
      expect(signal.aborted).toBe(false)
      expect(otel.otlp.stats().inFlight).toBe(1)
      if (stop === 'dispose') otel.dispose()
      else await vi.advanceTimersByTimeAsync(99)
      expect(signal.aborted).toBe(true)
      await flushed
      await vi.advanceTimersByTimeAsync(0)
      expect(otel.otlp.stats().inFlight).toBe(0)
    } finally {
      otel.dispose()
      vi.useRealTimers()
    }
  },
)

test.each(['OTLP', 'Faro'])(
  '%s does not retry diagnostics revoked during backoff',
  async (mode) => {
    vi.useFakeTimers()
    const fetch = vi.fn(
      async () =>
        new Response(null, { status: 503, headers: { 'Retry-After': '1' } }),
    )
    const otel = reatomBrowserTelemetry(config).extend(
      withGDPR({ persist: false }),
      mode === 'OTLP'
        ? withOTLP({ endpoint, fetch })
        : withFaro({ endpoint, fetch }),
    )
    try {
      otel.gdpr.fields.diagnostics.change(true)
      await otel.gdpr.submit()
      otel.startSpan({ name: 'private' })!.finish()
      const flushed = otel.flush()
      await vi.advanceTimersByTimeAsync(10)
      expect(fetch).toHaveBeenCalledTimes(1)
      otel.gdpr.fields.diagnostics.change(false)
      await otel.gdpr.submit()
      otel.gdpr.fields.diagnostics.change(true)
      await otel.gdpr.submit()
      await vi.advanceTimersByTimeAsync(5000)
      await flushed
      expect(fetch).toHaveBeenCalledTimes(1)
      expect(otel.otlp.stats().exported).toBe(0)
    } finally {
      otel.dispose()
      vi.useRealTimers()
    }
  },
)

test('queued spans use current collector settings when a batch starts', async () => {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => new Response(null))
  const otel = reatomBrowserTelemetry(config).extend(
    withOTLP({ endpoint, fetch, headers: { Authorization: 'old' } }),
  )
  try {
    otel.startSpan({ name: 'queued' })!.finish()
    otel.otlp.set({
      endpoint: endpoint + '/proxy',
      headers: { Authorization: 'new' },
    })
    await otel.flush()
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      endpoint + '/proxy/v1/traces',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'new' }),
      }),
    )
    expect(otel.otlp.stats().exported).toBe(1)
  } finally {
    otel.dispose()
  }
})
