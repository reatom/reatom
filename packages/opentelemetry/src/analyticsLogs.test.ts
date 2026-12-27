import { action, atom, context } from '@reatom/core'
import { beforeEach, expect, test, vi } from 'vitest'

import { browserCaptureOf } from './browserCapture.ts'
import {
  reatomBrowserTelemetry,
  withConsent,
  withFaro,
  withOTLP,
} from './index.ts'
import { internalsOf } from './instanceInternals.ts'

beforeEach(() => context.reset())

const config = {
  name: 'analyticsLogs',
  serviceName: 'app',
  signals: { traces: false },
}
const endpoint = 'https://collector.invalid'

test('withdrawal removes only analytics and regrant admits fresh events', async () => {
  const bodies: string[] = []
  const otel = reatomBrowserTelemetry(config).extend(
    withOTLP({
      endpoint,
      fetch: async (_, init) => {
        bodies.push(String(init?.body))
        return new Response(null)
      },
    }),
  )
  const { analyticsLogs, analyticsChanged } = internalsOf(otel)!
  try {
    analyticsLogs('beforeGrant', {})
    analyticsChanged(true)
    analyticsLogs('withdrawn', {})
    otel.log('manual', { 'app.analytics.consent': true })
    browserCaptureOf(otel)!.log({ eventName: 'diagnostic', timeMs: Date.now() })
    analyticsChanged(false)
    expect(otel.otlp.stats().queued).toBe(2)
    analyticsLogs('denied', {})
    analyticsChanged(true)
    analyticsLogs('fresh', { custom: 'attribute' }, 1234)
    analyticsChanged(true)
    await otel.flush()
    const body = bodies.join('')
    expect(body).toContain('manual')
    expect(body).toContain('diagnostic')
    expect(body).toContain('fresh')
    expect(body).toContain('attribute')
    expect(body).toContain('1234000000')
    expect(/beforeGrant|withdrawn|denied/.test(body)).toBe(false)
  } finally {
    otel.dispose()
  }
})

test.each(['OTLP', 'Faro'])(
  '%s blocks analytics retry after regrant',
  async (mode) => {
    vi.useFakeTimers()
    const fetch = vi.fn(
      async () =>
        new Response(null, { status: 503, headers: { 'Retry-After': '1' } }),
    )
    const otel = reatomBrowserTelemetry(config).extend(
      mode === 'OTLP'
        ? withOTLP({ endpoint, fetch })
        : withFaro({ endpoint, fetch }),
    )
    const { analyticsLogs, analyticsChanged } = internalsOf(otel)!
    try {
      analyticsChanged(true)
      analyticsLogs('page_view', {})
      const flushed = otel.flush()
      await vi.advanceTimersByTimeAsync(10)
      expect(fetch).toHaveBeenCalledTimes(1)
      analyticsChanged(false)
      analyticsChanged(true)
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

test.each(['visibilitychange', 'pagehide'])(
  '%s captures engagement before taking the unload batch',
  async (event) => {
    const page = Object.assign(new EventTarget(), { visibilityState: 'hidden' })
    const view = new EventTarget()
    vi.stubGlobal('document', page)
    vi.stubGlobal('window', view)
    const fetch = vi.fn<typeof globalThis.fetch>(async () => new Response(null))
    const otel = reatomBrowserTelemetry(config).extend(
      withOTLP({ endpoint, fetch }),
    )
    const { analyticsLogs, analyticsChanged, beforeUnload } = internalsOf(otel)!
    try {
      analyticsChanged(true)
      const removed = vi.fn()
      beforeUnload(removed)()
      beforeUnload(() => {
        throw new Error('isolated')
      })
      const emit = vi.fn(() => analyticsLogs('engagement', {}))
      beforeUnload(emit)
      const target = event === 'pagehide' ? view : page
      target.dispatchEvent(new Event(event))
      expect(removed).toHaveBeenCalledTimes(0)
      expect(emit).toHaveBeenCalledTimes(1)
      expect(otel.otlp.stats().queued).toBe(0)
      await otel.flush()
      expect(fetch.mock.calls[0]?.[1]).toMatchObject({
        keepalive: true,
        body: expect.stringContaining('engagement'),
      })
    } finally {
      otel.dispose()
      vi.unstubAllGlobals()
    }
  },
)

test('bound consent observes withdrawal inside one action without changing diagnostics', async () => {
  const grant = { analytics: true, diagnostics: true }
  const source = atom(grant, 'analyticsConsent')
  const otel = reatomBrowserTelemetry(config).extend(
    withConsent(source),
    withOTLP({ endpoint, fetch: async () => new Response(null) }),
  )
  const { analyticsLogs, analyticsChanged } = internalsOf(otel)!
  try {
    analyticsChanged(true)
    analyticsLogs('old', {})
    browserCaptureOf(otel)!.log({ eventName: 'diagnostic', timeMs: 1 })
    action(() => {
      source.set({ ...grant, analytics: false })
      source.set(grant)
    }, 'regrant')()
    expect(otel.otlp.stats().queued).toBe(1)
    analyticsLogs('fresh', {})
    source.set({ ...grant, diagnostics: false })
    expect(otel.otlp.stats().queued).toBe(1)
    await otel.flush()
    expect(otel.otlp.stats().exported).toBe(1)
  } finally {
    otel.dispose()
  }
})
