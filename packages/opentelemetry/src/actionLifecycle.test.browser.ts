import { action } from '@reatom/core'
import { expect, test } from 'vitest'

import {
  aggregateRequests,
  withBrowserNetworkMonkeypatch,
} from './browser-network/index.ts'
import { reatomTestTelemetry } from './test-helpers.ts'

test('a BFCache round trip preserves a pending action and its HTTP group', async () => {
  const original = globalThis.fetch
  const responses: Array<(response: Response) => void> = []
  globalThis.fetch = () => new Promise((resolve) => responses.push(resolve))
  const otel = reatomTestTelemetry({ name: 'resume', endpoint: null }).extend(
    withBrowserNetworkMonkeypatch({ aggregate: aggregateRequests() }),
  )
  const spans = () => otel.records().filter((r) => r.type === 'span')
  try {
    const start = action(
      () => Promise.all([fetch('/assets?a'), fetch('/assets?b')]),
      'load.assets',
    )
    const result = start()
    responses[0]!(new Response('ok'))
    await Promise.resolve()
    window.dispatchEvent(
      new PageTransitionEvent('pagehide', { persisted: true }),
    )
    document.dispatchEvent(new Event('freeze'))
    expect(spans()).toHaveLength(0)
    window.dispatchEvent(
      new PageTransitionEvent('pageshow', { persisted: true }),
    )
    responses[1]!(new Response('ok'))
    await result
    await otel.flush()
    const children = spans().filter((s) => s.kind === 'client')
    const parent = spans().find((s) => s.name === 'load.assets')!
    expect(children).toHaveLength(1)
    expect(children[0]?.parentSpanId).toBe(parent.spanId)
    expect(children[0]?.attributes).toMatchObject({
      'http.request.count': 2,
      'http.request.pending': 0,
      'http.request.success': 2,
    })
    expect(parent.attributes['reatom.outcome']).toBe('ok')
  } finally {
    otel.dispose()
    globalThis.fetch = original
  }
})
