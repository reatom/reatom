import { expect, test } from 'vitest'

import { reatomOpentelemetry } from '../reatomOpentelemetry.ts'
import { withOTLP } from './index.ts'

test('priority retains errors, conversions, page views and request groups across retry', async () => {
  const bodies: string[] = []
  const otel = reatomOpentelemetry({
    name: 'priority',
    serviceName: 'priority',
    skipGlobalExtension: true,
  }).extend(
    withOTLP({
      endpoint: 'https://collector.invalid',
      maxQueueSize: 4,
      priority: true,
      retry: { maxRetries: 1, baseDelayMs: 0 },
      fetch: async (_, init) => {
        if (!String(init?.body).includes('resourceLogs'))
          return new Response(null)
        bodies.push(String(init?.body))
        return new Response(null, { status: bodies.length === 1 ? 503 : 200 })
      },
    }),
  )
  try {
    otel.log('browser.performance.resource')
    otel.log('derived', { 'reatom.kind': 'computed' })
    otel.log('ordinary')
    otel.log('group', { 'http.request.count': 2 })
    otel.log('app.page_view')
    otel.log('app.conversion')
    otel.log('exception')
    otel.log('late')
    await otel.flush()
    expect(bodies).toHaveLength(2)
    expect(bodies[1]).toEqual(bodies[0])
    const rows = JSON.parse(bodies[0]!).resourceLogs[0].scopeLogs[0].logRecords
    expect(rows.map((row: { eventName: string }) => row.eventName)).toEqual([
      'group',
      'app.page_view',
      'app.conversion',
      'exception',
    ])
    expect(otel.otlp.stats()).toMatchObject({
      dropped: 4,
      droppedByReason: { capacity: 4 },
    })
  } finally {
    otel.dispose()
  }
})

test('late span errors displace ordinary work and custom conversions use a finite override', async () => {
  const bodies: string[] = []
  const otel = reatomOpentelemetry({
    name: 'priority.spans',
    serviceName: 'priority',
    skipGlobalExtension: true,
  }).extend(
    withOTLP({
      endpoint: 'https://collector.invalid',
      maxQueueSize: 2,
      priority(record) {
        if (record.type === 'span' && record.name === 'purchase') return 5
        throw new Error('use default')
      },
      fetch: async (_, init) => {
        bodies.push(String(init?.body))
        return new Response(null)
      },
    }),
  )
  try {
    otel.startSpan({ name: 'low' })!.finish()
    otel.startSpan({ name: 'purchase' })!.finish()
    const pending = otel.startSpan({ name: 'pending' })!
    expect(otel.otlp.stats().dropped).toBe(0)
    pending.finish({ error: true })
    otel.startSpan({ name: 'later' })!.finish()
    await otel.flush()
    const spans = JSON.parse(bodies[0]!).resourceSpans[0].scopeSpans[0].spans
    expect(spans.map((span: { name: string }) => span.name)).toEqual([
      'purchase',
      'pending',
    ])
    expect(otel.otlp.stats()).toMatchObject({
      exported: 2,
      droppedByReason: { capacity: 2 },
    })
  } finally {
    otel.dispose()
  }
})
