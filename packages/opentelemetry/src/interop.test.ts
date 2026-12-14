import { action, context, wrap } from '@reatom/core'
import { afterEach, beforeEach, expect, test } from 'vitest'

import { setBrowserMetadata } from './browserCapture.ts'
import { runWithSpanContext } from './interop.ts'
import {
  type ReatomOpentelemetry,
  reatomOpentelemetry,
} from './reatomOpentelemetry.ts'

const local = { traceId: 'a'.repeat(32), spanId: 'b'.repeat(16), traceFlags: 3 }
const remote = {
  traceId: 'c'.repeat(32),
  spanId: 'd'.repeat(16),
  traceFlags: 2,
  isRemote: true,
}
let otel: ReatomOpentelemetry
beforeEach(() => {
  context.reset()
  otel = reatomOpentelemetry({
    name: 'interop',
    serviceName: 'interop',
    sampling: { by: 'session', ratio: 0 },
  })
})
afterEach(() => otel.dispose())

test('nested SDK contexts inherit the sampled bit and distinguish remote parents', () => {
  setBrowserMetadata(otel, () => ({ 'session.id': 'unsampled' }))
  const work = action(() => otel.traceparent(), 'work')
  const result = runWithSpanContext(otel, local, () => {
    expect(work()).toMatch(/^00-a{32}-[0-9a-f]{16}-01$/)
    runWithSpanContext(otel, remote, () => {
      expect(work()).toMatch(/^00-c{32}-[0-9a-f]{16}-00$/)
    })
    return otel.traceparent()
  })
  expect(result).toBe(`00-${local.traceId}-${local.spanId}-01`)
  expect(otel.traceparent()).toBeUndefined()
  expect(otel.records()).toMatchObject([
    { name: 'work', parentSpanId: local.spanId, flags: 1 },
    { name: 'work', parentSpanId: remote.spanId, flags: 0x0300 },
  ])
  const root = otel.startSpan({ name: 'after' })!
  root.finish()
  expect(otel.records().at(-1)).toMatchObject({ flags: 0 })
  expect([local.traceId, remote.traceId].includes(root.context.traceId)).toBe(
    false,
  )
})

test('wrapped continuations retain their own SDK parent', async () => {
  const results = await Promise.all(
    [local, remote].map((parent) =>
      runWithSpanContext(otel, parent, async () => {
        await wrap(Promise.resolve())
        return otel.traceparent()
      }),
    ),
  )
  expect(results).toEqual([
    `00-${local.traceId}-${local.spanId}-01`,
    `00-${remote.traceId}-${remote.spanId}-00`,
  ])
  expect(otel.traceparent()).toBeUndefined()
})

test('missing and invalid contexts leave the caller untouched', () => {
  runWithSpanContext(otel, local, () => {
    const current = otel.traceparent()
    for (const invalid of [
      undefined,
      { ...remote, traceId: '0'.repeat(32) },
      { ...remote, spanId: 'z'.repeat(16) },
      { ...remote, traceFlags: 256 },
      { ...remote, traceFlags: NaN },
    ]) {
      expect(runWithSpanContext(otel, invalid, () => otel.traceparent())).toBe(
        current,
      )
    }
  })
  expect(otel.stats().invalidParent).toBe(0)
  expect(otel.traceparent()).toBeUndefined()
})

test('a throwing callback runs once and restores the caller', () => {
  let calls = 0
  const error = new Error('application failure')
  expect(() =>
    runWithSpanContext(otel, remote, () => {
      calls++
      throw error
    }),
  ).toThrow(error)
  expect(calls).toBe(1)
  expect(otel.traceparent()).toBeUndefined()
})
