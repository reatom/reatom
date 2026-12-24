import { action, context, reatomForm, wrap } from '@reatom/core'
import { expect, onTestFinished, test, vi } from 'vitest'

import { withReactiveSpanEvents } from './reactiveEvents.ts'
import { reatomTestTelemetry } from './test-helpers.ts'

const setup = () => {
  const batches: unknown[] = []
  const otel = reatomTestTelemetry({
    name: 'action.lifecycle',
    endpoint: null,
    captureValues: false,
    batchInterval: 100_000,
    transports: [
      async (batch) => {
        batches.push(batch.body ?? batch.payload)
        return { accepted: batch.itemCount, rejected: 0 }
      },
    ],
  })
  onTestFinished(() => context.start(() => otel.dispose()))
  const spans = () => otel.records().filter((r) => r.type === 'span')
  const exceptions = () =>
    otel
      .records()
      .filter((r) => r.type === 'log' && r.eventName === 'exception')
  return { otel, batches, spans, exceptions }
}

test('hide, freeze and BFCache deliver completed records without finalizing open work', async () => {
  const page = Object.assign(new EventTarget(), { visibilityState: 'hidden' })
  const view = new EventTarget()
  vi.stubGlobal('document', page)
  vi.stubGlobal('window', view)
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  const { otel, batches, spans } = setup()
  let resume!: () => void
  const pause = new Promise<void>((resolve) => {
    resume = resolve
  })
  const next = action(() => 42, 'upload.next')
  const upload = action(async () => {
    await wrap(pause)
    return next()
  }, 'upload')
  const pending = context.start(() => {
    action(() => 0, 'completed')()
    return upload()
  })
  const manual = otel.startSpan({ name: 'browser.request' })
  page.dispatchEvent(new Event('visibilitychange'))
  page.dispatchEvent(new Event('freeze'))
  view.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: true }))
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(JSON.stringify(batches)).toContain('completed')
  expect(spans().map((s) => s.name)).toEqual(['completed'])
  view.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
  resume()
  expect(await pending).toBe(42)
  manual?.finish()
  await otel.flush()
  const records = spans()
  const parent = records.find((s) => s.name === 'upload')!
  expect(parent.attributes['reatom.outcome']).toBe('ok')
  expect(records.filter((s) => s.name === 'upload')).toHaveLength(1)
  expect(records.find((s) => s.name === 'upload.next')?.parentSpanId).toBe(
    parent.spanId,
  )
  expect(
    records.find((s) => s.name === 'browser.request')?.attributes[
      'reatom.finish.reason'
    ],
  ).toBeUndefined()
  expect(records.filter((s) => s.name === 'browser.request')).toHaveLength(1)
})

test('one exception per nested rejection, with independent repeats still visible', async () => {
  const { spans, exceptions } = setup()
  const cause = new Error('sensitive')
  const inner = action(async () => {
    throw cause
  }, 'inner')
  const middle = action(async () => await wrap(inner()), 'middle')
  const outer = action(() => middle(), 'outer')
  for (let n = 0; n < 2; n++) {
    await expect(context.start(() => outer())).rejects.toBe(cause)
  }
  expect(spans()).toHaveLength(6)
  expect(spans().every((s) => s.status?.code === 'error')).toBe(true)
  expect(exceptions().map((e) => e.spanId)).toEqual(
    spans()
      .filter((s) => s.name === 'inner')
      .map((s) => s.spanId),
  )
})

test('form validation classifies the exact rejection before the action closes', async () => {
  const { otel, batches, spans, exceptions } = setup()
  otel.extend(
    withReactiveSpanEvents({
      classifyError(error, name) {
        if (
          name === 'sample.validation.trigger' &&
          error instanceof Error &&
          error.message === 'private'
        )
          return { outcome: 'invalid', event: 'validation.invalid' }
        return undefined
      },
    }),
  )
  await context.start(async () => {
    const form = reatomForm(
      { name: '' },
      {
        name: 'sample',
        validateBeforeSubmit() {
          throw new Error('private')
        },
      },
    )
    await expect(form.submit()).rejects.toThrow('private')
  })
  await otel.flush()
  const invalid = spans().filter(
    (s) => s.attributes['reatom.outcome'] === 'invalid',
  )
  expect(invalid.map((s) => s.name)).toEqual([
    'sample.validation.trigger',
    'sample.submit',
  ])
  expect(invalid[0]?.events.map((e) => e.name)).toContain('validation.invalid')
  expect(invalid[0]?.parentSpanId).toBe(invalid[1]?.spanId)
  expect(invalid.every((s) => !s.status)).toBe(true)
  expect(exceptions()).toHaveLength(0)
  expect(JSON.stringify(batches).includes('private')).toBe(false)
})

test('failed classifiers cannot swallow unexpected errors or reclassify independent work', () => {
  const { otel, spans, exceptions } = setup()
  const cause = new Error('failure')
  otel.extend(
    withReactiveSpanEvents({
      classifyError(_, name) {
        if (name === 'request') return { outcome: 'denied' }
        throw new Error('bad classifier')
      },
    }),
  )
  context.start(() => {
    for (const name of ['request', 'submit']) {
      const fail = action(() => {
        throw cause
      }, name)
      expect(() => fail()).toThrow('failure')
    }
  })
  expect(spans().map((s) => s.attributes['reatom.outcome'])).toEqual([
    'denied',
    'error',
  ])
  expect(exceptions()).toHaveLength(1)
})

test('built-in OTLP counts UTF-8 body bytes for each HTTP attempt including retries', async () => {
  const bodies: string[] = []
  const otel = reatomTestTelemetry({
    name: 'action.attempts',
    endpoint: 'https://example.test/otel',
    retry: { maxRetries: 1, baseDelayMs: 0 },
    fetch: async (_, init) => {
      bodies.push(String(init?.body))
      return new Response(null, { status: bodies.length === 1 ? 503 : 200 })
    },
  })
  onTestFinished(() => context.start(() => otel.dispose()))
  context.start(() => action(() => 42, 'событие')())
  await otel.flush()
  expect(bodies).toHaveLength(2)
  expect(otel.otlp.stats().attemptedBytes).toBe(
    new TextEncoder().encode(bodies.join('')).length,
  )
})
